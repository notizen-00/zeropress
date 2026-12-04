import { error } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
export async function load({ params, fetch, setHeaders }) {
  setHeaders({
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
    'referrer-policy': 'no-referrer',
  });
  const response = await fetch(
    `${env.API_URL || `http://127.0.0.1:${env.PORT || 4000}`}/api/v1/previews/${encodeURIComponent(params.token)}`,
  );
  if (!response.ok) error(response.status, 'Preview expired or is unavailable');
  return { ...(await response.json()).data, token: params.token };
}
