import { createNodeHandler } from '../server/_lib/node-adapter.js';
import { envFromProcess } from '../server/_lib/env-node.js';
import { onRequestPost } from '../server/api/bills.js';

export default createNodeHandler(onRequestPost, envFromProcess);
