import { BadRequestError, ConflictError, NotFoundError, TooManyRequestsError } from '../utils/appError.js';
import { buildPagination } from '../utils/pagination.js';

const ACTIVE_STATES = ['created', 'in_progress', 'paused'];

export class InterviewService {
  constructor({ repository, aiService, env, clock = () => new Date() }) {
    this.repository = repository;
    this.aiService = aiService;
    this.env = env;
    this.clock = clock;
  }

  async create(userId, input) {
    const existing = await this.repository.findByOperationId(userId, input.operationId);
    if (existing) {
      if (ACTIVE_STATES.includes(existing.status) && !(await this.repository.reserveActiveSlot(userId, existing._id, this.env.MAX_CONCURRENT_INTERVIEW_SESSIONS))) {
        throw new TooManyRequestsError('Maximum concurrent interview sessions reached');
      }
      return existing;
    }
    const role = await this.repository.findRole(input.jobRoleId, userId);
    if (!role) throw new BadRequestError('Job role is unavailable');
    if (!role.supportedExperienceLevels.includes(input.experienceLevel)) {
      throw new BadRequestError('Experience level is not supported by this job role');
    }
    if (input.resumeId && !(await this.repository.findOwnedResume(input.resumeId, userId))) {
      throw new NotFoundError('Resume not found');
    }
    let session;
    try {
      session = await this.repository.createSession({ ...input, userId, lastActivityAt: this.clock() });
    } catch (error) {
      if (error.code === 11000) {
        const duplicate = await this.repository.findByOperationId(userId, input.operationId);
        if (duplicate && (!ACTIVE_STATES.includes(duplicate.status) || await this.repository.reserveActiveSlot(userId, duplicate._id, this.env.MAX_CONCURRENT_INTERVIEW_SESSIONS))) {
          return duplicate;
        }
        if (duplicate) throw new TooManyRequestsError('Maximum concurrent interview sessions reached');
      }
      throw error;
    }
    let slotReserved;
    try {
      slotReserved = await this.repository.reserveActiveSlot(userId, session._id, this.env.MAX_CONCURRENT_INTERVIEW_SESSIONS);
    } catch (error) {
      await this.repository.InterviewSession.deleteOne({ _id: session._id });
      throw error;
    }
    if (!slotReserved) {
      await this.repository.InterviewSession.deleteOne({ _id: session._id });
      throw new TooManyRequestsError('Maximum concurrent interview sessions reached');
    }
    return session;
  }

  async requireSession(id, userId) {
    const session = await this.repository.findSession(id, userId);
    if (!session) throw new NotFoundError('Interview session not found');
    return session;
  }

  elapsedSeconds(session, now = this.clock()) {
    const running = session.status === 'in_progress' && session.startedAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000))
      : 0;
    return (session.accumulatedElapsedSeconds || 0) + running;
  }

  async assertNotExpired(session) {
    if (this.elapsedSeconds(session) >= session.durationMinutes * 60) {
      await this.repository.expireSession(session._id, this.clock(), Math.min(this.elapsedSeconds(session), session.durationMinutes * 60));
      throw new ConflictError('Interview duration has expired');
    }
  }

  async transition(id, userId, allowed, update, message) {
    const session = await this.requireSession(id, userId);
    await this.assertNotExpired(session);
    const updated = await this.repository.updateSession(id, userId, allowed, update);
    if (!updated) throw new ConflictError(`Cannot ${message} an interview in ${session.status} state`);
    return updated;
  }

  start(id, userId) {
    const now = this.clock();
    return this.transition(id, userId, ['created'], { $set: { status: 'in_progress', startedAt: now, pausedAt: null } }, 'start');
  }

  async pause(id, userId) {
    const session = await this.requireSession(id, userId);
    await this.assertNotExpired(session);
    const now = this.clock();
    const delta = session.startedAt ? Math.max(0, Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000)) : 0;
    const updated = await this.repository.updateSession(id, userId, ['in_progress'], {
      $set: { status: 'paused', startedAt: null, pausedAt: now },
      $inc: { accumulatedElapsedSeconds: delta }
    });
    if (!updated) throw new ConflictError('Cannot pause an interview that is not in progress');
    return updated;
  }

  resume(id, userId) {
    const now = this.clock();
    return this.transition(id, userId, ['paused'], { $set: { status: 'in_progress', startedAt: now, pausedAt: null } }, 'resume');
  }

  async complete(id, userId) {
    const session = await this.requireSession(id, userId);
    await this.assertNotExpired(session);
    const now = this.clock();
    const delta = session.status === 'in_progress' && session.startedAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000))
      : 0;
    const updated = await this.repository.updateSession(id, userId, ['in_progress', 'paused'], {
      $set: { status: 'completed', startedAt: null, completedAt: now },
      $inc: { accumulatedElapsedSeconds: delta }
    });
    if (!updated) throw new ConflictError(`Cannot complete an interview in ${session.status} state`);
    return updated;
  }

  async cancel(id, userId) {
    const session = await this.requireSession(id, userId);
    await this.assertNotExpired(session);
    const now = this.clock();
    const delta = session.status === 'in_progress' && session.startedAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000))
      : 0;
    const updated = await this.repository.updateSession(id, userId, ['created', 'in_progress', 'paused'], {
      $set: { status: 'cancelled', startedAt: null, completedAt: now },
      $inc: { accumulatedElapsedSeconds: delta }
    });
    if (!updated) throw new ConflictError(`Cannot cancel an interview in ${session.status} state`);
    return updated;
  }

  async remove(id, userId) {
    const session = await this.repository.softDelete(id, userId);
    if (!session) throw new NotFoundError('Interview session not found');
    return { id: String(session._id), deleted: true };
  }

  async list(userId, query) {
    const { items, total } = await this.repository.listSessions(userId, {
      ...query, skip: (query.page - 1) * query.limit
    });
    return { items, pagination: buildPagination({ page: query.page, limit: query.limit, total }) };
  }

  async get(id, userId) {
    return this.requireSession(id, userId);
  }

  async generateQuestions(id, userId, requestedCount) {
    const session = await this.requireSession(id, userId);
    if (!ACTIVE_STATES.includes(session.status)) throw new ConflictError('Questions can only be generated for an active interview');
    await this.assertNotExpired(session);
    const existing = await this.repository.listQuestions(session._id);
    if (existing.length) return existing;
    const role = await this.repository.findRole(session.jobRoleId, userId);
    if (!role) throw new NotFoundError('Job role not found');
    const count = requestedCount || session.questionCount || 5;
    const generated = await this.aiService.generateQuestions({
      role: role.title,
      level: session.experienceLevel,
      difficulty: session.difficulty,
      category: session.categories.join(', '),
      count,
      resume: ''
    }, userId);
    const questions = generated.questions.slice(0, count);
    if (!questions.length) throw new BadRequestError('AI did not generate any interview questions');
    return this.repository.saveQuestions(session, questions, {
      provider: generated.provider,
      model: generated.model,
      promptVersion: generated.promptVersion
    });
  }

  async questions(id, userId) {
    const session = await this.requireSession(id, userId);
    return this.repository.listQuestions(session._id);
  }

  async nextQuestion(id, userId) {
    const session = await this.requireSession(id, userId);
    await this.assertNotExpired(session);
    if (session.status !== 'in_progress') throw new ConflictError('Interview must be in progress to retrieve the next question');
    const questions = await this.repository.listQuestions(session._id);
    const answers = await this.repository.listAnswers(session._id, userId);
    const answered = new Set(answers.map((answer) => String(answer.questionId)));
    const next = questions.find((question) => !answered.has(String(question._id)));
    if (!next) return { question: null, completed: true };
    const marked = await this.repository.markPresented(next._id, this.clock());
    return { question: marked, completed: false };
  }

  async followUp(id, userId, questionId) {
    const session = await this.requireSession(id, userId);
    await this.assertNotExpired(session);
    if (!['created', 'in_progress'].includes(session.status)) throw new ConflictError('Follow-up questions require an active interview');
    const parent = await this.repository.findQuestion(session._id, questionId);
    if (!parent) throw new NotFoundError('Question not found');
    const answer = await this.repository.findAnswerForQuestion(session._id, parent._id, userId);
    if (!answer) throw new BadRequestError('A submitted answer is required before generating a follow-up');
    const generated = await this.aiService.generateFollowUp({ question: parent.text, answer: answer.answerText }, userId);
    const question = generated.questions[0];
    if (!question) throw new BadRequestError('AI did not generate a follow-up question');
    return this.repository.appendFollowUp(session, { ...question, parentQuestionId: parent._id }, {
      provider: generated.provider, model: generated.model, promptVersion: generated.promptVersion
    });
  }

  async submitAnswer(id, userId, input) {
    const session = await this.requireSession(id, userId);
    const retry = await this.repository.findAnswerByOperation(userId, session._id, input.operationId);
    if (retry) return retry;
    await this.assertNotExpired(session);
    if (session.status !== 'in_progress') throw new ConflictError('Answers can only be submitted while the interview is in progress');
    const question = await this.repository.findQuestion(session._id, input.questionId);
    if (!question) throw new BadRequestError('Question does not belong to this interview');
    if (!question.presentedAt) throw new BadRequestError('Question must be presented before submitting an answer');
    if (await this.repository.findAnswerForQuestion(session._id, question._id)) {
      throw new ConflictError('An answer has already been submitted for this question');
    }
    const now = this.clock();
    const answer = await this.repository.createAnswer({
      sessionId: session._id,
      questionId: question._id,
      userId,
      answerText: input.answerText,
      operationId: input.operationId,
      submittedAt: now,
      timeTakenSeconds: Math.max(0, Math.floor((now.getTime() - new Date(question.presentedAt).getTime()) / 1000))
    });
    await this.repository.updateSession(id, userId, ['in_progress'], {
      $set: { currentQuestionIndex: Math.min(session.totalQuestions, session.currentQuestionIndex + 1) }
    });
    return answer;
  }

  async answers(id, userId) {
    const session = await this.requireSession(id, userId);
    return this.repository.listAnswers(session._id, userId);
  }

  async progress(id, userId) {
    const session = await this.requireSession(id, userId);
    const questions = await this.repository.listQuestions(session._id);
    const progress = await this.repository.getProgress(session, questions);
    const elapsedSeconds = this.elapsedSeconds(session);
    return {
      status: session.status,
      elapsedSeconds,
      remainingSeconds: Math.max(0, session.durationMinutes * 60 - elapsedSeconds),
      totalQuestions: questions.length,
      answeredCount: progress.answeredCount,
      currentQuestionIndex: progress.currentQuestionIndex,
      completionPercent: questions.length ? Math.round((progress.answeredCount / questions.length) * 100) : 0
    };
  }

  async expireStaleSessions() {
    const now = this.clock();
    const sessions = await this.repository.findExpirableSessions();
    let expired = 0;
    for (const session of sessions) {
      const staleAt = now.getTime() - this.env.INTERVIEW_STALE_MINUTES * 60 * 1000;
      const stale = new Date(session.lastActivityAt || session.updatedAt).getTime() <= staleAt;
      const durationExpired = this.elapsedSeconds(session, now) >= session.durationMinutes * 60;
      if (stale || durationExpired) {
        const elapsed = Math.min(this.elapsedSeconds(session, now), session.durationMinutes * 60);
        const result = await this.repository.expireSession(session._id, now, elapsed);
        if (result) expired += 1;
      }
    }
    return expired;
  }
}
