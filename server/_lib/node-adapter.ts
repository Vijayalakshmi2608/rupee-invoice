import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ServerEnv } from './env.js';
import type { ApiHandler } from './handler.js';

/**
 * The one place a Web `Request`/`Response` meets Node's `req`/`res`.
 *
 * Vercel's Node runtime, the local `vite` dev server and any plain Node server
 * all hand over an `IncomingMessage` with `req.url` holding the path and query,
 * so the same adapter serves all three.
 */
export interface NodeRequest extends IncomingMessage {
  /** Vercel parses JSON bodies before the handler runs. */
  body?: unknown;
}

export type NodeHandler = (req: NodeRequest, res: ServerResponse) => Promise<void>;

/** Headers that describe the Node connection rather than the HTTP request. */
const HOP_BY_HOP = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'content-length',
]);

function requestOrigin(req: IncomingMessage): string {
  const proto = (req.headers['x-forwarded-proto'] as string | undefined) ?? 'http';
  const host = req.headers.host ?? 'localhost';
  return `${proto}://${host}`;
}

async function readBody(req: NodeRequest): Promise<Buffer | undefined> {
  const preParsed = req.body;
  if (preParsed !== undefined && preParsed !== null) {
    if (Buffer.isBuffer(preParsed)) return preParsed;
    if (typeof preParsed === 'string') return Buffer.from(preParsed);
    return Buffer.from(JSON.stringify(preParsed));
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk as Uint8Array));
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

function toHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined || HOP_BY_HOP.has(key.toLowerCase())) continue;
    if (Array.isArray(value)) {
      for (const entry of value) headers.append(key, entry);
    } else {
      headers.set(key, value);
    }
  }
  return headers;
}

async function sendResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const body = Buffer.from(await response.arrayBuffer());
  res.end(body);
}

/** Wrap one API handler as a Node request handler. */
export function createNodeHandler(
  handler: ApiHandler,
  resolveEnv: () => ServerEnv = () => ({}),
): NodeHandler {
  return async (req, res) => {
    const url = new URL(req.url ?? '/', requestOrigin(req));
    const method = req.method ?? 'GET';
    const body = await readBody(req);

    // GET and HEAD requests must not carry a body.
    const bodyInit =
      body && method !== 'GET' && method !== 'HEAD'
        ? new Uint8Array(body)
        : undefined;
    const request = new Request(url, {
      method,
      headers: toHeaders(req),
      body: bodyInit,
    });

    await sendResponse(res, await handler({ request, env: resolveEnv() }));
  };
}
