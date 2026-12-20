import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { percentile } from './load-test.mjs';

const stagingHost = 'bltkvkocevpcefwuppje.supabase.co';
const operations = [
  { name: 'dashboard-summary', path: '/rest/v1/rpc/get_dashboard_summary', method: 'POST', kind: 'object' },
  { name: 'leads-page', path: '/rest/v1/leads?select=id&order=created_at.desc&limit=25', method: 'GET', kind: 'array' },
  { name: 'appointments', path: '/rest/v1/appointments?select=id&order=created_at.desc&limit=25', method: 'GET', kind: 'array' },
];

export function parseOptions(args) {
  const options = { concurrency: 10, duration: 10, timeout: 10 };
  for (let index = 0; index < args.length; index++) {
    const flag = args[index];
    if (!['--concurrency', '--duration', '--timeout'].includes(flag)) throw new Error(`Unknown option: ${flag}`);
    const value = args[++index];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${flag}`);
    const key = flag.slice(2);
    const max = key === 'concurrency' ? 25 : key === 'duration' ? 60 : 30;
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) {
      throw new Error(`${flag} must be an integer from 1 to ${max}`);
    }
    options[key] = Number(value);
  }
  return options;
}

async function readEnv(file) {
  return parseEnv(await readFile(new URL(file, import.meta.url), 'utf8'));
}

export async function readConfig() {
  const [app, e2e] = await Promise.all([readEnv('../.env.local'), readEnv('../.env.e2e')]);
  const url = process.env.VITE_SUPABASE_URL || app.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || app.VITE_SUPABASE_ANON_KEY || app.VITE_SUPABASE_PUBLISHABLE_KEY;
  const email = process.env.E2E_EMAIL || e2e.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD || e2e.E2E_PASSWORD;
  if (!url || new URL(url).origin !== `https://${stagingHost}`) throw new Error('Refusing to run: the configured URL must be the documented staging Supabase project.');
  if (!anonKey || !email || !password) throw new Error('Missing staging Supabase public key or E2E test-account credentials.');
  return { url: `https://${stagingHost}`, anonKey, email, password };
}

async function send(fetchImpl, config, operation, timeout, token) {
  const start = performance.now();
  try {
    const headers = { apikey: config.anonKey, accept: 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    if (operation.method === 'POST') headers['content-type'] = 'application/json';
    const response = await fetchImpl(new URL(operation.path, config.url), {
      method: operation.method,
      headers,
      body: operation.body ? JSON.stringify(operation.body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(timeout * 1000),
    });
    const elapsed = performance.now() - start;
    if (response.status !== 200) return { elapsed, error: `HTTP ${response.status}` };
    const data = await response.json();
    if (operation.kind === 'array' && !Array.isArray(data)) return { elapsed, error: 'invalid array response' };
    if (operation.kind === 'object' && (!data || typeof data !== 'object' || Array.isArray(data))) return { elapsed, error: 'invalid object response' };
    if (operation.kind === 'session' && (!data?.access_token || !data?.user?.id)) return { elapsed, error: 'invalid session response' };
    return { elapsed, data, error: null };
  } catch (error) {
    return { elapsed: performance.now() - start, error: error?.name === 'TimeoutError' ? 'request timed out' : 'request failed or returned invalid JSON' };
  }
}

export async function runStagingLoad(config, options, fetchImpl = fetch) {
  if (config.url !== `https://${stagingHost}`) throw new Error('Refusing to run outside the documented staging Supabase project.');
  const session = await send(fetchImpl, config, {
    path: '/auth/v1/token?grant_type=password',
    method: 'POST',
    body: { email: config.email, password: config.password },
    kind: 'session',
  }, options.timeout);
  if (session.error) throw new Error(`Staging sign-in failed: ${session.error}`);

  for (const operation of operations) {
    const warmup = await send(fetchImpl, config, {
      ...operation, body: operation.method === 'POST' ? {} : undefined,
    }, options.timeout, session.data.access_token);
    if (warmup.error) throw new Error(`Staging warm-up failed (${operation.name}): ${warmup.error}`);
  }

  const samples = [];
  const errors = new Map();
  const counts = new Map(operations.map((operation) => [operation.name, { requests: 0, failures: 0 }]));
  const start = performance.now();
  const deadline = start + options.duration * 1000;

  async function worker(index) {
    for (let sequence = 0; performance.now() < deadline; sequence++) {
      const operation = operations[(index + sequence) % operations.length];
      const result = await send(fetchImpl, config, {
        ...operation, body: operation.method === 'POST' ? {} : undefined,
      }, options.timeout, session.data.access_token);
      samples.push(result.elapsed);
      const count = counts.get(operation.name);
      count.requests++;
      if (result.error) {
        count.failures++;
        const error = `${operation.name}: ${result.error}`;
        errors.set(error, (errors.get(error) || 0) + 1);
      }
    }
  }

  await Promise.all(Array.from({ length: options.concurrency }, (_, index) => worker(index)));
  const elapsed = (performance.now() - start) / 1000;
  return {
    concurrency: options.concurrency,
    duration: Number(elapsed.toFixed(2)),
    requests: samples.length,
    requestsPerSecond: Number((samples.length / elapsed).toFixed(2)),
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    failures: [...errors.values()].reduce((total, count) => total + count, 0),
    errors: Object.fromEntries(errors),
    operations: Object.fromEntries(counts),
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const options = parseOptions(process.argv.slice(2));
    const result = await runStagingLoad(await readConfig(), options);
    console.log(`Staging authenticated baseline: ${stagingHost} (${result.concurrency} concurrent requests, ${result.duration}s)`);
    console.log(`${result.requests} requests, ${result.requestsPerSecond} req/s, p50 ${result.p50.toFixed(1)}ms, p95 ${result.p95.toFixed(1)}ms, ${result.failures} failures`);
    for (const [operation, count] of Object.entries(result.operations)) console.log(`${operation}: ${count.requests} requests, ${count.failures} failures`);
    if (result.failures) {
      console.error(JSON.stringify(result.errors));
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
