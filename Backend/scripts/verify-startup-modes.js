import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { collectRouteOperations } from './verify-api-contract.js';

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const secret = (value) => `${value}-for-startup-mode-verification-0123456789`;

async function unusedPort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.listen(0, '127.0.0.1', resolve).once('error', reject));
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForHealth(child, port, output) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Backend exited before health check: ${output()}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/health`);
      if (response.ok) return response.json();
    } catch (error) {
      if (child.exitCode !== null) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for health endpoint: ${output()}`);
}

async function stopGracefully(child, output) {
  const exited = new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal })));
  child.send('shutdown');
  let timeout;
  const result = await Promise.race([
    exited,
    new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error(`Graceful shutdown timed out: ${output()}`)), 12000); })
  ]).finally(() => clearTimeout(timeout));
  assert.equal(result.code, 0, `Unexpected shutdown exit: ${JSON.stringify(result)}\n${output()}`);
  assert.match(output(), /Graceful shutdown complete/);
}

async function verifyRouteResponseContracts(port) {
  const publicOperations = new Set([
    'GET /health', 'GET /health/ready', 'GET /system/mode',
    'GET /job-roles', 'GET /job-roles/experience-levels', 'GET /job-roles/{id}',
    'POST /auth/register', 'POST /auth/login', 'POST /auth/refresh-token',
    'POST /auth/forgot-password', 'POST /auth/reset-password',
    'GET /auth/verify-email/{token}', 'POST /auth/resend-verification'
  ]);
  const operations = collectRouteOperations();
  for (const operation of operations) {
    const [methodValue, sourcePath] = operation.split(' ');
    const method = methodValue.toUpperCase();
    const operationLabel = `${method} ${sourcePath}`;
    const route = sourcePath.replace(/\{([^}]+)\}/g, (_, parameter) => ({
      id: '507f1f77bcf86cd799439013',
      qid: '507f1f77bcf86cd799439012',
      otherId: '507f1f77bcf86cd799439011',
      token: 'verification-token',
      key: 'verification-key'
    })[parameter] ?? 'sample');
    const options = { method, headers: { 'content-type': 'application/json', connection: 'close' } };
    if (['POST', 'PUT', 'PATCH'].includes(method)) options.body = '{}';
    const response = await fetch(`http://127.0.0.1:${port}/api/v1${route}`, options);
    const body = await response.json();
    assert.equal(typeof body.success, 'boolean', `${operationLabel}: success envelope field missing`);
    assert.equal(typeof body.message, 'string', `${operationLabel}: message envelope field missing`);
    assert.ok(Object.hasOwn(body, 'data'), `${operationLabel}: data envelope field missing`);
    assert.ok(Object.hasOwn(body, 'error'), `${operationLabel}: error envelope field missing`);
    if (!publicOperations.has(operationLabel)) assert.equal(response.status, 401, `${operationLabel}: authentication must be required`);
    if (response.status >= 400) assert.equal(body.success, false, `${operationLabel}: error must use failure envelope`);
  }
  return operations.size;
}

const localMongo = await MongoMemoryServer.create();
const cloudMongo = await MongoMemoryServer.create();
const results = [];
let responseExamples;

try {
  for (const mode of ['offline', 'online', 'auto']) {
    const port = await unusedPort();
    const childEnv = {
      ...process.env,
      NODE_ENV: 'test',
      APP_MODE: mode,
      PORT: String(port),
      LOCAL_MONGODB_URI: localMongo.getUri(),
      CLOUD_MONGODB_URI: cloudMongo.getUri(),
      JWT_SECRET: secret('cloud-access'),
      JWT_REFRESH_SECRET: secret('cloud-refresh'),
      LOCAL_JWT_SECRET: secret('local-access'),
      LOCAL_JWT_REFRESH_SECRET: secret('local-refresh'),
      CORS_ORIGINS: 'http://localhost:3000',
      LOG_LEVEL: 'info',
      SWAGGER_ENABLED: 'false',
      RATE_LIMIT_MAX_REQUESTS: '1000',
      SYNC_JOB_INTERVAL_MS: '60000'
    };
    const child = spawn(process.execPath, ['server.js'], { cwd: backend, env: childEnv, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    let captured = '';
    child.stdout.on('data', (data) => { captured += data.toString(); });
    child.stderr.on('data', (data) => { captured += data.toString(); });
    const output = () => captured;
    try {
      const health = await waitForHealth(child, port, output);
      assert.equal(health.data.status, 'alive');
      const readinessResponse = await fetch(`http://127.0.0.1:${port}/api/v1/health/ready`);
      const readiness = await readinessResponse.json();
      assert.equal(readiness.data.status, 'ready');
      const modeResponse = await fetch(`http://127.0.0.1:${port}/api/v1/system/mode`);
      assert.equal(modeResponse.status, 200);
      const contractOperations = mode === 'offline' ? await verifyRouteResponseContracts(port) : null;
      if (mode === 'offline') responseExamples = { health, readiness, mode: await modeResponse.json() };
      await stopGracefully(child, output);
      results.push({ mode, health: health.data.status, readiness: readiness.data.status, gracefulShutdown: 'PASS', routeResponseContracts: contractOperations });
    } catch (error) {
      if (child.exitCode === null) child.kill('SIGTERM');
      throw new Error(`${mode} startup verification failed: ${error.message}`, { cause: error });
    }
  }
  console.log(JSON.stringify({ result: 'PASS', modes: results, responseExamples }, null, 2));
} finally {
  await localMongo.stop();
  await cloudMongo.stop();
}
