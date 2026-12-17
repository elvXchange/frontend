import { createResourceStore } from './resources';
import { mutationResources } from './resource-changes';

const configuredUrl = import.meta.env?.VITE_API_BASE_URL?.trim();
export const apiBaseUrl = configuredUrl ? new URL(configuredUrl).origin : '';
export function apiUrl(path: string) {
  return `${apiBaseUrl}/api${path}`;
}

let renewal: Promise<unknown> | undefined;
export function renewSession() {
  renewal ??= api('/auth/refresh', 'POST').finally(() => {
    renewal = undefined;
  });
  return renewal;
}
export const resources = createResourceStore((path, signal) =>
  request(path, 'GET', undefined, true, signal),
);

export async function api<T = unknown>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  if (method === 'GET') return resources.read<T>(path);
  const value = await request<T>(path, method, body);
  const affected = mutationResources(path);
  if (affected.length) resources.invalidate(affected);
  return value;
}

export async function request<T = unknown>(
  path: string,
  method = 'GET',
  body?: unknown,
  retry = true,
  signal?: AbortSignal,
): Promise<T> {
  const form = body instanceof FormData;
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 15000);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    const response = await fetch(apiUrl(path), {
      method,
      credentials: 'include',
      headers: body && !form ? { 'Content-Type': 'application/json' } : {},
      body: body ? (form ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) {
      if (
        retry &&
        response.status === 401 &&
        response.headers.get('X-Auth-Renew') === '1' &&
        path !== '/auth/refresh'
      ) {
        await renewSession();
        if (signal?.aborted)
          throw new DOMException('Request cancelled.', 'AbortError');
        return request<T>(path, method, body, false, signal);
      }
      if (
        response.status === 401 &&
        (path === '/auth/refresh' || response.headers.has('X-Auth-Renew'))
      )
        window.dispatchEvent(new Event('session-ended'));
      throw Object.assign(new Error(data.error || 'Request failed.'), {
        status: response.status,
        retryAfter: Math.max(
          0,
          Number(response.headers.get('Retry-After')) * 1000 ||
            Date.parse(response.headers.get('Retry-After') || '') -
              Date.now() ||
            0,
        ),
        reportBase64:
          typeof data.reportBase64 === 'string' ? data.reportBase64 : undefined,
      });
    }
    return data as T;
  } catch (e) {
    if (signal?.aborted)
      throw new DOMException('Request cancelled.', 'AbortError');
    if (e instanceof DOMException && e.name === 'AbortError')
      throw new Error(
        'Request timed out. Refresh to check the result before retrying.',
      );
    throw e;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}
