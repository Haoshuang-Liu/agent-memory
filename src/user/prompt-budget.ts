export interface PromptBudget {
  limit: number;
  count?: (system: string, content: string) => Promise<number | null>;
  report?: (tokens: number, estimated: boolean) => void;
}

// Count message bodies separately. Provider framing and tool messages are billed separately.
export async function fitPrompt(system: string, data: unknown, budget?: PromptBudget) {
  const limit = budget?.limit ?? 8192;
  const fields = (data ?? {}) as Record<string, unknown>;
  for (;;) {
    const content = JSON.stringify(data);
    const measured = await budget?.count?.(system, content).catch(() => null);
    // Byte-level BPE cannot require more tokens than input bytes. Fail conservatively.
    const exact = typeof measured === 'number' && Number.isSafeInteger(measured) && measured > 0;
    const tokens = exact ? measured : Buffer.byteLength(system) + Buffer.byteLength(content);
    if (tokens <= limit) {
      budget?.report?.(tokens, !exact);
      return content;
    }
    const {pastAnswers, pastQuestions, previousQuestions, history} = fields;
    if (Array.isArray(pastAnswers) && pastAnswers.length && Array.isArray(pastQuestions)) {
      pastAnswers.pop();
      pastQuestions.pop();
    } else if (Array.isArray(previousQuestions) && previousQuestions.length) {
      previousQuestions.shift();
    } else if (Array.isArray(history) && history.length) {
      history.shift();
    } else {
      throw Error('context budget');
    }
  }
}
