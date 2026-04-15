import { ClientFactory } from '@a2a-js/sdk/client';
import type { Message } from '@a2a-js/sdk';
import { v4 as uuidv4 } from 'uuid';
import type { PaperMeta } from '../agents/fetcher/index.js';
import type { CriticScore } from '../agents/critic/index.js';

export async function sendA2AJson<T>(agentBaseUrl: string, payload: unknown): Promise<T> {
  const factory = new ClientFactory();
  const client = await factory.createFromUrl(agentBaseUrl);
  const response = await client.sendMessage({
    message: {
      kind: 'message',
      messageId: uuidv4(),
      role: 'user',
      parts: [{ kind: 'text', text: JSON.stringify(payload) }],
    },
  });

  if (response && typeof response === 'object' && 'kind' in response && response.kind === 'task') {
    throw new Error('Unexpected Task response; expected a single Message from Genkit A2A agent.');
  }

  const msg = response as Message;
  const text = msg.parts?.find((p): p is { kind: 'text'; text: string } => p.kind === 'text')?.text;
  if (!text) {
    throw new Error('A2A agent returned no text part');
  }
  const parsed = JSON.parse(text) as { error?: string } & T;
  if (parsed && typeof parsed === 'object' && 'error' in parsed && typeof parsed.error === 'string') {
    throw new Error(parsed.error);
  }
  return parsed as T;
}

export type A2AEndpoints = {
  fetcher: string;
  summarizer: string;
  critic: string;
  planner: string;
};

export async function runResearchPipelineA2A(
  query: string,
  max: number,
  endpoints: A2AEndpoints,
): Promise<{
  query: string;
  papers: Array<
    PaperMeta & {
      summary: string;
      score: number;
      critic: CriticScore;
    }
  >;
  plan: string;
}> {
  const papers = await sendA2AJson<PaperMeta[]>(endpoints.fetcher, { query, maxResults: max });

  const summaries: { meta: PaperMeta; summary: string }[] = [];
  for (const m of papers) {
    const { summary } = await sendA2AJson<{ summary: string; source: string }>(endpoints.summarizer, {
      id: m.id,
      title: m.title,
      abstract: m.abstract,
      url: m.url,
      pdfUrl: m.pdfUrl,
      source: m.source,
    });
    summaries.push({ meta: m, summary });
  }

  const scored: Array<PaperMeta & { summary: string; score: number; critic: CriticScore }> = [];
  for (const s of summaries) {
    const critic = await sendA2AJson<CriticScore>(endpoints.critic, {
      summary: s.summary,
      title: s.meta.title,
    });
    const combined = (critic.relevance || 0) + (critic.novelty || 0);
    scored.push({
      ...s.meta,
      summary: s.summary,
      score: combined / 2,
      critic,
    });
  }

  const topK = Math.min(5, scored.length);
  const forPlanner = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((p) => ({
      id: p.id,
      title: p.title,
      abstract: p.abstract,
      url: p.url,
      pdfUrl: p.pdfUrl,
      authors: p.authors,
      source: p.source,
      score: p.score,
      summary: p.summary,
    }));

  const { plan } = await sendA2AJson<{ plan: string }>(endpoints.planner, forPlanner);

  return { query, papers: scored, plan };
}
