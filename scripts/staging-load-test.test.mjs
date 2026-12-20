import assert from 'node:assert/strict';
import test from 'node:test';
import { parseOptions, runStagingLoad } from './staging-load-test.mjs';

const config = { url: 'https://bltkvkocevpcefwuppje.supabase.co', anonKey: 'public-key', email: 'test@example.invalid', password: 'test-password' };

test('defaults to ten concurrent staging requests and bounds options', () => {
  assert.deepEqual(parseOptions([]), { concurrency: 10, duration: 10, timeout: 10 });
  assert.throws(() => parseOptions(['--concurrency', '26']), /1 to 25/);
  assert.throws(() => parseOptions(['--duration', '0']), /1 to 60/);
  assert.throws(() => parseOptions(['--url', 'https://example.com']), /Unknown option/);
});

test('refuses production and requires staging sign-in', async () => {
  await assert.rejects(runStagingLoad({ ...config, url: 'https://dbxfqxewaavrmjtnewjm.supabase.co' }, parseOptions([])), /documented staging/);
  await assert.rejects(runStagingLoad(config, parseOptions([]), async () => new Response('{}', { status: 401 })), /Staging sign-in failed: HTTP 401/);
});

test('authenticates once and only issues read operations, counting failures', async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ path: url.pathname, method: options.method, headers: options.headers, body: options.body });
    if (url.pathname.startsWith('/auth/')) return Response.json({ access_token: 'session-token', user: { id: 'user-id' } });
    if (url.pathname.endsWith('/appointments')) return new Response('{}', { status: 503 });
    if (url.pathname.endsWith('/get_dashboard_summary')) return Response.json({ total_leads: 0 });
    return Response.json([]);
  };
  await assert.rejects(runStagingLoad(config, { concurrency: 1, duration: 1, timeout: 2 }, fetchImpl), /Staging warm-up failed \(appointments\): HTTP 503/);
  assert.equal(requests.filter((request) => request.path.startsWith('/auth/')).length, 1);
  assert.deepEqual(requests.filter((request) => request.path.startsWith('/rest/')).map((request) => request.method), ['POST', 'GET', 'GET']);

  requests.length = 0;
  let appointmentsWarmup = false;
  let failures = 0;
  const result = await runStagingLoad(config, { concurrency: 3, duration: 1, timeout: 2 }, async (url, options) => {
    if (url.pathname.endsWith('/appointments')) {
      requests.push({ path: url.pathname, method: options.method, headers: options.headers, body: options.body });
      if (appointmentsWarmup && failures++ < 1) {
        return new Response('{}', { status: 503 });
      }
      appointmentsWarmup = true;
      return Response.json([]);
    }
    return fetchImpl(url, options);
  });
  assert.equal(result.failures, 1);
  assert.equal(result.operations.appointments.failures, 1);
  assert.deepEqual(Object.keys(result.operations), ['dashboard-summary', 'leads-page', 'appointments']);
  assert.ok(requests.filter((request) => request.path.startsWith('/rest/')).every((request) => request.headers.authorization === 'Bearer session-token'));
  assert.ok(requests.filter((request) => request.path.startsWith('/rest/')).every((request) => request.method === 'GET' || (request.method === 'POST' && request.body === '{}')));
});
