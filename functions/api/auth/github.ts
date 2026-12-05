// functions/api/auth/github.ts
import { Env, errorResponse } from '../../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const clientId = env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return errorResponse('GITHUB_CLIENT_ID is not configured.', 500);
  }

  const url = new URL(request.url);
  const redirectTarget = url.searchParams.get('redirect_to') || '/';
  
  // Create random state for CSRF protection and encode redirect target
  const stateVal = crypto.randomUUID();
  const stateData = JSON.stringify({ state: stateVal, redirect: redirectTarget });
  const encodedState = btoa(stateData);

  const redirectUri = `${url.origin}/api/auth/callback`;
  const githubAuthUrl = new URL('https://github.com/login/oauth/authorize');
  githubAuthUrl.searchParams.set('client_id', clientId);
  githubAuthUrl.searchParams.set('redirect_uri', redirectUri);
  githubAuthUrl.searchParams.set('scope', 'read:user');
  githubAuthUrl.searchParams.set('state', encodedState);

  // Set transient state cookie to verify upon callback
  const stateCookie = `oauth_state=${stateVal}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`;

  return new Response(null, {
    status: 302,
    headers: {
      Location: githubAuthUrl.toString(),
      'Set-Cookie': stateCookie
    }
  });
};
