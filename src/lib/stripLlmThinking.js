/** Remove model thinking blocks and English analysis preambles before the real answer. */
export function stripLlmThinking(text) {
  if (!text) return '';
  let s = String(text);
  s = s.replace(/<think[\s\S]*?<\/think>/gi, '');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  s = s.replace(/<think>[\s\S]*?<\/redacted_thinking>/gi, '');
  const cjkStart = s.search(/[\u4e00-\u9fff]/);
  if (cjkStart > 0) {
    const prefix = s.slice(0, cjkStart);
    if (/\*\s+\*\*Analyze|Apply Rules|Drafting Response|Determine Required/i.test(prefix)) {
      s = s.slice(cjkStart);
    }
  }
  s = s.replace(/^根據您的查詢[，,]\s*/u, '');
  s = s.replace(/^作為[^，。\n]{0,20}助理[，,]\s*/u, '');
  return s.trim();
}
