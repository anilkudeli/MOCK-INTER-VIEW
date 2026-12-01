function clamp(value) { const number = Number(value); return Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : null; }
function mean(values) { const numbers = values.filter((value) => Number.isFinite(Number(value))).map(Number); return numbers.length ? clamp(numbers.reduce((sum, value) => sum + value, 0) / numbers.length) : null; }

export class AnalyticsService {
  constructor({ repository, clock = () => new Date() }) { this.repository = repository; this.clock = clock; }

  async rebuild(userId) {
    const [sessions, evaluations, reports, questions] = await Promise.all([
      this.repository.listUserSessions(userId),
      this.repository.listUserEvaluations(userId),
      this.repository.listUserReports(userId),
      Promise.resolve(this.repository.InterviewQuestion ? this.repository.InterviewQuestion.find({}).lean() : [])
    ]);
    const questionMap = new Map((Array.isArray(questions) ? questions : []).map((question) => [String(question._id), question]));

    const categoryBuckets = {};
    const skillBuckets = {};
    const communicationScores = [];
    const timeline = [];

    for (const evaluation of evaluations) {
      const question = questionMap.get(String(evaluation.questionId));
      const category = question?.category || 'Uncategorized';
      categoryBuckets[category] ||= [];
      categoryBuckets[category].push(clamp(evaluation.questionScore));
      skillBuckets[category] ||= [];
      skillBuckets[category].push(clamp(evaluation.questionScore));
      if (evaluation.criteriaScores?.communication !== undefined) communicationScores.push(clamp(evaluation.criteriaScores.communication));
      const session = sessions.find((item) => String(item._id) === String(evaluation.sessionId));
      timeline.push({ date: session?.completedAt || evaluation.evaluationMetadata?.evaluatedAt || evaluation.createdAt || this.clock(), score: clamp(evaluation.questionScore), sessionId: evaluation.sessionId });
    }

    const perCategory = Object.fromEntries(Object.entries(categoryBuckets).map(([key, values]) => [key, mean(values)]));
    const perSkill = Object.fromEntries(Object.entries(skillBuckets).map(([key, values]) => [key, mean(values)]));
    const weakAreas = Object.entries(perCategory).filter(([, score]) => score !== null && score < 70).sort((a, b) => a[1] - b[1]).slice(0, 10).map(([area, averageScore]) => ({ area, averageScore, sampleCount: categoryBuckets[area].length }));

    const completedScores = sessions.filter((session) => session.status === 'completed' && session.overallScore !== null).map((session) => clamp(session.overallScore));
    const averageScore = mean([
      ...completedScores,
      ...evaluations.map((evaluation) => clamp(evaluation.questionScore)).filter((value) => value !== null)
    ]);

    const timelineMap = new Map();
    for (const point of timeline) {
      const key = String(point.sessionId);
      if (!timelineMap.has(key)) timelineMap.set(key, { date: point.date, scores: [] });
      timelineMap.get(key).scores.push(point.score);
    }
    const progressTimeline = [...timelineMap.entries()].map(([sessionId, value]) => ({ date: value.date, score: mean(value.scores), sessionId })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const data = {
      totals: {
        interviews: sessions.length,
        completed: sessions.filter((session) => session.status === 'completed').length,
        evaluated: sessions.filter((session) => session.evaluationStatus?.status === 'completed').length,
        reports: reports.length
      },
      averageScore,
      perSkill,
      perCategory,
      communicationAverage: mean(communicationScores),
      weakAreas,
      progressTimeline,
      lastComputedAt: this.clock(),
      computationVersion: 1
    };
    return this.repository.saveAnalytics(userId, data);
  }

  async summary(userId) { const analytics = await this.repository.findAnalytics(userId); if (!analytics) return this.rebuild(userId); return analytics; }
  async skills(userId) { const analytics = await this.summary(userId); return { perSkill: analytics.perSkill || {}, weakAreas: analytics.weakAreas || [] }; }
  async communication(userId) { const analytics = await this.summary(userId); return { communicationAverage: analytics.communicationAverage, weakAreas: analytics.weakAreas || [] }; }
  async weakAreas(userId) { const analytics = await this.summary(userId); return { weakAreas: analytics.weakAreas || [] }; }

  async progress(userId, query) {
    const analytics = await this.summary(userId);
    const range = query.range || 'all';
    const now = this.clock();
    let from = null;
    if (range === '30d') from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    if (range === '90d') from = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    if (range === 'year') from = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    const timeline = (analytics.progressTimeline || []).filter((point) => !from || new Date(point.date).getTime() >= from.getTime()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return { range, timeline };
  }

  async history(userId) {
    const [sessions, reports] = await Promise.all([this.repository.listUserSessions(userId), this.repository.listUserReports(userId)]);
    return { items: sessions.filter((session) => session.status === 'completed').sort((a, b) => new Date(b.completedAt || b.createdAt).getTime() - new Date(a.completedAt || a.createdAt).getTime()).map((session) => ({ sessionId: String(session._id), completedAt: session.completedAt, overallScore: session.overallScore, scoreType: session.scoreType, mode: session.mode, reportAvailable: reports.some((report) => String(report.sessionId) === String(session._id)) })) };
  }

  async rebuildAndReturn(userId) { return this.rebuild(userId); }
  async adminOverview() { const results = await this.repository.aggregateAdminOverview(); return results[0] || { users: 0, completed: 0, evaluated: 0, reports: 0, averageScore: null }; }
}
