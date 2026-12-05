// functions/api/experience.ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse, safeJsonParse } from '../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { env } = context;
  try {
    const results = await env.DB.prepare(
      `SELECT * FROM work_experience ORDER BY sort_order ASC, start_date DESC`
    ).all<any>();

    const items = (results.results || []).map((row) => ({
      ...row,
      include_in_resume: Boolean(row.include_in_resume),
      highlights: safeJsonParse(row.highlights, []),
      lessons_learned: safeJsonParse(row.lessons_learned, []),
      technologies: safeJsonParse(row.technologies, []),
      original_resume_bullets: safeJsonParse(row.original_resume_bullets, []),
      resume_bullets: safeJsonParse(row.resume_bullets, [])
    }));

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

    await env.DB.prepare(
      `INSERT INTO work_experience (
        id, company, role, location, start_date, end_date, description,
        highlights, lessons_learned, technologies, source_repo,
        include_in_resume, original_resume_bullets, resume_bullets, sort_order,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
    ).bind(
      id, company, role, location, startDate, endDate, description,
      highlights, lessonsLearned, technologies, sourceRepo,
      includeInResume, originalResumeBullets, resumeBullets, sortOrder
    ).run();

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
    }, 201);
  } catch (err: any) {
    return errorResponse(`Failed to create work experience: ${err.message}`, 500);
  }
};
