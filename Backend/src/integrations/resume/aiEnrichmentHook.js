export async function enrichResumeWithAI(parsed, options = {}) {
  if (!options.aiService) return { ...parsed, aiEnriched: false, accuracyNote: 'AI enrichment unavailable; deterministic extraction only.' };
  try {
    const result = await options.aiService.generateText({ prompt: `Improve extraction labels only; do not invent facts. Resume data: ${JSON.stringify(parsed).slice(0, 12000)}` }, options.userId);
    return { ...parsed, aiEnriched: true, aiMetadata: { provider: result.provider, model: result.model, promptVersion: result.promptVersion }, accuracyNote: 'AI-assisted fields are estimates and may be inaccurate.' };
  } catch {
    return { ...parsed, aiEnriched: false, accuracyNote: 'AI enrichment unavailable; deterministic extraction only.' };
  }
}
