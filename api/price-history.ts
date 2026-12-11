import { createNodeHandler } from '../server/_lib/node-adapter.js';
import { envFromProcess } from '../server/_lib/env-node.js';
import { onRequestGet } from '../server/api/price-history.js';

export default createNodeHandler(onRequestGet, envFromProcess);
