import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const routeBases = {
  'health.routes.js': ['/health'],
  'systemSettings.routes.js': ['/system/settings'],
  'mode.routes.js': ['/system/mode'],
  'sync.routes.js': ['/sync'],
  'auth.routes.js': ['/auth'],
  'user.routes.js': ['/users'],
  'admin.routes.js': ['/admin'],
  'role.routes.js': ['/job-roles'],
  'resume.routes.js': ['/resumes'],
  'ai.routes.js': ['/ai'],
  'interview.routes.js': ['/interviews'],
  'evaluation.routes.js': ['/interviews', '/evaluation'],
  'voice.routes.js': ['/'],
  'report.routes.js': ['/'],
  'analytics.routes.js': ['/']
};
const openAuthPaths = new Set([
  'POST /auth/register', 'POST /auth/login', 'POST /auth/refresh-token', 'POST /auth/forgot-password',
  'POST /auth/reset-password', 'GET /auth/verify-email/:token', 'POST /auth/resend-verification'
]);

function joinRoute(base, route) {
  const joined = `${base}/${route}`.replace(/\/+/g, '/').replace(/\/$/, '');
  return joined || '/';
}

function policy(file, method, route) {
  if (file === 'health.routes.js' || (file === 'mode.routes.js' && method === 'GET')) return ['Public', 'Health/mode status only; contains no user data.'];
  if (file === 'systemSettings.routes.js') return ['Admin', 'Authentication plus admin role; validated setting key; secret values redacted.'];
  if (file === 'mode.routes.js') return ['Admin', 'Authentication plus admin role; only changes the process runtime override.'];
  if (file === 'admin.routes.js' || (file === 'analytics.routes.js' && route.startsWith('/admin/'))) return ['Admin', 'Authentication plus admin role; controller scopes administrative data.'];
  if (file === 'ai.routes.js' && route === '/ai/test') return ['Admin', 'Authentication plus admin role; rate limited.'];
  if (file === 'auth.routes.js' && openAuthPaths.has(`${method} ${route}`)) return ['Public', 'Credential/token endpoint; rate limited and input validated where applicable.'];
  if (file === 'role.routes.js' && method === 'GET') return ['Public', 'Public role catalog/read operation.'];
  if (file === 'role.routes.js' && route.endsWith('/admin')) return ['Admin', 'Authentication plus admin role.'];
  if (file === 'auth.routes.js') return ['Authenticated user', 'Authentication; identity comes from the token; session operations are scoped to that user.'];
  if (file === 'sync.routes.js') return ['Authenticated user', 'Authentication; sync operations, devices, conflicts and cursors are scoped to token user id.'];
  if (file === 'role.routes.js') return ['Authenticated user', 'Authentication; mutations use caller identity and owner/admin checks.'];
  return ['Authenticated owner', 'Authentication; service/repository must scope access by the token user id.'];
}

export function renderAuthorizationMatrix(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/routes')) {
  const rows = new Map();
  for (const [file, bases] of Object.entries(routeBases)) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\(\s*'([^']+)'/g)) {
      for (const base of bases) {
        const method = match[1].toUpperCase();
        const route = joinRoute(base, match[2]);
        const [access, check] = policy(file, method, route);
        rows.set(`${method} ${route}`, { method, route, access, check });
      }
    }
  }
  const table = [...rows.values()].sort((a, b) => a.route.localeCompare(b.route) || a.method.localeCompare(b.method))
    .map(({ method, route, access, check }) => `| ${method} | \`${route}\` | ${access} | ${check} |`).join('\n');
  return `# Endpoint Authorization Matrix\n\nGenerated from route registrations. Controller/repository ownership checks must remain tested; a mounted authentication middleware alone is not proof of resource ownership. Route inventory count: ${rows.size} operations.\n\n| Method | Endpoint | Required access | Authorization boundary |\n|---|---|---|---|\n${table}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/ENDPOINT_AUTHORIZATION.md');
  fs.writeFileSync(output, renderAuthorizationMatrix());
  console.log(`Wrote ${output}`);
}
