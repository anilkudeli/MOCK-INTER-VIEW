export class AIHttpError extends Error {
  constructor(message, status = 0) { super(message); this.name = 'AIHttpError'; this.status = status; }
}

export async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new AIHttpError(`Provider returned HTTP ${response.status}`, response.status);
    return response;
  } catch (error) {
    if (error.name === 'AbortError') throw new AIHttpError('Provider request timed out', 408);
    throw error;
  } finally { clearTimeout(timer); }
}
