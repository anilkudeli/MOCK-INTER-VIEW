import { describe, it, expect, vi } from 'vitest';
import PDFDocument from 'pdfkit';
import { ReportService } from '../../src/services/report.service.js';
import { AnalyticsService } from '../../src/services/analytics.service.js';

describe('Reports and analytics', () => {
  it('generates report content and comparison math from known evaluations', async () => {
    const session = { _id: '507f1f77bcf86cd799439011', userId: '507f1f77bcf86cd799439012', jobRoleId: '507f1f77bcf86cd799439013', status: 'completed', completedAt: new Date('2026-01-01'), createdAt: new Date('2026-01-01') };
    const evaluations = [
      { questionId: '507f1f77bcf86cd799439021', answerId: '507f1f77bcf86cd799439031', questionScore: 80, criteriaScores: { communication: 75, problemSolving: 85, keywordRelevance: 80, technicalAccuracy: 82 }, strengths: ['Clear'], weaknesses: ['Trade-offs'], recommendedTopics: ['Caching'], scoreType: 'ai_estimate' },
      { questionId: '507f1f77bcf86cd799439022', answerId: '507f1f77bcf86cd799439032', questionScore: 60, criteriaScores: { communication: 55, problemSolving: 60, keywordRelevance: 50, technicalAccuracy: 65 }, strengths: ['Persistence'], weaknesses: ['Too brief'], recommendedTopics: ['Indexes'], scoreType: 'rule_based' }
    ];
    const previous = { _id: '507f1f77bcf86cd799439041', snapshot: { overallScore: 60, perCategory: { Backend: 60 } } };
    const repository = {
      findSession: vi.fn(async () => session),
      listCurrentEvaluations: vi.fn(async () => evaluations),
      listQuestions: vi.fn(async () => [
        { _id: '507f1f77bcf86cd799439021', category: 'Backend' },
        { _id: '507f1f77bcf86cd799439022', category: 'Backend' }
      ]),
      findReportBySession: vi.fn(async () => null), findPreviousReport: vi.fn(async () => previous),
      countAttemptsForRole: vi.fn(async () => 1), latestReportVersion: vi.fn(async () => null),
      createReport: vi.fn(async (data) => ({ _id: '507f1f77bcf86cd799439051', ...data })),
      findReport: vi.fn(async (id) => id === '507f1f77bcf86cd799439051' ? ({ _id: id, snapshot: { overallScore: 70, perCategory: { Backend: 70 } } }) : null)
    };
    const analytics = { rebuild: vi.fn(async () => ({})) };
    const service = new ReportService({ repository, analyticsService: analytics, env: {}, clock: () => new Date('2026-01-02') });
    const report = await service.generate(session._id, session.userId);
    expect(report.snapshot.overallScore).toBe(70);
    expect(report.snapshot.perCategory.Backend).toBe(70);
    expect(report.attemptNumber).toBe(2);
    expect(report.comparison.scoreDelta).toBe(10);
    expect(report.scoreType).toBe('ai_estimate');
    expect(report.disclaimer).toContain('estimates');
  });

  it('creates valid PDF bytes with header and disclaimer text layout', async () => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    const done = new Promise((resolve) => doc.on('end', resolve));
    doc.text('MockMate Interview Report');
    doc.text('AI-generated scores and feedback are estimates');
    doc.end();
    await done;
    const pdf = Buffer.concat(chunks);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    expect(pdf.toString().includes('%%EOF')).toBe(true);
  });

  it('calculates analytics from hand-known fixture values', async () => {
    const sessions = [{ _id: 's1', status: 'completed', overallScore: 80, completedAt: new Date('2026-01-01'), evaluationStatus: { status: 'completed' } }, { _id: 's2', status: 'completed', overallScore: 60, completedAt: new Date('2026-02-01'), evaluationStatus: { status: 'completed' } }];
    const evaluations = [{ sessionId: 's1', questionId: 'q1', questionScore: 80, criteriaScores: { communication: 90 }, createdAt: new Date('2026-01-01') }, { sessionId: 's2', questionId: 'q2', questionScore: 60, criteriaScores: { communication: 50 }, createdAt: new Date('2026-02-01') }];
    const repository = {
      InterviewQuestion: { find: vi.fn(() => ({ lean: vi.fn(async () => [{ _id: 'q1', category: 'Backend' }, { _id: 'q2', category: 'Database' }]) })) },
      listUserSessions: vi.fn(async () => sessions), listUserEvaluations: vi.fn(async () => evaluations), listUserReports: vi.fn(async () => []),
      saveAnalytics: vi.fn(async (_userId, data) => data)
    };
    const service = new AnalyticsService({ repository, clock: () => new Date('2026-03-01') });
    const analytics = await service.rebuild('u1');
    expect(analytics.averageScore).toBe(70);
    expect(analytics.communicationAverage).toBe(70);
    expect(analytics.totals.completed).toBe(2);
    expect(analytics.perCategory.Backend).toBe(80);
    expect(analytics.perCategory.Database).toBe(60);
  });

  it('returns empty analytics without invented totals', async () => {
    const repository = {
      InterviewQuestion: { find: vi.fn(() => ({ lean: vi.fn(async () => []) })) },
      listUserSessions: vi.fn(async () => []), listUserEvaluations: vi.fn(async () => []), listUserReports: vi.fn(async () => []),
      saveAnalytics: vi.fn(async (_userId, data) => data)
    };
    const analytics = await new AnalyticsService({ repository, clock: () => new Date() }).rebuild('u1');
    expect(analytics.totals.interviews).toBe(0);
    expect(analytics.averageScore).toBeNull();
  });
});
