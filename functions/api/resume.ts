// functions/api/resume.ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse } from '../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { env } = context;
  try {
    const profile = await env.DB.prepare(
      'SELECT id, summary, updated_at FROM resume_profile WHERE id = 1'
    ).first<any>();

    return jsonResponse(profile || { id: 1, summary: '' });
  } catch (err: any) {
    return errorResponse(`Database error: ${err.message}`, 500);
  }
};

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  try {
    const body = await request.json() as any;
    const summary = typeof body.summary === 'string' ? body.summary.trim() : '';

    if (!summary || summary.length > 700) {
      return errorResponse('Summary is required and must be between 1 and 700 characters.', 400);
    }

    await env.DB.prepare(
      `INSERT INTO resume_profile (id, summary, updated_by, updated_at)
       VALUES (1, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         summary = excluded.summary,
         updated_by = excluded.updated_by,
         updated_at = datetime('now')`
    ).bind(summary, auth.user.login).run();

    return jsonResponse({ success: true, summary });
  } catch (err: any) {
    return errorResponse(`Failed to update resume summary: ${err.message}`, 500);
  }
};
