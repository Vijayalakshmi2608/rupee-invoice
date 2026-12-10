import { createNodeHandler } from '../server/_lib/node-adapter';
import { envFromProcess } from '../server/_lib/env-node';
import { onRequestGet } from '../server/api/payments';

export default createNodeHandler(onRequestGet, envFromProcess);
