// functions/api/media/upload.ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse } from '../../_helpers';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml'
]);

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  if (!env.BUCKET) {
    return errorResponse('R2 Storage bucket (BUCKET) is not configured in environment.', 500);
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file || !(file instanceof File)) {
      return errorResponse('No file provided under "file" form field.', 400);
    }

    if (file.size > MAX_FILE_SIZE) {
      return errorResponse('File exceeds 5 MB size limit.', 400);
    }

    const contentType = file.type || 'application/octet-stream';
    if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
      return errorResponse(`Unsupported image format: ${contentType}. Allowed: JPEG, PNG, GIF, WEBP, SVG.`, 400);
    }

    // Generate safe unique key: <username>/<uuid>-<cleaned_filename>
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${auth.user.login}/${crypto.randomUUID()}-${safeName}`;

    await env.BUCKET.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable'
      }
    });

    const url = new URL(request.url);
    const publicUrl = `${url.origin}/api/media/${encodeURIComponent(key)}`;

    return jsonResponse({
      key,
      url: publicUrl
    }, 201);
  } catch (err: any) {
    return errorResponse(`Upload failed: ${err.message}`, 500);
  }
};
