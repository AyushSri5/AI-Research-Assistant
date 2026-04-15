import type { AgentCard } from '@a2a-js/sdk';
import type { Application } from 'express';
import { fetcherFlow } from '../agents/fetcher/index.js';
import { summarizerFlow } from '../agents/summarizer/index.js';
import { criticFlow } from '../agents/critic/index.js';
import { plannerFlow } from '../agents/planner/index.js';
import { FetcherInput } from '../agents/fetcher/index.js';
import { SummarizerInput } from '../agents/summarizer/index.js';
import { CriticInput } from '../agents/critic/index.js';
import { PlannerInput } from '../agents/planner/index.js';
import { buildAgentCard } from './agentCards.js';
import { A2A_PORTS, publicBase } from './config.js';
import { createGenkitA2AExpressApp, listen } from './genkitA2aServer.js';

function card(
  port: typeof A2A_PORTS[keyof typeof A2A_PORTS],
  meta: { name: string; description: string; skillId: string; skillName: string; skillDescription: string },
): AgentCard {
  return buildAgentCard({
    ...meta,
    version: '1.0.0',
    publicBaseUrl: publicBase(port),
  });
}

export async function startResearchA2AServers(): Promise<void> {
  const apps: { app: Application; port: number }[] = [
    {
      port: A2A_PORTS.fetcher,
      app: createGenkitA2AExpressApp({
        agentCard: card(A2A_PORTS.fetcher, {
          name: 'Research Fetcher',
          description: 'Genkit fetcherFlow: arXiv paper metadata via A2A.',
          skillId: 'fetch-papers',
          skillName: 'Fetch papers',
          skillDescription: 'Search arXiv and return paper metadata (Genkit flow).',
        }),
        run: async (raw) => {
          const input = FetcherInput.parse(JSON.parse(raw));
          const { result } = await fetcherFlow.run({
            query: input.query,
            maxResults: input.maxResults ?? 5,
          });
          return JSON.stringify(result);
        },
      }),
    },
    {
      port: A2A_PORTS.summarizer,
      app: createGenkitA2AExpressApp({
        agentCard: card(A2A_PORTS.summarizer, {
          name: 'Research Summarizer',
          description: 'Genkit summarizerFlow: summarize paper text via A2A.',
          skillId: 'summarize-paper',
          skillName: 'Summarize',
          skillDescription: 'Summarize a paper from abstract or PDF (Genkit flow).',
        }),
        run: async (raw) => {
          const input = SummarizerInput.parse(JSON.parse(raw));
          const { result } = await summarizerFlow.run(input);
          return JSON.stringify(result);
        },
      }),
    },
    {
      port: A2A_PORTS.critic,
      app: createGenkitA2AExpressApp({
        agentCard: card(A2A_PORTS.critic, {
          name: 'Research Critic',
          description: 'Genkit criticFlow: score summary relevance and novelty via A2A.',
          skillId: 'critique',
          skillName: 'Critique',
          skillDescription: 'Rate a summary (Genkit flow).',
        }),
        run: async (raw) => {
          const input = CriticInput.parse(JSON.parse(raw));
          const { result } = await criticFlow.run(input);
          return JSON.stringify(result);
        },
      }),
    },
    {
      port: A2A_PORTS.planner,
      app: createGenkitA2AExpressApp({
        agentCard: card(A2A_PORTS.planner, {
          name: 'Research Planner',
          description: 'Genkit plannerFlow: reading plan from ranked papers via A2A.',
          skillId: 'reading-plan',
          skillName: 'Reading plan',
          skillDescription: 'Produce a reading plan for ranked papers (Genkit flow).',
        }),
        run: async (raw) => {
          const input = PlannerInput.parse(JSON.parse(raw));
          const { result } = await plannerFlow.run(input);
          return JSON.stringify({ plan: result });
        },
      }),
    },
  ];

  await Promise.all(apps.map(({ app, port }) => listen(app, port)));
}
