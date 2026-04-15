# Research Assistant (GenKit agents)

This workspace contains four agents implemented in TypeScript using GenKit-style organization and the OpenAI SDK:

- Fetcher: `src/agents/fetcher` — queries arXiv / Semantic Scholar for paper metadata.
- Summarizer: `src/agents/summarizer` — downloads PDFs (when available) or uses abstracts, chunks long text, and summarizes via OpenAI.
- Critic: `src/agents/critic` — prompts OpenAI to rate summaries and return JSON scores.
- Planner: `src/agents/planner` — aggregates top papers and asks OpenAI to produce a reading plan.

Setup

1. Install dependencies:

```bash
npm install
```

2. Set your OpenAI API key in `.env`:

```
OPENAI_API_KEY=sk-...
```


Run (start host server)

```bash
npm start
```

The host agent will listen on `http://localhost:3000` by default and exposes:

- `POST /api/run` — JSON body `{ "query": "...", "max": 5 }` to run the pipeline and return papers + plan.
- `GET /api/health` — simple healthcheck.

You can call the endpoint from a frontend to trigger the pipeline and display results.

Notes

- The code uses the `openai` npm package and the `responses.create` call; adjust model names or SDK usage to match your installed SDK version.
- This is a starting point: production usage should add retries, rate-limit handling, better XML parsing, and security checks for external PDFs.
