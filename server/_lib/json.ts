export function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // Quotes are short-lived and personal to one bill amount; never cache
      // them in a shared browser or proxy cache.
      'cache-control': 'no-store',
      ...init.headers,
    },
  });
}

export function errorResponse(
  status: number,
  code: string,
  message: string,
  retryAfterSeconds?: number,
): Response {
  const headers: Record<string, string> = {};
  if (retryAfterSeconds !== undefined) {
    headers['retry-after'] = String(Math.max(1, Math.round(retryAfterSeconds)));
  }
  return jsonResponse(
    {
      error: {
        code,
        message,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      },
    },
    { status, headers },
  );
}
