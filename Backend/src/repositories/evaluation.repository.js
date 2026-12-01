export class EvaluationRepository {
  constructor({ InterviewSession, InterviewQuestion, InterviewAnswer, InterviewEvaluation }) {
    this.InterviewSession = InterviewSession;
    this.InterviewQuestion = InterviewQuestion;
    this.InterviewAnswer = InterviewAnswer;
    this.InterviewEvaluation = InterviewEvaluation;
  }

  findSession(id, userId) { return this.InterviewSession.findOne({ _id: id, userId, deletedAt: null }); }
  findQuestion(sessionId, questionId) { return this.InterviewQuestion.findOne({ _id: questionId, sessionId }); }
  findAnswerForQuestion(sessionId, questionId, userId) { return this.InterviewAnswer.findOne({ sessionId, questionId, userId, deletedAt: null }).sort({ attemptNumber: -1, submittedAt: -1 }); }
  listAnswers(sessionId, userId) { return this.InterviewAnswer.find({ sessionId, userId, deletedAt: null }).sort({ submittedAt: 1 }).lean(); }
  findCurrentEvaluation(sessionId, questionId) { return this.InterviewEvaluation.findOne({ sessionId, questionId, isCurrent: true }).sort({ evaluationVersion: -1 }).lean(); }
  listCurrentEvaluations(sessionId) { return this.InterviewEvaluation.find({ sessionId, isCurrent: true }).sort({ createdAt: 1 }).lean(); }
  async nextEvaluationVersion(sessionId) {
    const latest = await this.InterviewEvaluation.findOne({ sessionId }).sort({ evaluationVersion: -1 }).select('evaluationVersion').lean();
    return (latest?.evaluationVersion || 0) + 1;
  }
  async markPreviousEvaluationsCurrent(sessionId, questionId) {
    const previous = await this.InterviewEvaluation.find({ sessionId, questionId, isCurrent: true }).select('_id').lean();
    for (const evaluation of previous) {
      await this.InterviewEvaluation.findOneAndUpdate({ _id: evaluation._id }, { $set: { isCurrent: false } }, { runValidators: true });
    }
  }
  createEvaluation(data) { return this.InterviewEvaluation.create(data); }

  async setEvaluationStatus(sessionId, userId, status) {
    const set = { 'evaluationStatus.status': status.status, 'evaluationStatus.jobId': status.jobId || null, 'evaluationStatus.startedAt': status.startedAt || null, 'evaluationStatus.completedAt': status.completedAt || null, 'evaluationStatus.error': status.error || null };
    if (status.provider !== undefined) set['evaluationStatus.provider'] = status.provider;
    if (status.model !== undefined) set['evaluationStatus.model'] = status.model;
    if (status.rubricVersion !== undefined) set['evaluationStatus.rubricVersion'] = status.rubricVersion;
    if (status.evaluationVersion !== undefined) set['evaluationStatus.evaluationVersion'] = status.evaluationVersion;
    await this.InterviewSession.updateOne({ _id: sessionId, userId, deletedAt: null }, { $set: set });
  }

  async updateSessionOverall(sessionId, userId, summary, rubricVersion) {
    await this.InterviewSession.updateOne({ _id: sessionId, userId, deletedAt: null }, { $set: {
      overallScore: summary.overallScore,
      scoreType: summary.scoreType,
      evaluationSummary: summary,
      'evaluationStatus.rubricVersion': rubricVersion,
      'evaluationStatus.evaluationVersion': (await this.InterviewEvaluation.findOne({ sessionId }).sort({ evaluationVersion: -1 }).select('evaluationVersion').lean())?.evaluationVersion || null
    }, $inc: { version: 1, syncVersion: 1 } });
  }

  async updateSessionEvaluationSummary(sessionId, summary) {
    await this.InterviewSession.updateOne({ _id: sessionId, deletedAt: null }, { $set: {
      overallScore: summary.overallScore,
      scoreType: summary.scoreType,
      evaluationSummary: summary
    }, $inc: { version: 1, syncVersion: 1 } });
  }
}
