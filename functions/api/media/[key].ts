// functions/api/media/[key].ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse } from '../../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { env, params } = context;
  const rawKey = params.key as string;
  if (!rawKey) return errorResponse('Missing media key.', 400);

  const key = decodeURIComponent(rawKey);

  if (!env.BUCKET) {
    return errorResponse('R2 Storage bucket is not configured.', 500);
  }

  try {
    const object = await env.BUCKET.get(key);
    if (!object) {
      return new Response('Media not found', { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');

    return new Response(object.body, { headers });
  } catch (err: any) {
    return errorResponse(`Failed to retrieve media: ${err.message}`, 500);
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  const rawKey = params.key as string;
  if (!rawKey) return errorResponse('Missing media key.', 400);

  const key = decodeURIComponent(rawKey);

  if (!env.BUCKET) {
    return errorResponse('R2 Storage bucket is not configured.', 500);
  }

  try {
    await env.BUCKET.delete(key);
    return jsonResponse({ success: true, key });
  } catch (err: any) {
    return errorResponse(`Failed to delete media: ${err.message}`, 500);
  }
};
