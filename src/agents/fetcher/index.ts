import axios from 'axios';
import { genkit, z } from 'genkit';
import { isMongoConnected, papersCollection } from '../../db/index.js';

export type PaperMeta = {
  id: string;
  title: string;
  abstract: string;
  url: string;
  pdfUrl?: string;
  authors?: string[];
  source?: 'arxiv' | 'semantic';
};

async function persistArxivPapers(papers: PaperMeta[]): Promise<void> {
  if (!isMongoConnected()) return;

  const rows = papers.filter((p) => p.id && p.title && p.abstract && p.source === 'arxiv');
  if (rows.length === 0) return;

  const col = papersCollection();
  await col.bulkWrite(
    rows.map((p) => ({
      updateOne: {
        filter: { id: p.id },
        update: {
          $set: {
            id: p.id,
            title: p.title,
            abstract: p.abstract,
            source: 'arxiv' as const,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

async function fetchArxiv(query: string, maxResults = 5): Promise<PaperMeta[]> {
  const q = encodeURIComponent(query);
  const url = `https://export.arxiv.org/api/query?search_query=all:${q}&max_results=${maxResults}`;
  const res = await axios.get(url);
  const data: string = res.data;

  const entries = data.split('<entry>').slice(1);
  const papers: PaperMeta[] = entries.map((entry) => {
    const get = (tag: string) => {
      // RegExp is constructed from a string, so use `\\s` / `\\S` to reach `\s` / `\S` in the regex engine.
      // Also: no need to escape `/` here; the XML actually contains `</tag>`, not `<\/tag>`.
      const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i');
      const m = entry.match(re);
      const inner = m?.[1];
      return inner !== undefined ? inner.trim() : '';
    };
    const id = get('id') || '';
    const title = get('title').replace(/\s+/g, ' ').trim();
    const abstract = get('summary').replace(/\s+/g, ' ').trim();
    const pdfMatch = entry.match(/<link rel="related" type="application\/pdf" href="([^"]+)"/i) || entry.match(/<link title="pdf" href="([^"]+)"/i);
    const pdfHref = pdfMatch?.[1];
    const base: PaperMeta = { id, title, abstract, url: id, source: 'arxiv' };
    return pdfHref !== undefined ? { ...base, pdfUrl: pdfHref } : base;
  });
  console.log("Fetcher Agent",papers);

  try {
    await persistArxivPapers(papers);
  } catch (err: unknown) {
    console.error('persistArxivPapers:', err instanceof Error ? err.message : err);
  }

  return papers;
}

async function fetchSemanticScholar(query: string, maxResults = 5): Promise<PaperMeta[]> {
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=${maxResults}&fields=url,title,abstract,authors,externalIds`;
  const res = await axios.get(url);
  const data = res.data;
  if (!data || !data.data) return [];
  return data.data.map((p: any) => ({
    id: p.paperId || p.externalIds?.ArXiv || p.url || p.paperId,
    title: p.title,
    abstract: p.abstract || '',
    url: p.url || '',
    authors: (p.authors || []).map((a: any) => a.name),
    source: 'semantic' as const,
  }));
}

export async function fetchPapers(query: string, maxResults = 5): Promise<PaperMeta[]> {
  // Try Semantic Scholar first, then arXiv as fallback
  // try {
  //   const sem = await fetchSemanticScholar(query, maxResults);
  //   if (sem && sem.length > 0) return sem;
  // } catch (err) {
  //   // ignore and fallback
  // }
  return fetchArxiv(query, maxResults);
}

export default { fetchPapers };

// GenKit flow wrapper
const kit = genkit({});

export const FetcherInput = z.object({ query: z.string(), maxResults: z.number().optional() });
export const FetcherOutput = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    abstract: z.string(),
    url: z.string(),
    pdfUrl: z.string().optional(),
    authors: z.array(z.string()).optional(),
    source: z.string().optional(),
  }),
);

export const fetcherFlow = kit.defineFlow(
  {
    name: 'fetcherFlow',
    inputSchema: FetcherInput,
    outputSchema: FetcherOutput,
  },
  async (input: z.infer<typeof FetcherInput>) => {
    const papers = await fetchPapers(input.query, input.maxResults ?? 5);
    return papers;
  },
);
