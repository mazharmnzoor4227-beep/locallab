export interface ReasoningDelimiter {
  open: string;
  close: string;
  label?: string;
}

export const REASONING_DELIMITERS: ReasoningDelimiter[] = [
  { open: '<think>', close: '</think>' },
  { open: '<|thought|>', close: '<|/thought|>' },
];

export const TOOL_CALL_OPENERS: string[] = ['<|tool_call>', '<tool_call'];
export const TOOL_CALL_CLOSERS: string[] = ['<tool_call|>', '</tool_call>'];
export const XML_TOOL_CALL_FUNCTION_MARKER = '<function=';
export const XML_TOOL_CALL_PARAMETER_MARKER = '<parameter=';

export function maxPartialTagSuffix(text: string, tags: readonly string[]): number {
  for (let len = Math.min(text.length, 32); len > 0; len--) {
    const suffix = text.slice(-len);
    if (tags.some(t => t.startsWith(suffix))) return len;
  }
  return 0;
}

export function partialTagSuffix(text: string, tag: string): number {
  return maxPartialTagSuffix(text, [tag]);
}

export function stripChatControlTokens(text: string): string {
  return text.replace(/<\|(?:im_end|eot_id|end_of_turn)\|>/g, '').trim();
}

export function parseChatThinkingContent(text: string) {
  const openIdx = text.indexOf('<think>');
  if (openIdx === -1) {
    return { thinking: null, response: text, isThinkingComplete: true };
  }
  const closeIdx = text.indexOf('</think>', openIdx);
  if (closeIdx === -1) {
    return {
      thinking: text.slice(openIdx + 7),
      response: text.slice(0, openIdx),
      isThinkingComplete: false,
    };
  }
  return {
    thinking: text.slice(openIdx + 7, closeIdx),
    response: (text.slice(0, openIdx) + text.slice(closeIdx + 8)).trim(),
    isThinkingComplete: true,
  };
}

export function parseChatModelOutput(content: string, reasoningContent?: string | null) {
  const parsed = parseChatThinkingContent(content);
  const combinedReasoning = [reasoningContent, parsed.thinking].filter(Boolean).join('\n').trim();
  return {
    answer: parsed.response,
    reasoning: combinedReasoning,
    isReasoningComplete: parsed.isThinkingComplete,
  };
}
