import { env as processEnv } from 'node:process';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { ApiHandler } from './server/_lib/handler';
import { createNodeHandler } from './server/_lib/node-adapter.ts';

/** API routes served in-process by `npm run dev`, exactly as Vercel serves them. */
const API_ROUTES: Record<string, string> = {
  quote: '/server/api/quote.ts',
  bills: '/server/api/bills.ts',
  bill: '/server/api/bill.ts',
  payments: '/server/api/payments.ts',
  'token-check': '/server/api/token-check.ts',
  'price-history': '/server/api/price-history.ts',
};

/**
 * Dev API: the Vite server runs the same handlers Vercel runs, reading the
 * ignored `.env.local`, so a local run exercises the real endpoints. In
 * production `api/` is built by Vercel and none of this is shipped.
 */
function localApi(env: Record<string, string>): Plugin {
  const serverEnv = () => ({
    COINGECKO_API_KEY: env.COINGECKO_API_KEY,
    BILL_SIGNING_SECRET: env.BILL_SIGNING_SECRET,
    SOLANA_RPC_URL: env.SOLANA_RPC_URL,
  });

  return {
    name: 'rupee-invoice-local-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '/';
        if (!url.startsWith('/api/')) {
          next();
          return;
        }

        const route = (url.slice(5).split('?')[0] ?? '').replace(/\/+$/, '');
        const modulePath = API_ROUTES[route] ?? '/server/api/_not-found.ts';

        void (async () => {
          const loaded = (await server.ssrLoadModule(modulePath)) as {
            onRequestGet?: ApiHandler;
            onRequestPost?: ApiHandler;
            onRequest?: ApiHandler;
          };
          const handler = loaded.onRequestGet ?? loaded.onRequestPost ?? loaded.onRequest;
          if (!handler) throw new Error(`No handler exported by ${modulePath}`);
          await createNodeHandler(handler, serverEnv)(req, res);
        })().catch((error: unknown) => {
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: {
                code: 'upstream_error',
                message: error instanceof Error ? error.message : 'The dev API failed.',
              },
            }),
          );
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Cloud preview: the dev server must bind 0.0.0.0 and accept the VM preview
  // host. Vite reads __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS from the
  // environment, so the preview hostname never has to be in a tracked file.
  const env = loadEnv(mode, '.', '');
  // A cloud preview is served from a per-session hostname. It is passed in at
  // run time (PREVIEW_HOST) so no preview host is ever written into a tracked
  // file, and only that one host is allowed.
  const previewHost = processEnv.PREVIEW_HOST;

  return {
    plugins: [react(), tailwindcss(), localApi(env)],
    server: {
      host: '0.0.0.0',
      port: 3000,
      strictPort: true,
      ...(previewHost
        ? {
            allowedHosts: previewHost
              .split(',')
              .map((host) => host.trim())
              .filter(Boolean),
          }
        : {}),
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    },
  };
});
