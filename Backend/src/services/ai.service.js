import { parseModelJson, questionOutputSchema, textOutputSchema, evaluationOutputSchema } from '../integrations/ai/structuredOutput.js';
import { buildQuestionPrompt, buildFollowUpPrompt, buildTextPrompt, buildEvaluationPrompt } from '../integrations/ai/promptManager.js';
import { BadRequestError, TooManyRequestsError } from '../utils/appError.js';

export class AIService {
  constructor(registry) { this.registry = registry; this.usage = new Map(); }

  checkUsage(userId) {
    const limit = this.registry.env.AI_PER_USER_DAILY_LIMIT;
    const key = `${userId}:${new Date().toISOString().slice(0, 10)}`;
    const count = this.usage.get(key) || 0;
    if (count >= limit) throw new TooManyRequestsError('Daily AI usage limit reached');
    this.usage.set(key, count + 1);
  }

  async generateQuestions(input, userId) {
    this.checkUsage(userId);
    const prompt = buildQuestionPrompt(input);
    let lastError;
    for (let attempt = 0; attempt <= 1; attempt += 1) {
      try {
        const result = await this.registry.execute('generateQuestions', { prompt, promptVersion: 'v1' });
        const output = parseModelJson(result.data, questionOutputSchema, 1);
        return { ...output, provider: result.provider, model: result.model, promptVersion: result.promptVersion };
      } catch (error) { lastError = error; }
    }
    throw new BadRequestError('AI returned invalid structured output', [{ message: lastError?.message || 'Malformed model output' }]);
  }

  async generateFollowUp(input, userId) {
    this.checkUsage(userId);
    const prompt = buildFollowUpPrompt(input);
    const result = await this.registry.execute('generateFollowUp', { prompt, promptVersion: 'v1' });
    const output = parseModelJson(result.data, questionOutputSchema, 1);
    return { ...output, provider: result.provider, model: result.model, promptVersion: result.promptVersion };
  }

  async generateText(input, userId) {
    this.checkUsage(userId);
    const prompt = buildTextPrompt(input);
    const result = await this.registry.execute('generateText', { prompt, promptVersion: 'v1' });
    const output = parseModelJson(result.data, textOutputSchema, 1);
    return { ...output, provider: result.provider, model: result.model, promptVersion: result.promptVersion };
  }

  async evaluateAnswer(input, userId, providerOverride) {
    this.checkUsage(userId);
    const prompt = buildEvaluationPrompt(input);
    const result = await this.registry.execute('evaluateAnswer', { prompt, promptVersion: 'evaluation-v1' }, providerOverride);
    const output = parseModelJson(result.data, evaluationOutputSchema, 1);
    return { ...output, provider: result.provider, model: result.model, promptVersion: result.promptVersion };
  }

  status() { return this.registry.status(); }
}
