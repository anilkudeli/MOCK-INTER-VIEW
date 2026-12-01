import { ConflictError } from '../utils/appError.js';

export class InterviewRepository {
  constructor({ InterviewSession, InterviewQuestion, InterviewAnswer, JobRole, Resume, User }) {
    this.InterviewSession = InterviewSession;
    this.InterviewQuestion = InterviewQuestion;
    this.InterviewAnswer = InterviewAnswer;
    this.JobRole = JobRole;
    this.Resume = Resume;
    this.User = User;
  }

  async createSession(data) {
    return this.InterviewSession.create(data);
  }

  findSession(id, userId) {
    return this.InterviewSession.findOne({ _id: id, userId, deletedAt: null });
  }

  findByOperationId(userId, operationId) {
    return this.InterviewSession.findOne({ userId, operationId, deletedAt: null });
  }

  async reserveActiveSlot(userId, sessionId, maximum) {
    const user = await this.User.findOneAndUpdate({
      _id: userId,
      $or: [
        { activeInterviewSessionIds: sessionId },
        { $expr: { $lt: [{ $size: { $ifNull: ['$activeInterviewSessionIds', []] } }, maximum] } }
      ]
    }, { $addToSet: { activeInterviewSessionIds: sessionId } }, { returnDocument: 'after' });
    return Boolean(user);
  }

  releaseActiveSlot(userId, sessionId) {
    return this.User.updateOne({ _id: userId }, { $pull: { activeInterviewSessionIds: sessionId } });
  }

  updateSession(id, userId, allowedStatuses, update) {
    return this.InterviewSession.findOneAndUpdate(
      { _id: id, userId, deletedAt: null, status: { $in: allowedStatuses } },
      { ...update, $inc: { ...(update.$inc || {}), version: 1, syncVersion: 1 }, $set: { ...(update.$set || {}), lastActivityAt: new Date() } },
      { returnDocument: 'after', runValidators: true }
    ).then(async (updated) => {
      if (updated && ['completed', 'cancelled'].includes(update.$set?.status)) {
        await this.releaseActiveSlot(userId, updated._id);
      }
      return updated;
    });
  }

  async listSessions(userId, query) {
    const filter = { userId, deletedAt: null };
    if (query.status) filter.status = query.status;
    if (query.mode) filter.mode = query.mode;
    const [items, total] = await Promise.all([
      this.InterviewSession.find(filter).sort(query.sort).skip(query.skip).limit(query.limit).lean(),
      this.InterviewSession.countDocuments(filter)
    ]);
    return { items, total };
  }

  findRole(roleId, userId) {
    return this.JobRole.findOne({ _id: roleId, isActive: true, $or: [{ isCustom: false }, { createdBy: userId }] });
  }

  findOwnedResume(resumeId, userId) {
    return this.Resume.findOne({ _id: resumeId, userId });
  }

  async saveQuestions(session, questions, generatedBy) {
    const lock = await this.InterviewSession.findOneAndUpdate(
      {
        _id: session._id,
        userId: session.userId,
        $or: [
          { questionGenerationStatus: 'not_started' },
          { questionGenerationStatus: 'generating', lastActivityAt: { $lte: new Date(Date.now() - 300000) } }
        ]
      },
      { $set: { questionGenerationStatus: 'generating', lastActivityAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!lock) {
      const current = await this.InterviewQuestion.find({ sessionId: session._id }).sort({ order: 1 }).lean();
      if (current.length) return current;
      throw new ConflictError('Question generation is already in progress');
    }
    const docs = questions.map((question, index) => ({
      sessionId: session._id,
      order: index,
      text: question.text,
      category: question.category,
      difficulty: question.difficulty,
      type: question.type,
      expectedKeywords: question.expectedKeywords || [],
      generatedBy
    }));
    try {
      await this.InterviewQuestion.insertMany(docs, { ordered: true });
      const sessionUpdate = await this.InterviewSession.updateOne(
        { _id: session._id, userId: session.userId, questionGenerationStatus: 'generating' },
        { $set: { totalQuestions: docs.length, aiProvider: generatedBy.provider, aiModel: generatedBy.model, questionGenerationStatus: 'ready', lastActivityAt: new Date() }, $inc: { version: 1, syncVersion: 1 } }
      );
      if (!sessionUpdate.modifiedCount) throw new ConflictError('Interview changed during question generation');
      return this.InterviewQuestion.find({ sessionId: session._id }).sort({ order: 1 }).lean();
    } catch (error) {
      await this.InterviewQuestion.deleteMany({ sessionId: session._id });
      await this.InterviewSession.updateOne(
        { _id: session._id, questionGenerationStatus: 'generating' },
        { $set: { questionGenerationStatus: 'not_started' } }
      );
      throw error;
    }
  }

  listQuestions(sessionId) {
    return this.InterviewQuestion.find({ sessionId }).sort({ order: 1 }).lean();
  }

  findQuestion(sessionId, questionId) {
    return this.InterviewQuestion.findOne({ _id: questionId, sessionId });
  }

  markPresented(questionId, now) {
    return this.InterviewQuestion.findOneAndUpdate(
      { _id: questionId, presentedAt: null },
      { $set: { presentedAt: now } },
      { returnDocument: 'after' }
    ).then((updated) => updated || this.InterviewQuestion.findById(questionId));
  }

  findAnswerByOperation(userId, sessionId, operationId) {
    return this.InterviewAnswer.findOne({ userId, sessionId, operationId }).lean();
  }

  findAnswerForQuestion(sessionId, questionId, userId) {
    return this.InterviewAnswer.findOne({ sessionId, questionId, userId, deletedAt: null }).lean();
  }

  async appendFollowUp(session, question, generatedBy) {
    const order = session.totalQuestions;
    const reserved = await this.InterviewSession.findOneAndUpdate(
      { _id: session._id, userId: session.userId, totalQuestions: order, status: { $in: ['created', 'in_progress'] } },
      { $inc: { totalQuestions: 1, version: 1, syncVersion: 1 }, $set: { aiProvider: generatedBy.provider, aiModel: generatedBy.model, lastActivityAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!reserved) throw new ConflictError('Interview changed while generating a follow-up');
    try {
      return await this.InterviewQuestion.create({
        sessionId: session._id, order, text: question.text, category: question.category,
        difficulty: question.difficulty, type: 'follow_up', parentQuestionId: question.parentQuestionId,
        expectedKeywords: question.expectedKeywords || [], generatedBy
      });
    } catch (error) {
      await this.InterviewSession.updateOne(
        { _id: session._id, totalQuestions: order + 1 },
        { $inc: { totalQuestions: -1 }, $set: { lastActivityAt: new Date() } }
      );
      throw error;
    }
  }

  async expireSession(id, now, elapsedSeconds) {
    const updated = await this.InterviewSession.findOneAndUpdate(
      { _id: id, status: { $in: ['created', 'in_progress', 'paused'] } },
      { $set: { status: 'expired', completedAt: now, lastActivityAt: now, startedAt: null, accumulatedElapsedSeconds: elapsedSeconds }, $inc: { version: 1, syncVersion: 1 } },
      { returnDocument: 'after' }
    );
    if (updated) await this.releaseActiveSlot(updated.userId, updated._id);
    return updated;
  }

  async createAnswer(data) {
    try {
      return await this.InterviewAnswer.create(data);
    } catch (error) {
      if (error.code !== 11000) throw error;
      const idempotent = await this.findAnswerByOperation(data.userId, data.sessionId, data.operationId);
      if (idempotent) return idempotent;
      throw new ConflictError('An answer has already been submitted for this question');
    }
  }

  listAnswers(sessionId, userId) {
    return this.InterviewAnswer.find({ sessionId, userId, deletedAt: null }).sort({ submittedAt: 1 }).lean();
  }

  async getProgress(session, questions) {
    const answers = await this.InterviewAnswer.find({ sessionId: session._id, userId: session.userId, deletedAt: null }).select('questionId').lean();
    const answered = new Set(answers.map((answer) => String(answer.questionId)));
    const currentQuestionIndex = questions.findIndex((question) => !answered.has(String(question._id)));
    return { answeredCount: answered.size, currentQuestionIndex: currentQuestionIndex === -1 ? questions.length : currentQuestionIndex };
  }

  async findExpirableSessions() {
    return this.InterviewSession.find({ deletedAt: null, status: { $in: ['created', 'in_progress', 'paused'] } });
  }

  async softDelete(id, userId) {
    const current = await this.InterviewSession.findOne({ _id: id, userId, deletedAt: null });
    if (!current) return null;
    const updated = await this.InterviewSession.findOneAndUpdate(
      { _id: id, userId, deletedAt: null, status: current.status },
      { $set: { deletedAt: new Date(), lastActivityAt: new Date() }, $inc: { version: 1, syncVersion: 1 } },
      { returnDocument: 'after' }
    );
    if (updated && ['created', 'in_progress', 'paused'].includes(current.status)) {
      await this.releaseActiveSlot(userId, updated._id);
    }
    return updated;
  }
}
