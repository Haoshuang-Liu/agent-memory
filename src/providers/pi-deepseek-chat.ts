import { Agent, type AgentTool } from '@earendil-works/pi-agent-core';
import { createModels } from '@earendil-works/pi-ai';
import { deepseekProvider } from '@earendil-works/pi-ai/providers/deepseek';
import type { ChatCompletionProvider, ChatCompletionRequest } from './llm-chat.js';

/** The host must explicitly allow outbound company data before installing this provider in AgentRuntime. */
export class PiDeepSeekChatProvider implements ChatCompletionProvider {
  readonly model: string;
  private readonly apiKey: string;

  onUsage?: (usage: {input:number;output:number;cacheRead:number;cacheWrite:number}) => void;
  constructor(options: { apiKey: string; model?: string }) {
    if (!options.apiKey.trim()) throw new Error('DeepSeek API key is required');
    this.apiKey = options.apiKey.trim();
    this.model = options.model ?? 'deepseek-flash';
  }

  async complete(request: ChatCompletionRequest, tools: AgentTool[] = []): Promise<string> {
    const models = createModels();
    models.setProvider(deepseekProvider());
    const model = models.getModel('deepseek', this.model);
    if (!model) throw new Error(`Unsupported DeepSeek model: ${this.model}`);
    const systemPrompt = request.messages.filter(message => message.role === 'system').map(message => message.content).join('\n');
    const conversation = request.messages.filter(message => message.role !== 'system');
    if (conversation.length === 0 || conversation.at(-1)?.role !== 'user') throw new Error('A final user message is required');
    const agent = new Agent({
      initialState: { model, systemPrompt, tools },
      streamFn: (selected, context, options) => models.streamSimple(selected, context, { ...options, apiKey: this.apiKey, ...(request.temperature !== undefined ? { temperature: request.temperature } : {}) }),
    });
    // Current business ports send one user message. Reject unsupported transcripts instead of silently dropping turns.
    if (conversation.length !== 1) throw new Error('Pi adapter requires a single user turn');
    if (tools.length) {
      let calls = 0;
      agent.subscribe(event => {
        if (event.type === 'tool_execution_start' && ++calls > 1) agent.abort();
      });
    }
    await agent.prompt(conversation[0]!.content);
    const last = agent.state.messages.at(-1);
    if (!last || last.role !== 'assistant' || last.stopReason !== 'stop') throw new Error('DeepSeek did not complete the answer');
    for (const message of agent.state.messages) {
      if (message.role==='assistant' && message.usage) this.onUsage?.(message.usage);
    }
    const answer = last.content.filter(part => part.type === 'text').map(part => part.text).join('');
    if (!answer.trim()) throw new Error('DeepSeek returned an empty answer');
    return answer;
  }
}
