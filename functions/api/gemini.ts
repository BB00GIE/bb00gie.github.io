// functions/api/gemini.ts
import { Env, requireAllowedAuthor, jsonResponse, errorResponse } from '../_helpers';

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const auth = await requireAllowedAuthor(request, env);
  if (auth instanceof Response) return auth;

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    return errorResponse('GEMINI_API_KEY secret is not configured in Cloudflare environment.', 500);
  }

  try {
    const {
      model = 'gemini-3.8-flash',
      system,
      prompt,
      outputTokens = 2048
    } = await request.json() as any;

    if (!prompt || typeof prompt !== 'string') {
      return errorResponse('Prompt text is required.', 400);
    }

    if (prompt.length > 50000) {
      return errorResponse('Prompt exceeds character limit.', 400);
    }

    const maxTokens = Math.min(Math.max(Number(outputTokens) || 2048, 128), 8192);

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiPayload: Record<string, unknown> = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: maxTokens,
        responseMimeType: 'application/json'
      }
    };

    if (system && typeof system === 'string') {
      geminiPayload.systemInstruction = { parts: [{ text: system }] };
    }

    const geminiRes = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiPayload)
    });

    const geminiData = await geminiRes.json() as any;

    if (!geminiRes.ok) {
      console.error('Gemini API error:', geminiRes.status, geminiData);
      const errMsg = (geminiData && geminiData.error && geminiData.error.message) || JSON.stringify(geminiData);
      return jsonResponse({ error: `Gemini API error (${geminiRes.status}): ${errMsg}` }, geminiRes.status);
    }

    return jsonResponse(geminiData);
  } catch (err: any) {
    console.error('Gemini proxy error:', err);
    return errorResponse(err.message || 'Internal proxy error', 500);
  }
};
