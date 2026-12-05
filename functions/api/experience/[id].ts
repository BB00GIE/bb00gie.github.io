// functions/api/experience/[id].ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse, safeJsonParse } from '../../_helpers';

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  const id = params.id as string;
  if (!id) return errorResponse('Missing experience ID.', 400);

  try {
    const body = await request.json() as any;
    const company = (body.company || '').trim();
    const role = (body.role || '').trim();
    const location = body.location ? body.location.trim() : null;
    const startDate = body.start_date;
    const endDate = body.end_date || null;
    const description = body.description || null;
    const highlights = JSON.stringify(Array.isArray(body.highlights) ? body.highlights : []);
    const lessonsLearned = JSON.stringify(Array.isArray(body.lessons_learned) ? body.lessons_learned : []);
    const technologies = JSON.stringify(Array.isArray(body.technologies) ? body.technologies : []);
    const sourceRepo = body.source_repo ? body.source_repo.trim() : null;
    const includeInResume = body.include_in_resume === false ? 0 : 1;
    const originalResumeBullets = JSON.stringify(Array.isArray(body.original_resume_bullets) ? body.original_resume_bullets : []);
    const resumeBullets = JSON.stringify(Array.isArray(body.resume_bullets) ? body.resume_bullets : []);
    const sortOrder = Number.isInteger(Number(body.sort_order)) ? Number(body.sort_order) : 0;

    if (!company || company.length > 160) return errorResponse('Company is required (max 160 chars).', 400);
    if (!role || role.length > 160) return errorResponse('Role is required (max 160 chars).', 400);
    if (!startDate) return errorResponse('Start date is required.', 400);
    if (endDate && endDate < startDate) return errorResponse('End date cannot be earlier than start date.', 400);

    const result = await env.DB.prepare(
      `UPDATE work_experience SET
        company = ?, role = ?, location = ?, start_date = ?, end_date = ?,
        description = ?, highlights = ?, lessons_learned = ?, technologies = ?,
        source_repo = ?, include_in_resume = ?, original_resume_bullets = ?,
        resume_bullets = ?, sort_order = ?, updated_at = datetime('now')
      WHERE id = ?`
    ).bind(
      company, role, location, startDate, endDate,
      description, highlights, lessonsLearned, technologies,
      sourceRepo, includeInResume, originalResumeBullets,
      resumeBullets, sortOrder, id
    ).run();

    if (result.meta?.changes === 0) {
      return errorResponse('Work experience entry not found.', 404);
    }

    return jsonResponse({
      id, company, role, location, start_date: startDate, end_date: endDate,
      description,
      highlights: safeJsonParse(highlights, []),
      lessons_learned: safeJsonParse(lessonsLearned, []),
      technologies: safeJsonParse(technologies, []),
      source_repo: sourceRepo,
      include_in_resume: Boolean(includeInResume),
      original_resume_bullets: safeJsonParse(originalResumeBullets, []),
      resume_bullets: safeJsonParse(resumeBullets, []),
      sort_order: sortOrder
    });
  } catch (err: any) {
    return errorResponse(`Failed to update work experience: ${err.message}`, 500);
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  const id = params.id as string;
  if (!id) return errorResponse('Missing experience ID.', 400);

  try {
    const result = await env.DB.prepare('DELETE FROM work_experience WHERE id = ?').bind(id).run();
    if (result.meta?.changes === 0) {
      return errorResponse('Work experience entry not found.', 404);
    }
    return jsonResponse({ success: true, id });
  } catch (err: any) {
    return errorResponse(`Failed to delete work experience: ${err.message}`, 500);
  }
};
