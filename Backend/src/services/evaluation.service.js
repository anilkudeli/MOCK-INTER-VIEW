import { z } from 'zod';
import { setImmediate } from 'node:timers';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/appError.js';

const DISCLAIMER = 'AI-generated scores and feedback are estimates, not objectively verified interview results. Deterministic keyword, length and time components are objectively computed by MockMate.';

export const DEFAULT_RUBRIC = {
  version: 'evaluation-rubric-v1',
  scale: 100,
  weights: {
    technicalAccuracy: 25,
    relevance: 20,
    communication: 15,
    problemSolving: 15,
    completeness: 10,
    clarity: 10,
    keywordRelevance: 5
  }
};

const rubricSchema = z.object({
  version: z.string().trim().min(1).max(100),
  scale: z.literal(100),
  weights: z.object({
    technicalAccuracy: z.number().min(0).max(100),
    relevance: z.number().min(0).max(100),
    communication: z.number().min(0).max(100),
    problemSolving: z.number().min(0).max(100),
    completeness: z.number().min(0).max(100),
    clarity: z.number().min(0).max(100),
    keywordRelevance: z.number().min(0).max(100)
  }).refine((weights) => Math.abs(Object.values(weights).reduce((sum, value) => sum + value, 0) - 100) < 0.001, 'Rubric weights must sum to 100')
});

export function validateRubric(value) {
  const parsed = rubricSchema.safeParse(value);
  if (!parsed.success) throw new BadRequestError('Invalid evaluation rubric', parsed.error.issues);
  return parsed.data;
}

export function clampScore(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(100, Math.max(0, Math.round(number)));
}

export function keywordCoverage(answerText, expectedKeywords = []) {
  const normalizedAnswer = ` ${String(answerText || '').toLowerCase()} `;
  const keywords = [...new Set(expectedKeywords.map((keyword) => String(keyword).trim().toLowerCase()).filter((keyword) => keyword.length >= 2))];
  const matched = keywords.filter((keyword) => normalizedAnswer.includes(` ${keyword} `) || normalizedAnswer.includes(keyword));
  const missing = keywords.filter((keyword) => !matched.includes(keyword));
  const score = keywords.length ? (matched.length / keywords.length) * 100 : 0;
  return { score: clampScore(score), matched, missing, keywords };
}

export function answerLengthScore(answerText) {
  const length = String(answerText || '').trim().length;
  if (!length) return 0;
  if (length < 20) return 25;
  if (length < 50) return 45;
  if (length < 100) return 65;
  if (length <= 300) return 100;
  if (length <= 800) return 85;
  return 70;
}

export function timeTakenScore(seconds) {
  const time = Number(seconds);
  if (!Number.isFinite(time) || time <= 0) return 70;
  if (time < 15) return 60;
  if (time <= 300) return 100;
  if (time <= 600) return 75;
  return 55;
}

export function deriveExpectedKeywords(question) {
  if (Array.isArray(question?.expectedKeywords) && question.expectedKeywords.length) return question.expectedKeywords;
  const stop = new Set(['what','when','where','which','who','why','how','the','a','an','and','or','for','with','from','your','you','explain','describe','about','does','can']);
  return String(question?.text || '').toLowerCase().replace(/[^a-z0-9+#.-]+/g, ' ').split(/\s+/).filter((word) => word.length > 3 && !stop.has(word)).slice(0, 8);
}

export function weightedQuestionScore(criteria, rubric) {
  const totalWeight = Object.values(rubric.weights).reduce((sum, value) => sum + value, 0);
  const weighted = Object.entries(rubric.weights).reduce((sum, [key, weight]) => sum + clampScore(criteria[key]) * weight, 0);
  return clampScore(weighted / totalWeight);
}

export class EvaluationService {
  constructor({ repository, aiService, systemSettingsRepository, reportService, env, clock = () => new Date() }) {
    this.repository = repository;
    this.aiService = aiService;
    this.systemSettingsRepository = systemSettingsRepository;
    this.reportService = reportService;
    this.env = env;
    this.clock = clock;
  }

  async getRubric() {
    const setting = await this.systemSettingsRepository?.findByKey('evaluation.rubric');
    return setting ? validateRubric(setting.value) : DEFAULT_RUBRIC;
  }

  async getSession(id, userId) {
    const session = await this.repository.findSession(id, userId);
    if (!session) throw new NotFoundError('Interview session not found');
    return session;
  }

  async evaluateOne(sessionId, questionId, userId, options = {}) {
    const session = await this.getSession(sessionId, userId);
    if (session.status !== 'completed') throw new ConflictError('Only completed interviews can be evaluated');
    const question = await this.repository.findQuestion(sessionId, questionId);
    if (!question) throw new NotFoundError('Interview question not found');
    const answer = await this.repository.findAnswerForQuestion(sessionId, questionId, userId);
    if (!answer) throw new NotFoundError('No answer found for this question');

    const rubric = await this.getRubric();
    if (!options.force) {
      const current = await this.repository.findCurrentEvaluation(sessionId, questionId);
      if (current && current.answerId.toString() === answer._id.toString() && current.evaluationMetadata.rubricVersion === rubric.version) return { evaluation: current, duplicate: true };
    }

    return this.evaluateAnswerRecord({ session, question, answer, rubric, force: options.force, providerOverride: options.providerOverride, reEvaluationReason: options.reason || 'initial' });
  }

  async evaluateAnswerRecord({ session, question, answer, rubric, force = false, providerOverride, reEvaluationReason = 'initial' }) {
    const text = String(answer.answerText || answer.transcript || '').trim();
    const expectedKeywords = deriveExpectedKeywords(question);
    const keyword = keywordCoverage(text, expectedKeywords);
    const lengthScore = answerLengthScore(text);
    const timeScore = timeTakenScore(answer.timeTakenSeconds);

    let ai = null;
    if (text && text.length >= 20) {
      try {
        ai = await this.aiService.evaluateAnswer({
          question: question.text,
          expectedKeywords,
          answer: text,
          keywordCoverage: keyword.score,
          answerLengthScore: lengthScore,
          timeTakenScore: timeScore
        }, session.userId, providerOverride);
      } catch {
        ai = null;
      }
    }

    let criteria;
    let sources;
    if (ai) {
      criteria = {
        technicalAccuracy: clampScore(ai.technicalAccuracy),
        relevance: clampScore(ai.relevance),
        communication: clampScore(ai.communication),
        problemSolving: clampScore(ai.problemSolving),
        completeness: clampScore((Number(ai.completeness) + lengthScore) / 2),
        clarity: clampScore(ai.clarity),
        keywordRelevance: keyword.score
      };
      sources = {
        technicalAccuracy: 'ai_estimate', relevance: 'ai_estimate', communication: 'ai_estimate', problemSolving: 'ai_estimate',
        completeness: 'hybrid', clarity: 'ai_estimate', keywordRelevance: 'rule_based'
      };
    } else {
      const base = text ? Math.max(20, Math.min(70, lengthScore)) : 0;
      criteria = {
        technicalAccuracy: base,
        relevance: keyword.score,
        communication: lengthScore,
        problemSolving: base,
        completeness: lengthScore,
        clarity: lengthScore,
        keywordRelevance: keyword.score
      };
      sources = {
        technicalAccuracy: 'rule_based', relevance: 'rule_based', communication: 'rule_based', problemSolving: 'rule_based',
        completeness: 'rule_based', clarity: 'rule_based', keywordRelevance: 'rule_based'
      };
    }

    const questionScore = weightedQuestionScore(criteria, rubric);
    const maxVersion = force ? await this.repository.nextEvaluationVersion(session._id) : await this.repository.nextEvaluationVersion(session._id);
    await this.repository.markPreviousEvaluationsCurrent(session._id, question._id);

    const scoreType = ai ? 'ai_estimate' : 'rule_based';
    const data = {
      sessionId: session._id,
      questionId: question._id,
      answerId: answer._id,
      userId: session.userId,
      criteriaScores: criteria,
      criterionSources: sources,
      deterministicComponents: { keywordCoverage: keyword.score, answerLengthScore: lengthScore, timeTakenScore: timeScore, matchedKeywords: keyword.matched, missingKeywords: keyword.missing },
      questionScore,
      feedback: ai?.feedback || (!text ? 'No answer was submitted.' : 'Rule-based fallback evaluation: provide a more detailed answer with the expected concepts.'),
      strengths: ai?.strengths?.length ? ai.strengths : (keyword.score >= 70 ? ['Uses several expected concepts'] : []),
      weaknesses: ai?.weaknesses?.length ? ai.weaknesses : (!text ? ['No answer content'] : (keyword.missing.length ? ['Missing expected concepts'] : ['Could include more detail'])),
      improvements: ai?.improvements?.length ? ai.improvements : (!text ? ['Submit an answer before the final evaluation'] : ['Add examples', 'Explain implementation trade-offs']),
      modelSampleAnswer: ai?.modelSampleAnswer || '',
      recommendedTopics: ai?.recommendedTopics?.length ? ai.recommendedTopics : keyword.missing,
      evaluationMetadata: { provider: ai?.provider || 'rule_based', model: ai?.model || '', promptVersion: ai?.promptVersion || 'evaluation-v1', rubricVersion: rubric.version, evaluatedAt: this.clock() },
      scoreType,
      confidenceNote: ai ? 'AI-estimated score: confidence varies with provider quality and answer ambiguity.' : 'Rule-based estimate: AI provider unavailable or answer too short to evaluate; deterministic confidence is limited.',
      disclaimer: DISCLAIMER,
      evaluationVersion: maxVersion,
      isCurrent: true,
      reEvaluationReason
    };
    const evaluation = await this.repository.createEvaluation(data);
    const currentEvaluations = await this.repository.listCurrentEvaluations(session._id);
    await this.repository.updateSessionEvaluationSummary(session._id, this.buildPartialSessionSummary(currentEvaluations, rubric, scoreType));
    return { evaluation, duplicate: false };
  }

  buildPartialSessionSummary(evaluations, rubric, scoreType) {
    const overall = evaluations.length ? clampScore(evaluations.reduce((sum, item) => sum + item.questionScore, 0) / evaluations.length) : 0;
    const strengths = [...new Set(evaluations.flatMap((item) => item.strengths).filter(Boolean))].slice(0, 10);
    const weaknesses = [...new Set(evaluations.flatMap((item) => item.weaknesses).filter(Boolean))].slice(0, 10);
    const topics = [...new Set(evaluations.flatMap((item) => item.recommendedTopics).filter(Boolean))].slice(0, 10);
    return { overallScore: overall, scoreType: scoreType || 'rule_based', strengths, weaknesses, recommendedTopics: topics, disclaimer: DISCLAIMER, evaluatedAt: this.clock() };
  }

  async startBatch(sessionId, userId, options = {}) {
    const session = await this.getSession(sessionId, userId);
    if (session.status !== 'completed') throw new ConflictError('Only completed interviews can be evaluated');
    if (!options.force && session.evaluationStatus?.status === 'running') return { jobId: session.evaluationStatus.jobId, status: 'running', duplicate: true };
    if (!options.force && session.evaluationStatus?.status === 'completed') {
      const current = await this.repository.listCurrentEvaluations(sessionId);
      if (current.length) return { jobId: session.evaluationStatus.jobId, status: 'completed', duplicate: true, evaluation: await this.getOverall(sessionId, userId) };
    }

    const jobId = `eval-${sessionId}-${Date.now()}`;
    await this.repository.setEvaluationStatus(sessionId, userId, { status: 'running', jobId, provider: options.providerOverride || null, startedAt: this.clock(), completedAt: null, error: null, evaluationVersion: (session.evaluationStatus?.evaluationVersion || 0) + 1 });
    setImmediate(() => this.runBatch(sessionId, userId, jobId, options).catch(async (error) => {
      await this.repository.setEvaluationStatus(sessionId, userId, { status: 'failed', jobId, completedAt: this.clock(), error: error?.message || 'Evaluation failed' });
    }));
    return { jobId, status: 'running', duplicate: false };
  }

  async runBatch(sessionId, userId, jobId, options) {
    const session = await this.getSession(sessionId, userId);
    const rubric = await this.getRubric();
    const answers = await this.repository.listAnswers(sessionId, userId);
    const evaluations = [];
    for (const answer of answers) {
      const question = await this.repository.findQuestion(sessionId, answer.questionId);
      if (!question) continue;
      if (!options.force) {
        const current = await this.repository.findCurrentEvaluation(sessionId, question._id);
        if (current && current.answerId.toString() === answer._id.toString() && current.evaluationMetadata.rubricVersion === rubric.version) { evaluations.push(current); continue; }
      }
      const result = await this.evaluateAnswerRecord({ session, question, answer, rubric, force: Boolean(options.force), providerOverride: options.providerOverride, reEvaluationReason: options.force ? 'manual' : 'batch' });
      evaluations.push(result.evaluation);
    }
    const aiUsed = evaluations.some((item) => item.scoreType === 'ai_estimate');
    const summary = this.buildPartialSessionSummary(evaluations, rubric, aiUsed ? 'ai_estimate' : 'rule_based');
    await this.repository.updateSessionOverall(sessionId, userId, summary, rubric.version);
    await this.repository.setEvaluationStatus(sessionId, userId, { status: 'completed', jobId, provider: evaluations.find((item) => item.evaluationMetadata.provider !== 'rule_based')?.evaluationMetadata.provider || 'rule_based', model: evaluations.find((item) => item.evaluationMetadata.model)?.evaluationMetadata.model || '', rubricVersion: rubric.version, completedAt: this.clock(), error: null });
    if (this.reportService) {
      try { await this.reportService.generate(sessionId, userId); } catch (error) { this.logger?.warn?.({ err: error, sessionId }, 'Automatic interview report generation failed'); }
    }
  }

  async getStatus(sessionId, userId) {
    await this.getSession(sessionId, userId);
    const session = await this.repository.findSession(sessionId, userId);
    return { status: session.evaluationStatus?.status || 'not_started', jobId: session.evaluationStatus?.jobId || null, evaluationVersion: session.evaluationStatus?.evaluationVersion || null, provider: session.evaluationStatus?.provider || null, model: session.evaluationStatus?.model || null, rubricVersion: session.evaluationStatus?.rubricVersion || null, startedAt: session.evaluationStatus?.startedAt || null, completedAt: session.evaluationStatus?.completedAt || null, error: session.evaluationStatus?.error || null };
  }

  async getOverall(sessionId, userId) {
    const session = await this.getSession(sessionId, userId);
    const evaluations = await this.repository.listCurrentEvaluations(sessionId);
    return { session: { id: String(session._id), status: session.status, overallScore: session.overallScore, scoreType: session.scoreType, evaluationStatus: session.evaluationStatus, evaluationSummary: session.evaluationSummary }, overall: session.evaluationSummary?.overallScore ?? null, scoreType: session.evaluationSummary?.scoreType ?? 'none', disclaimer: session.evaluationSummary?.disclaimer ?? null, strengths: session.evaluationSummary?.strengths || [], weaknesses: session.evaluationSummary?.weaknesses || [], recommendedTopics: session.evaluationSummary?.recommendedTopics || [], evaluations };
  }

  async getQuestionEvaluation(sessionId, questionId, userId) {
    await this.getSession(sessionId, userId);
    const evaluation = await this.repository.findCurrentEvaluation(sessionId, questionId);
    if (!evaluation) throw new NotFoundError('Evaluation not found for this question');
    return evaluation;
  }
}
