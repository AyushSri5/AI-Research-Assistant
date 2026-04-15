import express from 'express';
import cors from 'cors';
import { connectMongooseIfConfigured } from '../db/index.js';
import { startResearchA2AServers } from './researchA2AServers.js';
import { runResearchPipelineA2A } from './orchestratorClient.js';
import { defaultEndpoints } from './config.js';

function listenMain(app: express.Application, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve());
    server.on('error', reject);
  });
}

/**
 * Starts four A2A servers (each runs a Genkit flow behind the protocol), then an HTTP host
 * that orchestrates the pipeline using the A2A client (no direct imports between agents).
 */
export async function startA2AStack(port = Number(process.env.PORT) || 3000): Promise<void> {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

  await connectMongooseIfConfigured();

  await startResearchA2AServers();
  const endpoints = defaultEndpoints();
  console.log('Genkit flows exposed as A2A agents:', endpoints);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.post('/api/run', async (req: express.Request, res: express.Response) => {
    try {
      const query = (req.body as { query?: string }).query || req.query.query || 'machine learning interpretability';
      const max = Number((req.body as { max?: number }).max) || 5;
      const out = await runResearchPipelineA2A(String(query), max, endpoints);
      res.json(out);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('A2A orchestrator error', message);
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, a2a: endpoints }));

  await listenMain(app, port);
  console.log(`Orchestrator (A2A client) listening on http://localhost:${port}`);
}
