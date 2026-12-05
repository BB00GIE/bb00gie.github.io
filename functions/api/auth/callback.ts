// functions/api/auth/callback.ts
import {
  Env,
  parseCookies,
  createSessionCookie,
  SESSION_MAX_AGE_SECONDS,
  errorResponse
} from '../../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');

  if (!code || !returnedState) {
    return errorResponse('Missing OAuth code or state parameter.', 400);
  }

  const cookies = parseCookies(request);
  const storedState = cookies['oauth_state'];

  let redirectPath = '/';
  try {
    const parsedState = JSON.parse(atob(returnedState));
    if (!storedState || storedState !== parsedState.state) {
      return errorResponse('OAuth state CSRF check failed.', 403);
    }
    if (parsedState.redirect && parsedState.redirect.startsWith('/')) {
      redirectPath = parsedState.redirect;
    }
  } catch (err) {
    return errorResponse('Invalid state parameter encoding.', 400);
  }

  const clientId = env.GITHUB_CLIENT_ID;
  const clientSecret = env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return errorResponse('GitHub OAuth credentials are not properly configured.', 500);
  }

  // 1. Exchange code for access token
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code
    })
  });

  const tokenData = await tokenResponse.json() as any;
  if (!tokenResponse.ok || tokenData.error || !tokenData.access_token) {
    console.error('GitHub token exchange error:', tokenData);
    return errorResponse(`GitHub token exchange failed: ${tokenData.error_description || tokenData.error || 'Unknown error'}`, 400);
  }

  const accessToken = tokenData.access_token;

  // 2. Fetch authenticated GitHub user profile
  const userResponse = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': 'Cloudflare-Portfolio-App',
      Accept: 'application/vnd.github+json'
    }
  });

  if (!userResponse.ok) {
    return errorResponse('Failed to retrieve GitHub user information.', 400);
  }

  const ghUser = await userResponse.json() as any;
  const username = ghUser.login;
  const githubId = String(ghUser.id);
  const userMetadata = JSON.stringify({
    id: githubId,
    login: username,
    name: ghUser.name || username,
    avatar_url: ghUser.avatar_url
  });

  // 3. Create session in D1
  const sessionToken = crypto.randomUUID() + '-' + crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

  await env.DB.prepare(
    `INSERT INTO user_sessions (id, github_username, github_id, user_metadata, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  ).bind(sessionToken, username, githubId, userMetadata, expiresAt).run();

  // Clear oauth_state cookie and set session cookie
  const sessionCookie = createSessionCookie(sessionToken);
  const clearStateCookie = 'oauth_state=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax';

  const redirectUrl = new URL(redirectPath, url.origin);

  const responseHeaders = new Headers();
  responseHeaders.set('Location', redirectUrl.toString());
  responseHeaders.append('Set-Cookie', sessionCookie);
  responseHeaders.append('Set-Cookie', clearStateCookie);

  return new Response(null, {
    status: 302,
    headers: responseHeaders
  });
};
