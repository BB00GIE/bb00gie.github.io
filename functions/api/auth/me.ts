// functions/api/auth/me.ts
import { Env, getSessionUser, jsonResponse } from '../../_helpers';

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const sessionData = await getSessionUser(request, env);

  if (!sessionData) {
    return jsonResponse({
      authenticated: false,
      user: null,
      isAllowedAuthor: false
    });
  }

  return jsonResponse({
    authenticated: true,
    user: sessionData.user,
    isAllowedAuthor: sessionData.isAllowed
  });
};
