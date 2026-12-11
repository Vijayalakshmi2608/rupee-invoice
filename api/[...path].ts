import { createNodeHandler } from '../server/_lib/node-adapter.js';
import { envFromProcess } from '../server/_lib/env-node.js';
import { onRequest } from '../server/api/_not-found.js';

/** Any unmatched /api path answers JSON 404, never the app shell. */
export default createNodeHandler(onRequest, envFromProcess);
