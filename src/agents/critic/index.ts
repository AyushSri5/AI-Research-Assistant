import OpenAI from 'openai';
import { genkit, z } from 'genkit';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export type CriticScore = {
  relevance: number; // 1-10
  novelty: number; // 1-10
  comments?: string;
};

export async function critique(summary: string, title?: string): Promise<CriticScore> {
  const prompt = `You are an expert research reviewer. Rate the following paper summary on relevance to its stated topic and novelty of the contribution. Respond with a JSON object exactly like: {"relevance": <1-10>, "novelty": <1-10>, "comments": "short text"}.\n\nTitle: ${title || 'N/A'}\nSummary:\n${summary}`;
  const resp: any = await client.responses.create({ model: 'gpt-4o-mini', input: prompt });
  const text = (resp.output && resp.output[0] && resp.output[0].content) ? resp.output[0].content[0].text || '' : (resp.output_text || '');
  try {
    const parsed = JSON.parse(text.trim());
    return {
      relevance: parsed.relevance || 0,
      novelty: parsed.novelty || 0,
      comments: parsed.comments || '',
    };
  } catch (err) {
    // fallback simple scoring
    return { relevance: 5, novelty: 5, comments: text.slice(0, 300) };
  }
}

// GenKit flow wrapper
const kit = genkit({});

export const CriticInput = z.object({ summary: z.string(), title: z.string().optional() });
export const CriticOutput = z.object({ relevance: z.number(), novelty: z.number(), comments: z.string().optional() });


export const criticFlow = kit.defineFlow(
  { name: 'criticFlow', inputSchema: CriticInput, outputSchema: CriticOutput },
  async (input: any) => {
    return critique(input.summary, input.title);
  },
);

export default { critique };
