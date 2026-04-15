/** Ports for A2A agent servers (Genkit flows behind the protocol). */
export const A2A_PORTS = {
  fetcher: 3011,
  summarizer: 3012,
  critic: 3013,
  planner: 3014,
} as const;

export function publicBase(port: number): string {
  const host = process.env.A2A_PUBLIC_HOST ?? '127.0.0.1';
  return `http://${host}:${port}`;
}

export function defaultEndpoints() {
  return {
    fetcher: publicBase(A2A_PORTS.fetcher),
    summarizer: publicBase(A2A_PORTS.summarizer),
    critic: publicBase(A2A_PORTS.critic),
    planner: publicBase(A2A_PORTS.planner),
  };
}
