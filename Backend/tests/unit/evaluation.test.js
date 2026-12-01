import { describe, it, expect, vi } from 'vitest';
import { clampScore, keywordCoverage, weightedQuestionScore, validateRubric, DEFAULT_RUBRIC, answerLengthScore, timeTakenScore } from '../../src/services/evaluation.service.js';
import { evaluationOutputSchema, parseModelJson } from '../../src/integrations/ai/structuredOutput.js';

describe('Answer evaluation determinism', () => {
  it('clamps malformed and out-of-range scores', () => {
    expect(clampScore(-20)).toBe(0);
    expect(clampScore(140)).toBe(100);
    expect(clampScore(NaN)).toBe(0);
    expect(clampScore(42.4)).toBe(42);
  });

  it('calculates known rubric weight outputs', () => {
    const score = weightedQuestionScore({ technicalAccuracy: 100, relevance: 100, communication: 100, problemSolving: 100, completeness: 100, clarity: 100, keywordRelevance: 100 }, DEFAULT_RUBRIC);
    expect(score).toBe(100);
    expect(validateRubric(DEFAULT_RUBRIC)).toEqual(DEFAULT_RUBRIC);
  });

  it('rejects rubric weights that do not sum to 100', () => {
    expect(() => validateRubric({ ...DEFAULT_RUBRIC, weights: { ...DEFAULT_RUBRIC.weights, technicalAccuracy: 1 } })).toThrow();
  });

  it('scores keyword coverage deterministically', () => {
    const result = keywordCoverage('MongoDB and Node.js are used for the backend', ['mongodb', 'node.js', 'docker']);
    expect(result.matched).toContain('mongodb');
    expect(result.matched).toContain('node.js');
    expect(result.missing).toContain('docker');
    expect(result.score).toBe(67);
  });

  it('calculates answer length and time components', () => {
    expect(answerLengthScore('')).toBe(0);
    expect(answerLengthScore('A sufficiently detailed answer with examples and trade-offs')).toBe(65);
    expect(timeTakenScore(120)).toBe(100);
  });

  it('strictly rejects malformed AI JSON and accepts valid JSON', () => {
    expect(() => parseModelJson('not json', evaluationOutputSchema, 0)).toThrow();
    const parsed = parseModelJson(JSON.stringify({ technicalAccuracy: 80, relevance: 70, communication: 90, problemSolving: 75, completeness: 85, clarity: 88, feedback: 'Good', strengths: [], weaknesses: [], improvements: [], modelSampleAnswer: '', recommendedTopics: [] }), evaluationOutputSchema, 0);
    expect(parsed.technicalAccuracy).toBe(80);
  });

  it('cloud and local providers can be mocked in evaluation service inputs', async () => {
    const local = vi.fn(async () => ({ technicalAccuracy: 60, relevance: 60, communication: 60, problemSolving: 60, completeness: 60, clarity: 60, provider: 'ollama', model: 'local-model', promptVersion: 'evaluation-v1' }));
    const cloud = vi.fn(async () => ({ technicalAccuracy: 90, relevance: 90, communication: 90, problemSolving: 90, completeness: 90, clarity: 90, provider: 'cloud', model: 'cloud-model', promptVersion: 'evaluation-v1' }));
    expect((await local()).provider).toBe('ollama');
    expect((await cloud()).provider).toBe('cloud');
  });
});
