/** In-process pipeline (no A2A). The default app entry (`src/index.ts`) uses Genkit flows behind @a2a-js/sdk and an A2A client orchestrator instead. */
import express from 'express';
import cors from 'cors';
import { connectMongooseIfConfigured } from '../../db/index.js';
import { fetchPapers } from '../fetcher/index.js';
import summarizer from '../summarizer/index.js';
import critic from '../critic/index.js';
import planner from '../planner/index.js';

export async function startHost(port = Number(process.env.PORT) || 3000) {
  await connectMongooseIfConfigured();

  const app = express();
  app.use(cors());
  app.use(express.json());
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

  app.post('/api/run', async (req:any, res:any) => {
    try {
      const query = req.body.query || req.query.query || 'machine learning interpretability';
      const max = Number(req.body.max) || 5;

      const metas = await fetchPapers(query, max);
      const summaries: any[] = [];
      for (const m of metas) {
        const { summary } = await summarizer.summarizePaper(m);
        summaries.push({ meta: m, summary });
      }

      const scored: any[] = [];
      for (const s of summaries) {
        const score = await critic.critique(s.summary, s.meta.title);
        const combined = (score.relevance || 0) + (score.novelty || 0);
        scored.push({ ...s.meta, summary: s.summary, score: combined / 2, critic: score });
      }

      const plan = await planner.makeReadingPlan(scored, Math.min(5, scored.length));

      res.json({ query, papers: scored, plan });
    } catch (err: any) {
      console.error('Host error', err?.message || err);
      res.status(500).json({ error: String(err?.message || err) });
    }
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  return new Promise<void>((resolve) => {
    app.listen(port, () => {
      console.log(`Host agent listening on http://localhost:${port}`);
      resolve();
    });
  });
}

export default { startHost };
