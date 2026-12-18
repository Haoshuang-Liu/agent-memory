import { active, add, change, conflictingPreference, dictionary, type Book } from './memory.js';

export type Suggestion = { kind: '关注' | '偏好'; text: string; source: string };
export const formats = ['表格', '简洁', '摘要', '列表', '先给结论', '分点', '列出来源', '附上依据'];
export const topics = [
  ...dictionary,
  '研发投入',
  '研发费用',
  '临床试验',
  '生物医药',
  '产品管线',
  '经营现金流',
  '净现比',
  '坏账准备',
  '营收',
  '客户依赖',
  '研发资本化',
  '回款',
  '盈利能力',
  '主营业务',
  '合规风险',
  '市场风险',
  '信息披露',
];
export function temporary(text: string) {
  return /这次|这一次|这回|本次|临时|今天|此次|仅限|只要这|不要|不用|别记|不想|不再|无需|忘记|取消|忽略|暂时|先不|仅当|他希望|她希望|同事|领导要求/.test(
    text,
  );
}
export function suggest(text: string, book: Book): Suggestion[] {
  if (
    !text.trim() ||
    temporary(text) ||
    /记住|以后|今后|待办|个人笔记|我的画像|用户摘要|工作笔记/.test(text)
  )
    return [];
  const choices: Suggestion[] = [];
  for (const [kind, words] of [
    ['关注', topics],
    ['偏好', formats],
  ] as const) {
    const matched = words.filter((t) => text.includes(t)).sort((a, b) => b.length - a.length);
    for (const word of matched) {
      if (
        choices.some((s) => s.text.includes(word)) ||
        book.items.some((i) => i.kind === kind && i.text.includes(word))
      )
        continue;
      choices.push({ kind, text: word, source: text });
      if (choices.filter((c) => c.kind === kind).length === (kind === '关注' ? 2 : 1)) break;
    }
  }
  return choices;
}
export function acceptSuggestion(book: Book, s: Suggestion) {
  const text =
    s.kind === '偏好' && ['表格', '列表', '摘要'].includes(s.text) ? '默认用' + s.text + '展示' : s.text;
  const old = s.kind === '偏好' && conflictingPreference(book, text);
  if (old) change(book, old, { text, source: s.source });
  else add(book, s.kind, text, s.source);
}
