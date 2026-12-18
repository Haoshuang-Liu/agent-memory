// Split only unambiguous global defaults. Keep scoped research instructions intact.
export function preferenceParts(text: string): string[] {
  const m = text.trim().match(/^(?:请|以后|今后|回答|回复|默认|都|采用|使用|用|以|，|,|\s)*(表格|列表|分点|段落)(?:形式|方式|展示|呈现|回答|回复|输出|并且|并|且|同时|和|、|，|,|\s)+(详细|详尽|简洁|精简)(?:地|回答|回复|说明|展开|输出|。|\s)*$/);
  if (m) return ['默认用' + m[1] + '展示', '默认' + m[2] + '回答'];
  return [text];
}

export function wantsTable(question: string, preferences: string[]) {
  if (/一句话|一句就|纯文本|只用文字|不要.*表格|不用.*表格|别用.*表格|不需要.*表格|无需.*表格|用列表|用段落|分点回答|仅返回|只返回/.test(question)) return false;
  if (/(?:用|以|做成|输出|生成|列成|整理成)表格/.test(question)) return true;
  const format = preferences.find(t => /表格|列表|段落|分点/.test(t));
  return !!format && /表格/.test(format) && !/(?:不|别|禁止|避免).{0,4}表格/.test(format);
}

export function tableCells(line: string) {
  return line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/).map(c => c.replace(/\\\|/g, '|').trim());
}

export function tableAt(lines: string[], i: number) {
  const head = tableCells(lines[i] ?? '');
  const divider = tableCells(lines[i + 1] ?? '');
  if (head.length < 2 || head.length !== divider.length ||
    !divider.every(c => /^:?-{1,}:?$/.test(c))) return;
  const rows: string[][] = [];
  for (let j = i + 2; j < lines.length; j++) {
    const cells = tableCells(lines[j]!);
    if (cells.length !== head.length) break;
    rows.push(cells);
  }
  if (rows.length) return { head, rows };
}

// Preserve the validated answer verbatim when the model omitted the requested table.
export function ensureTable(answer: string) {
  const lines = answer.split('\n');
  if (lines.some((_,i) => tableAt(lines, i))) return answer;
  const parts = answer.split(/\n+|(?<=。)|(?=①|②|③|④|⑤|⑥|⑦|⑧|⑨|⑩)/u)
    .map(t => t.trim()).filter(Boolean);
  return ['| 要点 | 内容 |','| --- | --- |', ...parts.map((p,i) =>
    '| ' + (i + 1) + ' | ' + p.replaceAll('|','\\|') + ' |')].join('\n');
}
