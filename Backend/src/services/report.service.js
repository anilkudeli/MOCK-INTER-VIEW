import PDFDocument from 'pdfkit';
import { BadRequestError, NotFoundError } from '../utils/appError.js';

const DISCLAIMER = 'AI-generated scores and feedback are estimates, not objectively verified interview results. Only deterministic keyword, length and time components are objectively computed.';

function clamp(value) { const number = Number(value); return Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : 0; }
function mean(values) { return values.length ? clamp(values.reduce((sum, value) => sum + value, 0) / values.length) : null; }
function signedDelta(value) { const number = Number(value); return Number.isFinite(number) ? Math.min(100, Math.max(-100, Math.round(number))) : null; }

export class ReportService {
  constructor({ repository, analyticsService, aiService, env, clock = () => new Date() }) {
    this.repository = repository;
    this.analyticsService = analyticsService;
    this.aiService = aiService;
    this.env = env;
    this.clock = clock;
  }

  async generate(sessionId, userId, options = {}) {
    const session = await this.repository.findSession(sessionId, userId);
    if (!session) throw new NotFoundError('Interview session not found');
    if (session.status !== 'completed') throw new BadRequestError('Only completed interviews can generate reports');

    const evaluations = await this.repository.listCurrentEvaluations(sessionId);
    if (!evaluations.length) throw new BadRequestError('Interview evaluation must be completed before generating a report');

    if (!options.force) {
      const existing = await this.repository.findReportBySession(sessionId, userId);
      if (existing) return existing;
    }

    const questions = await this.repository.listQuestions(sessionId);
    const questionMap = new Map(questions.map((question) => [String(question._id), question]));

    const perCriterion = {};
    for (const key of ['technicalAccuracy', 'relevance', 'communication', 'problemSolving', 'completeness', 'clarity', 'keywordRelevance']) {
      perCriterion[key] = mean(evaluations.map((evaluation) => evaluation.criteriaScores?.[key]).filter((value) => value !== undefined));
    }
    const perCategory = {};
    for (const evaluation of evaluations) {
      const question = questionMap.get(String(evaluation.questionId));
      const category = question?.category || 'Uncategorized';
      perCategory[category] ||= [];
      perCategory[category].push(clamp(evaluation.questionScore));
    }
    const categorySnapshot = Object.fromEntries(Object.entries(perCategory).map(([category, values]) => [category, mean(values)]));

    const strengths = [...new Set(evaluations.flatMap((evaluation) => evaluation.strengths || []).filter(Boolean))].slice(0, 10);
    const weaknesses = [...new Set(evaluations.flatMap((evaluation) => evaluation.weaknesses || []).filter(Boolean))].slice(0, 10);
    const topics = [...new Set(evaluations.flatMap((evaluation) => evaluation.recommendedTopics || []).filter(Boolean))].slice(0, 10);
    const ruleRecommendations = [];
    if (perCriterion.communication !== null && perCriterion.communication < 70) ruleRecommendations.push('Practice structured, concise communication with concrete examples.');
    if (perCriterion.problemSolving !== null && perCriterion.problemSolving < 70) ruleRecommendations.push('Explain the problem-solving steps, trade-offs and complexity.');
    if (perCriterion.keywordRelevance !== null && perCriterion.keywordRelevance < 70) ruleRecommendations.push('Cover the expected role and technology keywords in a clear context.');
    ruleRecommendations.push(...topics.map((topic) => `Review and practice: ${String(topic).slice(0, 300)}`));
    const recommendations = [...new Set(ruleRecommendations)].slice(0, 12);

    const overall = mean(evaluations.map((evaluation) => evaluation.questionScore));
    const previous = await this.repository.findPreviousReport(userId, session.jobRoleId, session.completedAt || session.createdAt);
    let comparison = { previousReportId: null, scoreDelta: null, improvedAreas: [], declinedAreas: [] };
    if (previous) {
      comparison.previousReportId = previous._id;
      comparison.scoreDelta = overall === null || previous.snapshot?.overallScore === null
        ? null
        : signedDelta(overall - previous.snapshot.overallScore);
      const previousCategory = previous.snapshot?.perCategory || {};
      for (const [category, score] of Object.entries(categorySnapshot)) {
        if (previousCategory[category] !== undefined) {
          const delta = score - previousCategory[category];
          if (delta >= 5) comparison.improvedAreas.push(category);
          if (delta <= -5) comparison.declinedAreas.push(category);
        }
      }
    }

    const attempts = await this.repository.countAttemptsForRole(userId, session.jobRoleId);
    const latest = await this.repository.latestReportVersion(sessionId);
    const aiUsed = evaluations.some((evaluation) => evaluation.scoreType === 'ai_estimate');
    const scoreTypeLabels = Object.fromEntries(evaluations.map((evaluation) => [String(evaluation.questionId), evaluation.scoreType || 'rule_based']));

    const report = await this.repository.createReport({
      sessionId, userId, jobRoleId: session.jobRoleId,
      attemptNumber: attempts + 1,
      snapshot: {
        overallScore: overall,
        perCategory: categorySnapshot,
        perCriterion,
        questionScores: evaluations.map((evaluation) => ({ questionId: evaluation.questionId, answerId: evaluation.answerId, score: clamp(evaluation.questionScore) }))
      }, strengths, weaknesses, recommendations, comparison,
      scoreType: aiUsed ? 'ai_estimate' : 'rule_based', scoreTypeLabels, disclaimer: DISCLAIMER,
      reportVersion: (latest?.reportVersion || 0) + 1,
      generatedAt: this.clock()
    });

    if (this.analyticsService) await this.analyticsService.rebuild(userId);
    return report;
  }

  async list(userId, query) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const [reports, total] = await Promise.all([this.repository.listReports(userId, page, limit), this.repository.countReports(userId)]);
    return { items: reports, pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNext: page * limit < total, hasPrevious: page > 1 } };
  }

  async get(reportId, userId) {
    const report = await this.repository.findReport(reportId, userId);
    if (!report) throw new NotFoundError('Report not found');
    return report;
  }

  async forSession(sessionId, userId) {
    const report = await this.repository.findReportBySession(sessionId, userId);
    if (!report) throw new NotFoundError('Report not found');
    return report;
  }

  async compare(reportId, otherId, userId) {
    const [current, other] = await Promise.all([this.repository.findReport(reportId, userId), this.repository.findReport(otherId, userId)]);
    if (!current || !other) throw new NotFoundError('Report not found');
    const currentCategories = current.snapshot?.perCategory || {};
    const otherCategories = other.snapshot?.perCategory || {};
    const categories = [...new Set([...Object.keys(currentCategories), ...Object.keys(otherCategories)])];
    const currentScore = current.snapshot?.overallScore ?? null;
    const otherScore = other.snapshot?.overallScore ?? null;
    return {
      left: { reportId: String(current._id), attemptNumber: current.attemptNumber, overallScore: currentScore },
      right: { reportId: String(other._id), attemptNumber: other.attemptNumber, overallScore: otherScore },
      scoreDelta: currentScore === null || otherScore === null ? null : signedDelta(currentScore - otherScore),
      categoryDeltas: Object.fromEntries(categories.map((category) => [category, (currentCategories[category] ?? null) === null || (otherCategories[category] ?? null) === null ? null : signedDelta((currentCategories[category] ?? 0) - (otherCategories[category] ?? 0))]))
    };
  }

  async attempts(userId, jobRoleId) { return this.repository.listAttempts(userId, jobRoleId); }

  async pdf(reportId, userId) {
    const report = await this.get(reportId, userId);
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'MockMate Interview Report' } });
    doc.fontSize(20).text('MockMate Interview Report', { underline: true });
    doc.moveDown().fontSize(11).text(`Attempt: ${report.attemptNumber}`);
    doc.text(`Overall score: ${report.snapshot?.overallScore ?? 'N/A'} / 100`);
    doc.text(`Score type: ${report.scoreType}`);
    doc.moveDown().fontSize(12).text('Per-category breakdown');
    for (const [category, score] of Object.entries(report.snapshot?.perCategory || {})) doc.fontSize(10).text(`${String(category).slice(0, 100)}: ${score}/100`);
    doc.moveDown().fontSize(12).text('Strengths');
    for (const item of report.strengths || []) doc.fontSize(10).text(`• ${String(item).slice(0, 1000)}`);
    doc.moveDown().fontSize(12).text('Weaknesses');
    for (const item of report.weaknesses || []) doc.fontSize(10).text(`• ${String(item).slice(0, 1000)}`);
    doc.moveDown().fontSize(12).text('Recommendations');
    for (const item of report.recommendations || []) doc.fontSize(10).text(`• ${String(item).slice(0, 1000)}`);
    doc.moveDown().fontSize(9).fillColor('#555555').text(report.disclaimer);
    doc.end();
    return doc;
  }
}
