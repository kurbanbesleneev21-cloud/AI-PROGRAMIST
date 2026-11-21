import { createHash, timingSafeEqual } from 'node:crypto';
import { anonymousProviders, generate, MAX_REQUEST, parseJob, providers } from '../services/cloud/router.js';

const hash = value => createHash('sha256').update(value).digest();
const auth = (header, token) => typeof header === 'string' && header.length <= 512 &&
  timingSafeEqual(hash(header), hash('Bearer ' + token));

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  return Boolean(host && (origin === 'https://' + host ||
    /^127\.0\.0\.1(?::\d+)?$/.test(host) && origin === 'http://' + host));
}

async function requestBody(req) {
  if (Number(req.headers['content-length']) > MAX_REQUEST) throw new RangeError();
  if (req.body !== undefined) {
    const contents = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
    if (Buffer.byteLength(typeof contents === 'string' ? contents : JSON.stringify(contents)) > MAX_REQUEST) throw new RangeError();
    return typeof contents === 'string' ? JSON.parse(contents) : contents;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > MAX_REQUEST) throw new RangeError();
    chunks.push(buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createHandler({ env = process.env, fetcher = fetch, now = Date.now } = {}) {
  let busy = false;
  let recent = [];
  return async (req, res) => {
    const privateProviders = providers(env);
    const publicProviders = anonymousProviders(env);
    const secret = env.TITAN_CLOUD_TOKEN;
    const protectedConfigured = typeof secret === 'string' && secret.length >= 24 && privateProviders.length > 0;
    const authorized = protectedConfigured && auth(req.headers.authorization, secret);
    const anonymous = publicProviders.length > 0;
    const available = authorized ? [...privateProviders, ...publicProviders] : publicProviders;
    const configured = protectedConfigured || anonymous;
    if (!sameOrigin(req)) return reply(res, 403, { detail: 'Источник запроса не разрешён.' });
    if (req.method === 'GET') {
      return reply(res, 200, {
        configured, authorized, anonymous,
        providers: available.map(({ id, model }) => ({ id, model })),
      });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return reply(res, 405, { detail: 'Метод не поддерживается.' });
    }
    if (!configured) return reply(res, 503, { detail: 'Облачная генерация не настроена. Можно выбрать Web Builder.' });
    if (!authorized && (!anonymous || req.headers.authorization)) return reply(res, 401, { detail: 'Введите действующий токен TITAN или используйте доступный режим без токена.' });
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
      return reply(res, 415, { detail: 'Поддерживается формат application/json.' });
    }
    let job;
    try {
      job = parseJob(await requestBody(req));
    } catch (error) {
      return error instanceof RangeError ? reply(res, 413, { detail: 'Слишком большой запрос.' }) :
        reply(res, 400, { detail: 'Некорректный JSON.' });
    }
    if (!job) return reply(res, 422, { detail: 'Проверьте размер задания, форматы файлов и удалите секреты.' });

    const start = now();
    recent = recent.filter(time => start - time < 60_000);
    if (busy || recent.length >= (authorized ? 5 : 3)) {
      res.setHeader('Retry-After', '15');
      return reply(res, 429, { detail: 'Лимит генераций. Повторите запрос позже.' });
    }
    busy = true;
    recent.push(start);
    try {
      const { result, attempts } = await generate(job, available, { fetcher });
      if (result) return reply(res, 200, result);
      console.warn('TITAN providers unavailable', attempts);
      return reply(res, 503, { detail: 'Подключённые модели не вернули исходники. Повторите позже или выберите Web Builder.', attempts });
    } finally {
      busy = false;
    }
  };
}

export default createHandler();
