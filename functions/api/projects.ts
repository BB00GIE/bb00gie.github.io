// functions/api/projects.ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse } from '../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const repoParam = url.searchParams.get('repo');

  try {
    let query = 'SELECT * FROM project_updates';
    const params: string[] = [];

    if (repoParam) {
      query += ' WHERE repo_full_name LIKE ? ORDER BY created_at DESC';
      params.push(`${repoParam}%`);
    } else {
      query += ' ORDER BY created_at DESC';
    }

    const stmt = env.DB.prepare(query);
    const results = params.length > 0 ? await stmt.bind(...params).all<any>() : await stmt.all<any>();

    let items = results.results || [];
    if (repoParam) {
      items = items.filter((row: any) =>
        row.repo_full_name === repoParam || row.repo_full_name.startsWith(`${repoParam}_`)
      );
    }

    return jsonResponse(items);
  } catch (err: any) {
    return errorResponse(`Database error: ${err.message}`, 500);
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  try {
    const body = await request.json() as any;
    const id = body.id || crypto.randomUUID();
    const repoFullName = (body.repo_full_name || '').trim();
    const title = (body.title || '').trim();
    const contentBody = body.body ? body.body.trim() : null;
    const imageUrl = body.image_url ? body.image_url.trim() : null;

    if (!repoFullName) return errorResponse('repo_full_name is required.', 400);
    if (!title || title.length > 120) return errorResponse('Title is required (max 120 chars).', 400);
    if (!contentBody && !imageUrl) {
      return errorResponse('Either body or image_url must be provided.', 400);
    }
    if (contentBody && contentBody.length > 10000) {
      return errorResponse('Body exceeds 10,000 characters limit.', 400);
    }

    await env.DB.prepare(
      `INSERT INTO project_updates (id, repo_full_name, title, body, image_url, author_username, created_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`
    ).bind(id, repoFullName, title, contentBody, imageUrl, auth.user.login).run();

    return jsonResponse({
      id,
      repo_full_name: repoFullName,
      title,
      body: contentBody,
      image_url: imageUrl,
      author_username: auth.user.login,
      created_at: new Date().toISOString()
    }, 201);
  } catch (err: any) {
    return errorResponse(`Failed to create project update: ${err.message}`, 500);
  }
};
