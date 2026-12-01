import 'dotenv/config';

const base = process.env.CLOUD_AI_BASE_URL;
const key = process.env.CLOUD_AI_API_KEY;
const model = process.env.CLOUD_AI_MODEL;
if (!base || !key || !model) {
  console.error(JSON.stringify({ success: false, message: 'Set CLOUD_AI_BASE_URL, CLOUD_AI_API_KEY and CLOUD_AI_MODEL' }));
  process.exit(1);
}
try {
  const response = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: 'Return JSON exactly: {"ok":true}' }] }) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  console.log(JSON.stringify({ success: true, provider: 'openai-compatible', model, result: body.choices?.[0]?.message?.content || '' }));
} catch (error) { console.error(JSON.stringify({ success: false, provider: 'openai-compatible', error: error.message })); process.exit(1); }
