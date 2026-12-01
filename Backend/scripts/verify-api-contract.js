import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApiDocument } from '../src/docs/swagger.js';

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

function joinRoute(base, route) {
  const joined = `${base}/${route}`.replace(/\/+/g, '/').replace(/\/$/, '');
  return joined || '/';
}

export function collectRouteOperations(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/routes')) {
  const operations = new Set();
  for (const [fileName, bases] of Object.entries(routeBases)) {
    const source = fs.readFileSync(path.join(root, fileName), 'utf8');
    for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\(\s*'([^']+)'/g)) {
      for (const base of bases) {
        const route = joinRoute(base, match[2]).replace(/:([A-Za-z0-9_]+)/g, '{$1}');
        operations.add(`${match[1].toLowerCase()} ${route}`);
      }
    }
  }
  return operations;
}

export function verifyApiContract(document = openApiDocument) {
  const routes = collectRouteOperations();
  const documented = new Set();
  const operations = [];
  for (const [route, methods] of Object.entries(document.paths)) {
    for (const method of Object.keys(methods)) {
      if (['get', 'post', 'put', 'patch', 'delete'].includes(method)) {
        documented.add(`${method} ${route}`);
        operations.push({ key: `${method} ${route}`, route, method, operation: methods[method] });
      }
    }
  }
  const operationIds = operations.map(({ operation }) => operation.operationId).filter(Boolean);
  const responseHasSchema = (response) => Object.values(response.content || {}).some((mediaType) => Boolean(mediaType.schema));
  const missingPathParameters = operations.flatMap(({ key, route, operation }) => {
    const declared = new Set((operation.parameters || []).filter((parameter) => parameter.in === 'path').map((parameter) => parameter.name));
    return [...route.matchAll(/\{([^}]+)\}/g)]
      .map((match) => match[1])
      .filter((name) => !declared.has(name))
      .map((name) => `${key} (${name})`);
  });
  const missingSuccessSchemas = operations
    .filter(({ operation }) => !Object.entries(operation.responses || {}).some(([status, response]) => status.startsWith('2') && responseHasSchema(response)))
    .map(({ key }) => key);
  const missingErrorSchemas = operations
    .filter(({ operation }) => Object.entries(operation.responses || {}).some(([status]) => status.startsWith('4') || status.startsWith('5'))
      && !Object.entries(operation.responses || {}).some(([status, response]) => (status.startsWith('4') || status.startsWith('5')) && responseHasSchema(response)))
    .map(({ key }) => key);
  return {
    routeCount: routes.size,
    documentedCount: documented.size,
    undocumented: [...routes].filter((operation) => !documented.has(operation)).sort(),
    staleDocumentation: [...documented].filter((operation) => !routes.has(operation)).sort(),
    missingSummaries: operations.filter(({ operation }) => !operation.summary).map(({ key }) => key),
    missingOperationIds: operations.filter(({ operation }) => !operation.operationId).map(({ key }) => key),
    duplicateOperationIds: [...new Set(operationIds.filter((id, index) => operationIds.indexOf(id) !== index))],
    missingTags: operations.filter(({ operation }) => !operation.tags?.length).map(({ key }) => key),
    missingResponses: operations.filter(({ operation }) => !Object.keys(operation.responses || {}).length).map(({ key }) => key),
    missingPathParameters,
    missingSuccessSchemas,
    missingErrorSchemas
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = verifyApiContract();
  console.log(JSON.stringify(result, null, 2));
  if (Object.entries(result).some(([key, value]) => key !== 'routeCount' && key !== 'documentedCount' && value.length)) process.exitCode = 1;
}
