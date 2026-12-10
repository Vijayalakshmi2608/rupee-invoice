import { createNodeHandler } from '../server/_lib/node-adapter';
import { envFromProcess } from '../server/_lib/env-node';
import { onRequestPost } from '../server/api/bills';

export default createNodeHandler(onRequestPost, envFromProcess);
