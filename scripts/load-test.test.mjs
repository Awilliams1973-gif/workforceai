import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { parseOptions, percentile, runLoad } from './load-test.mjs';

test('defaults to local and rejects production or unapproved remote targets', () => {
  assert.equal(parseOptions([]).concurrency, 10);
  assert.throws(() => parseOptions(['--url', 'https://planetlion.com', '--allow-remote']), /explicit --allow-production/);
  assert.throws(() => parseOptions(['--url', 'https://www.planetlion.com']), /explicit --allow-production/);
  assert.throws(() => parseOptions(['--url', 'https://example.com']), /--allow-remote/);
  assert.equal(parseOptions(['--url', 'https://example.com', '--allow-remote']).url, 'https://example.com');
});

test('allows only bounded explicit public production checks', () => {
  assert.equal(parseOptions(['--url', 'https://planetlion.com', '--allow-production', '--concurrency', '20']).allowProduction, true);
  assert.throws(() => parseOptions(['--url', 'https://planetlion.com', '--allow-production', '--concurrency', '21']), /limited to 20/);
  assert.throws(() => parseOptions(['--url', 'https://planetlion.com', '--allow-production', '--duration', '11']), /10 seconds/);
  assert.throws(() => parseOptions(['--url', 'https://www.planetlion.com', '--allow-production']), /canonical URL/);
  assert.throws(() => parseOptions(['--allow-production']), /canonical URL/);
});

test('bounds options and rejects non-origin URLs', () => {
  assert.throws(() => parseOptions(['--concurrency', '51']), /1 to 50/);
  assert.throws(() => parseOptions(['--duration', '0']), /1 to 60/);
  assert.throws(() => parseOptions(['--timeout']), /Missing value/);
  assert.throws(() => parseOptions(['--url', 'http://localhost/path']), /origin/);
  assert.throws(() => parseOptions(['--url', 'http://user:pass@localhost']), /origin/);
});

test('reports nearest-rank percentiles without mutating samples', () => {
  const samples = [3, 1, 2];
  assert.equal(percentile(samples, 0.5), 2);
  assert.equal(percentile(samples, 0.95), 3);
  assert.deepEqual(samples, [3, 1, 2]);
  assert.equal(percentile([], 0.95), null);
});

test('runs public routes concurrently and counts HTTP failures', async (t) => {
  let active = 0;
  let maxActive = 0;
  const server = createServer((request, response) => {
    active++;
    maxActive = Math.max(maxActive, active);
    setTimeout(() => {
      active--;
      response.writeHead(request.url === '/privacy' ? 503 : 200, { 'content-type': 'text/html' });
      response.end('<!doctype html><html></html>');
    }, 20);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const options = { url: `http://127.0.0.1:${server.address().port}`, concurrency: 3, duration: 1, timeout: 2 };
  const result = await runLoad(options);
  assert.equal(maxActive, 3);
  assert.deepEqual(Object.keys(result.routes).sort(), ['/', '/about', '/privacy']);
  assert.ok(result.routes['/privacy'].failures > 0);
  assert.equal(result.failures, result.routes['/privacy'].failures);
  assert.equal(result.errors['HTTP 503 or non-HTML response'], result.failures);
  assert.ok(result.p95 >= result.p50);
});
