import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { createHandler } from '../api/generate.js';
import { generate, MAX_REQUEST, parseJob, providers } from '../services/cloud/router.js';
import { starter } from '../apps/workbench/src/engine.js';

const token = 'test-operator-token-with-24-characters';
const job = { name: 'Coffee', task: 'Создай сайт кофейни' };
const env = { TITAN_CLOUD_TOKEN: token, GROQ_API_KEY: 'test-groq', OPENROUTER_API_KEY: 'test-router' };
const result = JSON.stringify({ files: { ...starter, 'private.txt': 'not allowed' }, plan: ['Build'] });
const answer = () => Response.json({ model: 'actual-model', choices: [{ message: { content: result } }], usage: { prompt_tokens: 50, completion_tokens: 60 } });

async function http(t, config) {
  const server = createServer(createHandler(config));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port;
  return (method = 'GET', body, headers = {}) => fetch(url, { method, body, headers });
}

test('cloud reports disabled without credentials and accepts no paid anonymous calls', async t => {
  let called = 0;
  const request = await http(t, { env: {}, fetcher: async () => { called++; } });
  assert.deepEqual(await (await request()).json(), { configured: false, authorized: false, anonymous: false, providers: [] });
  assert.equal((await request('POST', JSON.stringify(job))).status, 503);
  assert.equal(called, 0);
  assert.deepEqual(providers({ VERCEL_OIDC_TOKEN: 'oidc' }), []);
  assert.deepEqual(providers({ POLLINATIONS_API_KEY: 'pk-test' }).map(x => x.id), ['pollinations']);
});

test('public mode only sends uncredentialed requests to its dedicated provider', async t => {
  const request = await http(t, { env: { ...env, TITAN_ANONYMOUS_POLLINATIONS: '1' }, fetcher: async (url, options) => {
    assert.equal(url, 'https://text.pollinations.ai/openai');
    assert.equal(options.headers.Authorization, undefined);
    return answer();
  } });
  const health = await (await request()).json();
  assert.deepEqual(health.providers.map(item => item.id), ['pollinations-legacy']);
  const response = await request('POST', JSON.stringify(job), { 'Content-Type': 'application/json' });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).provider, 'pollinations-legacy');
});

test('production ignores anonymous configuration and requires the TITAN token for legacy inference', async t => {
  let requests = 0;
  const request = await http(t, {
    env: { VERCEL_ENV: 'production', TITAN_CLOUD_TOKEN: token, TITAN_PRIVATE_POLLINATIONS: '1', TITAN_ANONYMOUS_POLLINATIONS: '1' },
    fetcher: async (url, options) => {
      requests++;
      assert.equal(url, 'https://text.pollinations.ai/openai');
      assert.equal(options.headers.Authorization, undefined);
      return answer();
    },
  });
  const health = await (await request()).json();
  assert.equal(health.configured, true);
  assert.equal(health.anonymous, false);
  assert.equal((await request('POST', JSON.stringify(job), { 'Content-Type': 'application/json' })).status, 401);
  assert.equal(requests, 0);
  assert.equal((await request('POST', JSON.stringify(job), { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' })).status, 200);
  assert.equal(requests, 1);
});

test('cloud requires an operator token, rejects cross-origin and validates JSON before dispatch', async t => {
  const request = await http(t, { env, fetcher: async () => assert.fail('unexpected outbound call') });
  assert.equal((await request('POST', JSON.stringify(job))).status, 401);
  assert.equal((await request('GET', undefined, { Origin: 'https://wrong.example' })).status, 403);
  const authorization = { Authorization: 'Bearer ' + token };
  const health = await (await request('GET', undefined, authorization)).json();
  assert.equal(health.authorized, true);
  assert.doesNotMatch(JSON.stringify(health), /test-groq|test-router/);
  assert.equal((await request('POST', '{}', authorization)).status, 415);
  const json = { ...authorization, 'Content-Type': 'application/json' };
  assert.equal((await request('POST', '{oops', json)).status, 400);
  assert.equal((await request('POST', JSON.stringify({ ...job, files: { '../local': 'x' } }), json)).status, 422);
  assert.equal((await request('POST', JSON.stringify({ ...job, extra: 'x'.repeat(MAX_REQUEST) }), json)).status, 413);
  assert.equal(parseJob({ ...job, diagnostics: [42] }), null);
  assert.equal(parseJob({ ...job, files: { 'index.html': 'gsk_' + 'x'.repeat(25) } }), null);
});

test('router falls back on 429 and preserves actual model, provider and usage', async t => {
  const called = [];
  const request = await http(t, { env, fetcher: async (url, options) => {
    called.push(new URL(url).hostname);
    assert.equal(JSON.parse(options.body).stream, false);
    assert.ok(options.signal);
    return called.length === 1 ? new Response('', { status: 429 }) : answer();
  } });
  const response = await request('POST', JSON.stringify(job), { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(called, ['api.groq.com', 'openrouter.ai']);
  assert.deepEqual(Object.keys(body.files), ['index.html', 'styles.css']);
  assert.equal(body.model, 'actual-model');
  assert.equal(body.provider, 'openrouter');
  assert.equal(body.outputTokens, 60);
});

test('router cancels oversized replies and rejects malformed source', async () => {
  const attempted = await generate(job, providers(env), { fetcher: async url => new URL(url).hostname.includes('groq') ?
    new Response('x'.repeat(190000)) : Response.json({ choices: [{ message: { content: '{"files":{}}' } }] }) });
  assert.deepEqual(attempted.attempts.map(item => item.status), ['invalid-response', 'invalid-response']);
});

test('authorized calls are limited per warm instance', async t => {
  const request = await http(t, { env, fetcher: async () => answer(), now: () => 1000 });
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  for (let i = 0; i < 5; i++) {
    assert.equal((await request('POST', JSON.stringify(job), headers)).status, 200);
  }
  assert.equal((await request('POST', JSON.stringify(job), headers)).status, 429);
});
