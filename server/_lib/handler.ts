import type { ServerEnv } from './env.js';

/**
 * Every API route is a plain function of a Web `Request` and the server
 * environment, returning a Web `Response`. That keeps the logic framework-free:
 * the same handler runs behind the Vercel adapter, the local dev server and the
 * unit tests.
 */
export interface ApiContext {
  request: Request;
  env: ServerEnv;
}

export type ApiHandler = (context: ApiContext) => Promise<Response>;
