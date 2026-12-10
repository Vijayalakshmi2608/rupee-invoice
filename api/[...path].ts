import { createNodeHandler } from '../server/_lib/node-adapter';
import { envFromProcess } from '../server/_lib/env-node';
import { onRequest } from '../server/api/_not-found';

/** Any unmatched /api path answers JSON 404, never the app shell. */
export default createNodeHandler(onRequest, envFromProcess);
