export function endpoint(value) {
  const parsed = new URL(value || '/api', location.origin);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if ((parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && loopback)) || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Укажите HTTPS-адрес API или локальный HTTP-адрес.');
  }
  return parsed.href.replace(/\/$/, '');
}

export async function engineRequest(connection, route, body, signal) {
  const response = await fetch(endpoint(connection.url) + route, {
    method: body ? 'POST' : 'GET',
    headers: { 'Authorization': 'Bearer ' + connection.token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body && JSON.stringify(body),
    signal,
    redirect: 'error',
  });
  if (!response.headers.get('Content-Type')?.includes('application/json')) throw new Error('API TITAN Engine недоступен по этому адресу.');
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Запрос отклонён (' + response.status + ').');
  return data;
}

export async function cloudRequest(token, payload) {
  const response = await fetch('/api/generate', {
    method: payload ? 'POST' : 'GET',
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(payload ? { 'Content-Type': 'application/json' } : {}) },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(payload ? 53_000 : 10_000),
    redirect: 'error',
  });
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('На этом адресе нет облачного API TITAN. Доступен Web Builder.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Модель не ответила (' + response.status + ').');
  return data;
}

