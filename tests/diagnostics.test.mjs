import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/diagnostics-worker.ts';

const origin = 'https://example.com';
function post(event, headers = {}) {
  return worker.fetch(
    new Request(origin + '/_diagnostics', {
      method: 'POST',
      headers: { Origin: origin, 'X-Event': event, ...headers },
      body: 'never log this'
    })
  );
}

test('diagnostics log only known event names and bounded numeric timing', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const info = t.mock.method(console, 'info', () => {});
  assert.equal(post('engine-error').status, 204);
  assert.equal(post('ready', { 'X-Ready-Ms': '120' }).status, 204);
  assert.equal(post('ready', { 'X-Ready-Ms': '60001' }).status, 400);
  assert.equal(post('arbitrary text').status, 400);
  assert.equal(post('engine-error', { Origin: 'https://another.example' }).status, 403);
  assert.deepEqual(
    warn.mock.calls.map((call) => call.arguments),
    [[{ event: 'engine-error' }]]
  );
  assert.deepEqual(
    info.mock.calls.map((call) => call.arguments),
    [[{ event: 'ready', readyMs: 120, sampleRate: 0.01 }]]
  );
});

test('asset misses and GETs do not write diagnostic events', () => {
  assert.equal(worker.fetch(new Request(origin + '/missing')).status, 404);
  assert.equal(worker.fetch(new Request(origin + '/_diagnostics')).status, 405);
});
