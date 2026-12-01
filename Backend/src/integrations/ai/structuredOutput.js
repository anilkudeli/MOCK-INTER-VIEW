import { z } from 'zod';

export function parseModelJson(text, schema, maxAttempts = 2) {
  let current = text;
  let lastError;
  for (let attempt = 0; attempt <= maxAttempts; attempt += 1) {
    try {
      const trimmed = current.trim();
      const start = trimmed.indexOf('{');
      const end = trimmed.lastIndexOf('}');
      const jsonText = start >= 0 && end >= start ? trimmed.slice(start, end + 1) : trimmed;
      return schema.parse(JSON.parse(jsonText));
    } catch (error) { lastError = error; }
  }
  throw lastError;
}

export const questionOutputSchema = z.object({
  questions: z.array(z.object({ text: z.string().trim().min(1).max(2000), category: z.string().trim().min(1).max(100), difficulty: z.enum(['easy', 'medium', 'hard']), type: z.enum(['main', 'follow_up', 'resume', 'project', 'hr']), expectedKeywords: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]) })).min(1).max(20)
});

export const textOutputSchema = z.object({ ok: z.boolean().optional(), text: z.string().trim().max(20000).optional() }).passthrough();

export const evaluationOutputSchema = z.object({
  technicalAccuracy: z.number().min(0).max(100),
  relevance: z.number().min(0).max(100),
  communication: z.number().min(0).max(100),
  problemSolving: z.number().min(0).max(100),
  completeness: z.number().min(0).max(100),
  clarity: z.number().min(0).max(100),
  feedback: z.string().trim().max(5000).default(''),
  strengths: z.array(z.string().trim().max(500)).max(20).default([]),
  weaknesses: z.array(z.string().trim().max(500)).max(20).default([]),
  improvements: z.array(z.string().trim().max(500)).max(20).default([]),
  modelSampleAnswer: z.string().trim().max(10000).default(''),
  recommendedTopics: z.array(z.string().trim().max(500)).max(20).default([])
});
