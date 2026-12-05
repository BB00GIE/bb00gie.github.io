// functions/api/projects/[id].ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse } from '../../_helpers';

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  const id = params.id as string;
  if (!id) return errorResponse('Missing project update ID.', 400);

  try {
    const body = await request.json() as any;
    const title = (body.title || '').trim();
    const contentBody = body.body ? body.body.trim() : null;
    const imageUrl = body.image_url ? body.image_url.trim() : null;

    if (!title || title.length > 120) return errorResponse('Title is required (max 120 chars).', 400);
    if (!contentBody && !imageUrl) {
      return errorResponse('Either body or image_url must be provided.', 400);
    }
    if (contentBody && contentBody.length > 10000) {
      return errorResponse('Body exceeds 10,000 characters limit.', 400);
    }

    const result = await env.DB.prepare(
      `UPDATE project_updates SET
         title = ?,
         body = ?,
         image_url = ?
       WHERE id = ?`
    ).bind(title, contentBody, imageUrl, id).run();

    if (result.meta?.changes === 0) {
      return errorResponse('Project update not found.', 404);
    }

    const updated = await env.DB.prepare('SELECT * FROM project_updates WHERE id = ?').bind(id).first();
    return jsonResponse(updated);
  } catch (err: any) {
    return errorResponse(`Failed to update project update: ${err.message}`, 500);
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  const id = params.id as string;
  if (!id) return errorResponse('Missing project update ID.', 400);

  try {
    const existing = await env.DB.prepare('SELECT * FROM project_updates WHERE id = ?').bind(id).first<any>();
    if (!existing) {
      return errorResponse('Project update not found.', 404);
    }

    await env.DB.prepare('DELETE FROM project_updates WHERE id = ?').bind(id).run();

    // If there is an associated R2 image, clean it up from BUCKET if R2 is configured
    if (existing.image_url && env.BUCKET) {
      const match = existing.image_url.match(/\/api\/media\/(.+)$/);
      if (match && match[1]) {
        try {
          await env.BUCKET.delete(decodeURIComponent(match[1]));
        } catch (r2Err) {
          console.warn('Failed to delete image from R2:', r2Err);
        }
      }
    }

    return jsonResponse({ success: true, id });
  } catch (err: any) {
    return errorResponse(`Failed to delete project update: ${err.message}`, 500);
  }
};
