import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AGENT_CARD_PATH, type AgentCard, type Message } from '@a2a-js/sdk';
import {
  type AgentExecutor,
  DefaultRequestHandler,
  InMemoryTaskStore,
  type RequestContext,
  type ExecutionEventBus,
} from '@a2a-js/sdk/server';
import { agentCardHandler, jsonRpcHandler, restHandler, UserBuilder } from '@a2a-js/sdk/server/express';

export function getTextFromUserMessage(message: Message): string {
  const part = message.parts?.find((p): p is { kind: 'text'; text: string } => p.kind === 'text');
  return part?.text?.trim() ?? '';
}

export function jsonAgentMessage(text: string, contextId: string): Message {
  return {
    kind: 'message',
    messageId: uuidv4(),
    role: 'agent',
    contextId,
    parts: [{ kind: 'text', text }],
  };
}

export function createGenkitA2AExpressApp(options: {
  agentCard: AgentCard;
  run: (rawJson: string) => Promise<string>;
}): express.Application {
  const { agentCard, run } = options;

  class GenkitFlowExecutor implements AgentExecutor {
    async execute(requestContext: RequestContext, eventBus: ExecutionEventBus): Promise<void> {
      const raw = getTextFromUserMessage(requestContext.userMessage);
      try {
        const out = await run(raw);
        eventBus.publish(jsonAgentMessage(out, requestContext.contextId));
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        eventBus.publish(
          jsonAgentMessage(JSON.stringify({ error: msg }), requestContext.contextId),
        );
      }
      eventBus.finished();
    }

    cancelTask = async (): Promise<void> => {};
  }

  const executor = new GenkitFlowExecutor();
  const requestHandler = new DefaultRequestHandler(agentCard, new InMemoryTaskStore(), executor);
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(`/${AGENT_CARD_PATH}`, agentCardHandler({ agentCardProvider: requestHandler }));
  app.use('/a2a/jsonrpc', jsonRpcHandler({ requestHandler, userBuilder: UserBuilder.noAuthentication }));
  app.use('/a2a/rest', restHandler({ requestHandler, userBuilder: UserBuilder.noAuthentication }));
  return app;
}

export function listen(app: express.Application, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve());
    server.on('error', reject);
  });
}
