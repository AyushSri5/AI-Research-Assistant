import OpenAI from 'openai';
import type { PaperMeta } from '../fetcher/index.js';
import { genkit, z } from 'genkit';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export type RankedPaper = PaperMeta & { score: number; summary: string };

export async function makeReadingPlan(papers: RankedPaper[], topK = 5): Promise<string> {
  const top = papers.sort((a, b) => b.score - a.score).slice(0, topK);
  const prompt = `Draft a concise, actionable reading plan for the top ${top.length} papers. For each paper include: rank, title, 1-line summary, why it's important, and suggested reading order + time estimate. Papers:\n\n${top
    .map((p, i) => `${i + 1}. ${p.title} -- ${p.summary}`)
    .join('\n')}`;

  const resp: any = await client.responses.create({ model: 'gpt-4o-mini', input: prompt });
  const out = (resp.output && resp.output[0] && resp.output[0].content) ? resp.output[0].content[0].text || '' : (resp.output_text || '');
  return out.trim();
}

// GenKit flow wrapper
const kit = genkit({});

export const PlannerInput = z.array(z.object({
  id: z.string(),
  title: z.string(),
  abstract: z.string().optional(),
  url: z.string().optional(),
  pdfUrl: z.string().optional(),
  authors: z.array(z.string()).optional(),
  source: z.string().optional(),
  score: z.number().optional(),
  summary: z.string().optional(),
}));

export const PlannerOutput = z.string();

export const plannerFlow = kit.defineFlow(
  { name: 'plannerFlow', inputSchema: PlannerInput, outputSchema: PlannerOutput },
  async (input: any) => {
    // input is array of RankedPaper-like objects
    const papers: RankedPaper[] = (input || []).map((p: any) => ({ ...(p as any), score: p.score || 0, summary: p.summary || '' }));
    return makeReadingPlan(papers, 5);
  },
);

export default { makeReadingPlan };
