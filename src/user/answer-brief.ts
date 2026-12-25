// Legacy replies or invalid model summaries: select complete sentences, never a clipped prefix.
export function answerBrief(answer: string, model?: string): string {
  if (/隐私|保密|不外发|笔记|待办/.test(answer)) return '';
  const clean = (s: string) => s.replace(/\[[AC]\d+\]/g, '').replace(/\s+/g, ' ').trim();
  const candidate = clean(model ?? '');
  if (candidate.length >= 6 && candidate.length <= 120 &&
      !/隐私|保密|不外发|笔记|待办|…|\.\.\./.test(candidate) &&
      (candidate.match(/\d+(?:\.\d+)?%?/g) ?? []).every(n => answer.includes(n))) return candidate;
  const lines = answer.replace(/^DeepSeek[^\n]*\n/, '').split(/\n|(?<=[。！？])/)
    .map(clean).filter(s => s.length >= 4 && s.length <= 120 && !/…|\.\.\.|^[-| :]+$/.test(s));
  const result: string[] = [];
  for (const line of [lines[0], lines.at(-1), ...lines]) {
    if (line && !result.includes(line) && [...result,line].join(' ').length <= 120) result.push(line);
    if (result.length === 3) break;
  }
  return result.join(' ');
}
