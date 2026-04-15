import type { AgentCard } from '@a2a-js/sdk';

export function buildAgentCard(options: {
  name: string;
  description: string;
  version: string;
  publicBaseUrl: string;
  skillId: string;
  skillName: string;
  skillDescription: string;
}): AgentCard {
  const { name, description, version, publicBaseUrl, skillId, skillName, skillDescription } = options;
  const jsonRpc = `${publicBaseUrl}/a2a/jsonrpc`;
  const rest = `${publicBaseUrl}/a2a/rest`;
  return {
    name,
    description,
    protocolVersion: '0.3.0',
    version,
    url: jsonRpc,
    skills: [{ id: skillId, name: skillName, description: skillDescription, tags: ['research', 'genkit'] }],
    capabilities: { pushNotifications: false },
    defaultInputModes: ['text'],
    defaultOutputModes: ['text'],
    additionalInterfaces: [
      { url: jsonRpc, transport: 'JSONRPC' },
      { url: rest, transport: 'HTTP+JSON' },
    ],
  };
}
