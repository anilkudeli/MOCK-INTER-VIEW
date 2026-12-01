import 'dotenv/config';

const base = process.env.LOCAL_AI_BASE_URL;
const model = process.env.LOCAL_AI_MODEL;
if (!base || !model) {
  console.error(JSON.stringify({ success: false, message: 'Set LOCAL_AI_BASE_URL and LOCAL_AI_MODEL' }));
  process.exit(1);
}
try {
  const response = await fetch(`${base.replace(/\/$/, '')}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, stream: false, format: 'json', messages: [{ role: 'user', content: 'Return JSON exactly: {"ok":true}' }] }) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  console.log(JSON.stringify({ success: true, provider: 'ollama', model, result: body.message?.content || '' }));
} catch (error) { console.error(JSON.stringify({ success: false, provider: 'ollama', error: error.message })); process.exit(1); }
