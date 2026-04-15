import 'dotenv/config';
import { startA2AStack } from './a2a/startA2AStack.js';

const port = Number(process.env.PORT) || 3000;
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

startA2AStack(port).catch((e: unknown) => {
  console.error('Failed to start A2A stack:', e instanceof Error ? e.message : e);
  process.exit(1);
});

