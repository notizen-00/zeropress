import type { User } from '@zeropress/shared';
export const session = $state<{ user: User | null; csrf: string }>({
  user: null,
  csrf: '',
});
export const editorUi = $state({ fullscreen: true });
export const notices = $state<{ id: number; message: string; error: boolean }[]>([]);
export function notify(message: string, error = false) {
  const id = Date.now() + Math.random();
  notices.push({ id, message, error });
  setTimeout(() => {
    const i = notices.findIndex((n) => n.id === id);
    if (i >= 0) notices.splice(i, 1);
  }, 5000);
}
export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  if (options.method && !['GET', 'HEAD'].includes(options.method))
    headers.set('x-csrf-token', session.csrf);
  const response = await fetch(`/api/${path}`, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      message = Array.isArray(data.message)
        ? data.message.join(', ')
        : data.error?.message || data.message || message;
    } catch {}
    if (response.status === 401 && !path.startsWith('auth/')) session.user = null;
    throw Object.assign(new Error(message), { status: response.status });
  }
  const result = await response.json();
  return path.startsWith('v1/') ? result.data : result;
}
export const send = <T = any>(path: string, data: unknown, method = 'POST') =>
  api<T>(path, { method, body: JSON.stringify(data) });
export async function download(path: string, name: string) {
  const response = await fetch(`/api/${path}`);
  if (!response.ok) throw new Error('Download failed');
  const url = URL.createObjectURL(await response.blob()),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export const date = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
export function relative(value: string) {
  const seconds = Math.max(0, (Date.now() - Date.parse(value)) / 1000);
  return seconds < 60
    ? 'Just now'
    : seconds < 3600
      ? `${Math.floor(seconds / 60)} min ago`
      : seconds < 86400
        ? `${Math.floor(seconds / 3600)} hours ago`
        : date(value);
}
