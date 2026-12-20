import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const routes = ['/', '/about', '/privacy'];
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const productionHosts = new Set(['planetlion.com', 'www.planetlion.com']);

export function parseOptions(args) {
  const options = { url: 'http://127.0.0.1:4173', concurrency: 10, duration: 10, timeout: 5, allowRemote: false, allowProduction: false };
  for (let index = 0; index < args.length; index++) {
    const flag = args[index];
    if (flag === '--allow-remote' || flag === '--allow-production') {
      options[flag === '--allow-remote' ? 'allowRemote' : 'allowProduction'] = true;
      continue;
    }
    if (!['--url', '--concurrency', '--duration', '--timeout'].includes(flag)) {
      throw new Error(`Unknown option: ${flag}`);
    }
    const value = args[++index];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${flag}`);
    if (flag === '--url') {
      options.url = value;
    } else {
      const key = flag.slice(2);
      const max = key === 'concurrency' ? 50 : key === 'duration' ? 60 : 30;
      if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) {
        throw new Error(`${flag} must be an integer from 1 to ${max}`);
      }
      options[key] = Number(value);
    }
  }

  const url = new URL(options.url);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('--url must be an HTTP(S) origin without credentials, a path, query, or fragment');
  }
  if (options.allowProduction && url.origin !== 'https://planetlion.com') {
    throw new Error('--allow-production requires the canonical URL https://planetlion.com.');
  }
  if (productionHosts.has(url.hostname)) {
    if (!options.allowProduction || url.origin !== 'https://planetlion.com') {
      throw new Error('Production requires --url https://planetlion.com and explicit --allow-production.');
    }
    if (options.concurrency > 20 || options.duration > 10) {
      throw new Error('Public production checks are limited to 20 concurrent requests and 10 seconds.');
    }
  }
  if (!localHosts.has(url.hostname) && !options.allowRemote) {
    if (!options.allowProduction) throw new Error('Remote targets require --allow-remote; use an approved non-production URL.');
  }
  return { ...options, url: url.origin };
}

export function percentile(values, fraction) {
  if (!values.length) return null;
  if (fraction <= 0 || fraction > 1) throw new Error('Percentile must be greater than 0 and at most 1.');
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.ceil(ordered.length * fraction) - 1];
}

async function request(origin, route, timeout) {
  const started = performance.now();
  try {
    const response = await fetch(new URL(route, origin), {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout * 1000),
      headers: { accept: 'text/html' },
    });
    const body = await response.text();
    const valid = response.status === 200 && /text\/html/i.test(response.headers.get('content-type') || '') && /<html[\s>]/i.test(body);
    return { route, elapsed: performance.now() - started, error: valid ? null : `HTTP ${response.status} or non-HTML response` };
  } catch (error) {
    return { route, elapsed: performance.now() - started, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function runLoad(options) {
  const warmup = await request(options.url, '/', options.timeout);
  if (warmup.error) throw new Error(`Warm-up failed: ${warmup.error}`);

  const start = performance.now();
  const deadline = start + options.duration * 1000;
  const samples = [];
  const errors = new Map();
  const statuses = new Map();

  async function worker(index) {
    for (let sequence = 0; performance.now() < deadline; sequence++) {
      const route = routes[(index + sequence) % routes.length];
      const result = await request(options.url, route, options.timeout);
      samples.push(result.elapsed);
      if (!statuses.has(route)) statuses.set(route, { requests: 0, failures: 0 });
      const status = statuses.get(route);
      status.requests++;
      if (result.error) {
        status.failures++;
        errors.set(result.error, (errors.get(result.error) || 0) + 1);
      }
    }
  }

  await Promise.all(Array.from({ length: options.concurrency }, (_, index) => worker(index)));
  const elapsed = (performance.now() - start) / 1000;
  return {
    url: options.url,
    concurrency: options.concurrency,
    duration: Number(elapsed.toFixed(2)),
    requests: samples.length,
    requestsPerSecond: Number((samples.length / elapsed).toFixed(2)),
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    failures: [...errors.values()].reduce((total, count) => total + count, 0),
    errors: Object.fromEntries(errors),
    routes: Object.fromEntries(statuses),
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const options = parseOptions(process.argv.slice(2));
    const result = await runLoad(options);
    console.log(`Frontend baseline: ${result.url} (${result.concurrency} concurrent GETs, ${result.duration}s)`);
    console.log(`${result.requests} requests, ${result.requestsPerSecond} req/s, p50 ${result.p50.toFixed(1)}ms, p95 ${result.p95.toFixed(1)}ms, ${result.failures} failures`);
    for (const [route, status] of Object.entries(result.routes)) {
      console.log(`${route}: ${status.requests} requests, ${status.failures} failures`);
    }
    if (result.failures) {
      console.error(JSON.stringify(result.errors));
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
