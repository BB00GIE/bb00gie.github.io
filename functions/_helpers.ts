// functions/_helpers.ts
// Shared utilities for Cloudflare Pages Functions

export interface Env {
  DB: D1Database;
  BUCKET?: R2Bucket;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GEMINI_API_KEY?: string;
  ALLOWED_GITHUB_USERNAME?: string;
  SESSION_SECRET?: string;
}

export interface SessionUser {
  id: string;
  login: string;
  name?: string;
  avatar_url?: string;
}

export const SESSION_COOKIE_NAME = 'cf_portfolio_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    }
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

export function parseCookies(request: Request): Record<string, string> {
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return {};
  const cookies: Record<string, string> = {};
  for (const pair of cookieHeader.split(';')) {
    const [name, ...rest] = pair.trim().split('=');
    if (name) {
      cookies[name] = decodeURIComponent(rest.join('='));
    }
  }
  return cookies;
}

export function createSessionCookie(token: string, maxAge = SESSION_MAX_AGE_SECONDS): string {
  // Use SameSite=Lax, HttpOnly, Secure for same-origin Pages
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

export async function getSessionUser(request: Request, env: Env): Promise<{ session: any; user: SessionUser; isAllowed: boolean } | null> {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  try {
    const session = await env.DB.prepare(
      `SELECT * FROM user_sessions WHERE id = ? AND expires_at > datetime('now')`
    ).bind(token).first<any>();

    if (!session) return null;

    let user: SessionUser;
    try {
      user = JSON.parse(session.user_metadata || '{}');
      if (!user.login) {
        user.login = session.github_username;
      }
    } catch (_) {
      user = { id: session.github_id, login: session.github_username };
    }

    const allowedUsername = (env.ALLOWED_GITHUB_USERNAME || 'BB00GIE').toLowerCase();
    const isAllowed = user.login.toLowerCase() === allowedUsername;

    return { session, user, isAllowed };
  } catch (err) {
    console.error('Session verification error:', err);
    return null;
  }
}

export async function requireAllowedAuthor(request: Request, env: Env): Promise<{ user: SessionUser } | Response> {
  const sessionData = await getSessionUser(request, env);
  if (!sessionData) {
    return errorResponse('Authentication required. Please sign in with GitHub.', 401);
  }
  if (!sessionData.isAllowed) {
    return errorResponse(`Forbidden: User '${sessionData.user.login}' is not an authorized author.`, 403);
  }
  return { user: sessionData.user };
}

export function safeJsonParse(val: string | null | undefined, fallback: any = []): any {
  if (!val) return fallback;
  try {
    return JSON.parse(val);
  } catch (_) {
    return fallback;
  }
}
