// functions/api/auth/logout.ts
import { Env, parseCookies, SESSION_COOKIE_NAME, clearSessionCookie, jsonResponse } from '../../_helpers';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];

  if (token) {
    try {
      await env.DB.prepare('DELETE FROM user_sessions WHERE id = ?').bind(token).run();
    } catch (err) {
      console.error('Error removing session on logout:', err);
    }
  }

  return jsonResponse({ success: true }, 200, {
    'Set-Cookie': clearSessionCookie()
  });
};
