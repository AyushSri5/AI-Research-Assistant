import axios from 'axios';
import OpenAI from 'openai';
import type { PaperMeta } from '../fetcher/index.js';
import { genkit, z } from 'genkit';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf';


const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function downloadPdfText(url: string): Promise<string> {
  const res = await axios.get(url, { responseType: 'arraybuffer' });
    const tmpDir = os.tmpdir();
    const fname = `paper_${Date.now()}.pdf`;
    const filePath = path.join(tmpDir, fname);
    await fs.writeFile(filePath, Buffer.from(res.data));
    try {
      const loader = new PDFLoader(filePath);
      const docs = await loader.load();
      const text = docs.map((d: any) => d.pageContent || '').join('\n');
      return text;
    } finally {
      // cleanup
      try {
        await fs.unlink(filePath);
      } catch (e) {
        // ignore
      }
    }
}

function chunkText(text: string, size = 3000): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

async function summarizeText(text: string): Promise<string> {
  // Use simple iterative chunk summarization
  const chunks = chunkText(text, 3000);
  const partials: string[] = [];
  for (const c of chunks) {
    const prompt = `Summarize the following scientific text in 3-4 concise sentences, focusing on contributions and methods:\n\n${c}`;
    const resp: any = await client.responses.create({ model: 'gpt-4o-mini', input: prompt });
    const out = String((resp.output && resp.output[0] && resp.output[0].content) ? resp.output[0].content[0].text || resp.output[0].content[0].markdown || '' : (resp.output_text || ''));
    partials.push(out.trim());
  }

  if (partials.length === 1) return partials[0] ?? '';

  // Combine partial summaries
  const comb = `Combine these summaries into a single concise summary (3-5 sentences):\n\n${partials.join('\n\n')}`;
  const combResp: any = await client.responses.create({ model: 'gpt-4o-mini', input: comb });
  const combined = String((combResp.output && combResp.output[0] && combResp.output[0].content) ? combResp.output[0].content[0].text || '' : (combResp.output_text || ''));
  return combined.trim();
}

export async function summarizePaper(p: PaperMeta): Promise<{ summary: string; source: string }> {
  let text = p.abstract || '';
  if ((!text || text.length < 200) && p.pdfUrl) {
    try {
      text = await downloadPdfText(p.pdfUrl);
    } catch (err) {
      // fallback to abstract
    }
  }
  if (!text) text = p.abstract || '';
  const summary = await summarizeText(text);
  return { summary, source: p.source || 'semantic' };
}

export default { summarizePaper };

// GenKit flow wrapper
const kit = genkit({});

export const SummarizerInput = z.object({
  id: z.string().optional(),
  title: z.string().optional(),
  abstract: z.string().optional(),
  url: z.string().optional(),
  pdfUrl: z.string().optional(),
  source: z.string().optional(),
});

export const SummarizerOutput = z.object({ summary: z.string(), source: z.string() });

export const summarizerFlow = kit.defineFlow(
  { name: 'summarizerFlow', inputSchema: SummarizerInput, outputSchema: SummarizerOutput },
  async (input: any) => {
    const meta: PaperMeta = {
      id: input.id || '',
      title: input.title || '',
      abstract: input.abstract || '',
      url: input.url || '',
      pdfUrl: input.pdfUrl || undefined,
      source: (input.source as any) || undefined,
    };
    return summarizePaper(meta);
  },
);
