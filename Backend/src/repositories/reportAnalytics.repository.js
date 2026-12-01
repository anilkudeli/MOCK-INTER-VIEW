export class ReportAnalyticsRepository {
  constructor({ InterviewReport, UserAnalytics, InterviewSession, InterviewQuestion, InterviewAnswer, InterviewEvaluation, JobRole }) {
    this.InterviewReport = InterviewReport;
    this.UserAnalytics = UserAnalytics;
    this.InterviewSession = InterviewSession;
    this.InterviewQuestion = InterviewQuestion;
    this.InterviewAnswer = InterviewAnswer;
    this.InterviewEvaluation = InterviewEvaluation;
    this.JobRole = JobRole;
  }

  findSession(sessionId, userId) { return this.InterviewSession.findOne({ _id: sessionId, userId, deletedAt: null }); }
  findReport(id, userId) { return this.InterviewReport.findOne({ _id: id, userId }); }
  findReportBySession(sessionId, userId) { return this.InterviewReport.findOne({ sessionId, userId }).sort({ reportVersion: -1 }); }
  listReports(userId, page, limit) { return this.InterviewReport.find({ userId }).sort({ generatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(); }
  countReports(userId) { return this.InterviewReport.countDocuments({ userId }); }
  listAttempts(userId, jobRoleId) { const filter = { userId }; if (jobRoleId) filter.jobRoleId = jobRoleId; return this.InterviewReport.find(filter).sort({ generatedAt: -1 }).lean(); }
  findPreviousReport(userId, jobRoleId, sessionCreatedAt) { return this.InterviewReport.findOne({ userId, jobRoleId, generatedAt: { $lt: sessionCreatedAt } }).sort({ generatedAt: -1 }).lean(); }
  latestReportVersion(sessionId) { return this.InterviewReport.findOne({ sessionId }).sort({ reportVersion: -1 }).select('reportVersion').lean(); }
  async countAttemptsForRole(userId, jobRoleId) { return this.InterviewReport.countDocuments({ userId, jobRoleId }); }
  createReport(data) { return this.InterviewReport.create(data); }
  deleteSessionReports(sessionId) { return this.InterviewReport.deleteMany({ sessionId }); }

  listCurrentEvaluations(sessionId) { return this.InterviewEvaluation.find({ sessionId, isCurrent: true }).lean(); }
  listAnswers(sessionId, userId) { return this.InterviewAnswer.find({ sessionId, userId, deletedAt: null }).lean(); }
  listQuestions(sessionId) { return this.InterviewQuestion.find({ sessionId }).lean(); }
  findRole(roleId) { return this.JobRole?.findById(roleId).lean(); }

  findAnalytics(userId) { return this.UserAnalytics.findOne({ userId }); }
  async saveAnalytics(userId, data) { return this.UserAnalytics.findOneAndUpdate({ userId }, { $set: data }, { upsert: true, returnDocument: 'after', runValidators: true }); }
  listUserSessions(userId) { return this.InterviewSession.find({ userId, deletedAt: null }).lean(); }
  listUserEvaluations(userId) { return this.InterviewEvaluation.find({ userId, isCurrent: true }).lean(); }
  listUserReports(userId) { return this.InterviewReport.find({ userId }).sort({ generatedAt: -1 }).lean(); }
  listAllUserAnalytics() { return this.UserAnalytics.find({}).lean(); }
  aggregateAdminOverview() { return this.UserAnalytics.aggregate([
    { $group: { _id: null, users: { $sum: 1 }, completed: { $sum: '$totals.completed' }, evaluated: { $sum: '$totals.evaluated' }, reports: { $sum: '$totals.reports' }, averageScore: { $avg: '$averageScore' } } },
    { $project: { _id: 0, users: 1, completed: 1, evaluated: 1, reports: 1, averageScore: { $round: ['$averageScore', 2] } } }
  ]); }
}
