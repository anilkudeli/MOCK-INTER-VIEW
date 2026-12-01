export async function checkConnectivity(url, timeoutMs = 5000) {
  if (!url) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { method: 'HEAD', signal: controller.signal });
    return response.ok;
  } catch { return false; }
  finally { clearTimeout(timer); }
}
