import { preferenceParts } from '../../../src/user/format.js';
import { active, add, change, conflictingPreference, initialize, type Book, type Entry, type Person } from '../../../src/user/memory.js';
import { identify } from '../../../src/user/disclosures.js';
import type { PersonalBook } from './personal-history.js';
import { summarize } from '../../../src/user/summary.js';

const visible = (i: Entry) => i.kind === '关注' || i.kind === '偏好';
export const memories = (book: Book) => active(book).filter(visible);

// Retired demo defaults must not be inferred again from the bundled transcripts.
const retiredDefaults: Record<string,string[]> = {
  user_audit_fin_001: ['以后同行业项目直接套用。', '以后查同行业项目的时候，优先推荐这份财务核查清单。'],
  user_legal_compliance_003: ['以后做业务规则法律审查都按这个框架来'],
  demo_finance: ['关联交易'],
};
export const auditIpoPreference = '以后分析IPO项目时，默认用三列表格，列名为核查事项、风险原因、补充材料。';
export function initialMemory(person: Person) {
  const book: Book = { items: [], log: [], seen: {} };
  for (const i of memories(initialize(person)).reverse()) {
    if (!retiredDefaults[person.user_id]?.includes(i.text)) add(book,i.kind,i.text,i.source,i.company);
  }
  if (person.user_id === 'user_audit_fin_001') add(book,'偏好',auditIpoPreference,'财务审核 · 预置偏好');
  return book;
}

export function memorySummary(person: Person, book: PersonalBook) {
  const summary = summarize(person, { ...book, items: book.items.filter(visible) });
  const sessions = book.chats?.map(c => c.messages.filter(m => m.role === 'user').map(m => m.text))
    ?? person.conversation_history.map(c => c.dialogues.filter(d => d.role === 'user').map(d => d.content));
  const counts = new Map<string, number>();
  for (const session of sessions) {
    const questions = session.filter(q => !/待办|笔记|记住|忘记|删除记忆|取消关注|不再关注|不要保存/.test(q));
    for (const issuer of identify(questions.join('\n'))) {
      counts.set(issuer.name, (counts.get(issuer.name) ?? 0) + 1);
    }
  }
  const names = [...counts].filter(([, count]) => count >= 2).sort((a,b) => b[1]-a[1])
    .slice(0, 2).map(([name]) => name);
  return names.length ? summary + '你在多次对话中问过' + names.join('、') + '。' : summary;
}

export function rememberText(book: Book, text: string, source: string, editing?: Entry,
  approve: (old: Entry) => boolean = () => true) {
  const value = text.trim();
  if (!value) return;
  const parts = preferenceParts(value);
  if (parts.length > 1) {
    const staged = structuredClone(book);
    const current = editing && staged.items.find(i => i.id === editing.id);
    if (current) change(staged,current,{removed:true});
    for (const part of parts) if (!rememberText(staged,part,source,undefined,approve)) return;
    Object.assign(book,staged);
    return memories(book)[0];
  }
  const kind = /表格|列表|分点|段落|简洁|精简|详细|详尽|先.{0,3}(结论|依据)|偏好|格式|展示|输出|回答|摘要|总结/.test(value)
    ? '偏好' : '关注';
  const existing = memories(book).find(i => i.text === value && i !== editing);
  const prior = existing || (kind === '偏好' ? conflictingPreference(book, value) : undefined);
  if (prior && prior !== editing) {
    if (existing && !editing) return existing;
    if (!approve(prior)) return;
    if (editing) change(book, prior, { removed: true });
  }
  const item = editing || prior;
  if (!item) return add(book, kind, value, source);
  item.kind = kind;
  change(book, item, { text: value, source });
  return item;
}

export const simpleRemoval = /^(?:请|帮我)?(?:移除|删除|取消|去掉|忘记|清除|撤销|删掉)(?:默认)?(详细|详尽|简洁|精简|表格|列表|分点)(?:回答|回复|展示)?(?:要求|偏好)?[。！]?$/;

export function memoryCommand(book: Book, raw: string, sessionId?: string) {
  const t = raw.trim();
  if (/其他用户|别人的|其他人的/.test(t)) return '只能查看当前账号的记忆。';
  if (/不要记住|别记住|不必记住|无需记住|不要保存|不用记住/.test(t)) return '未加入长期记忆。';
  if (/待办|笔记|工作事项|U\d{3}/.test(t)) return '未保存。要保留长期经验，请输入「记住」加上具体内容。';
  const removal = t.match(simpleRemoval);
  if (removal) {
    splitLegacyPreferences(book);
    const word = removal[1]!;
    const matches = memories(book).filter(i => i.kind === '偏好' && i.text.includes(word) &&
      /^(?:以后|今后|默认|回答|回复|用|使用|详细|详尽|简洁|精简|表格|列表|分点|展示|输出|我偏好|[ ，。])+$/.test(i.text));
    if (matches.length === 1) {
      change(book,matches[0]!,{removed:true});
      return '已移除「' + matches[0]!.text + '」。';
    }
    return '未找到唯一匹配的偏好，长期记忆未修改。';
  }
  if (/忘记|不再关注|取消关注|删除记忆|不用.*关注/.test(t)) {
    const hits = memories(book).filter(i => t.includes(i.text));
    hits.forEach(i => change(book, i, { removed: true }));
    return hits.length ? '已移除：' + hits.map(i => i.text).join('、') : '请在「我的记忆」中选择要移除的内容。';
  }
  if (/^(请)?(查看|看看|展示)?(我的记忆|我的长期记忆|我的偏好|我关注什么)[？?。]?$/.test(t))
    return memories(book).map(i => '• ' + i.text).join('\n') || '尚未添加长期记忆。';
  if (!/记住|帮我记|以后|今后|我重点关注|我主要关注|我偏好/.test(t)) return;
  if (/这次|本次|临时|今天|此次/.test(t)) return '仅本次使用，不加入长期记忆。';
  if (/记住.*(岗位|我是|我负责)/.test(t) && !t.includes('关注')) return '岗位信息来自演示账号。';
  const value = t.replace(/^(?:请|帮我|记住|记一下|记下|[，,：: ])+/, '').trim();
  if (!value || value.length > 150) return '请用 1 至 150 个字说明希望记住的内容。';
  const focus = value.match(/^(?:以后|今后)?我?(?:优先|主要|重点)?关注[：: ]*(.+)$/)?.[1];
  const texts = focus ? focus.split(/、|以及|和|与/).map(s => s.trim()).filter(Boolean) : [value];
  const source = sessionId ? '对话 ' + sessionId + '\n' + t : t;
  for (const text of texts) rememberText(book, text, source);
  return '已记住：' + texts.join('、');
}


export function splitLegacyPreferences(book: Book) {
  for (const entry of memories(book)) {
    const parts = preferenceParts(entry.text);
    if (entry.kind !== '偏好' || parts.length < 2) continue;
    const original = entry.source;
    change(book, entry, {removed:true});
    for (const part of parts) {
      if (!conflictingPreference(book,part)) add(book,'偏好',part,original);
    }
  }
}

export function isMemoryRequest(raw: string) {
  const q = raw.trim();
  if (/待办|笔记|其他用户|别人的|其他人的|不要保存|不要记住|别记住|不必记住|不用记住|无需记住|隐私|保密|不外发|这次|本次|此次|临时|只用一句话|一句话解释|今天/.test(q)) return false;
  return /记住|帮我记|以后|今后|往后|我偏好|我主要关注|我重点关注|从现在起|每次都|默认.{0,12}(表格|列表|回答|展示|格式|简洁|详细)|不再关注|取消关注|忘记/.test(q)
    || /移除|删除|取消|去掉|清除|撤销|改成|换成|改为|换为|不必再|不用再|别再|不再|不要再|删掉|改用|舍弃/.test(q) &&
       /偏好|记忆|格式|要求|详细|详尽|简洁|精简|表格|列表|关注|回答|回复|分点|习惯|那条|这一条|默认/.test(q);
}

export type Decision = {
  action: 'ADD'|'UPDATE'|'DELETE'|'SKIP'|'TEMPORARY'|'CLARIFY';
  target?: number;
  values?: string[];
};
export function applyDecision(book: Book, text: string, source: string, decision: Decision,
  confirmChange: (message:string)=>boolean) {
  const {action,target,values=[]} = decision;
  const old = target === undefined ? undefined : memories(book)[target];
  const clarify = '未修改长期记忆。请具体说明要修改的内容，或在「我的记忆」中编辑。';
  if (action === 'SKIP') return '没有需要更新的长期记忆。';
  if (action === 'TEMPORARY') return '本次要求未写入长期记忆。';
  if (action === 'CLARIFY' || (action !== 'ADD' && !old)) return clarify;
  if (action === 'DELETE' && old) {
    if (!confirmChange('移除这条长期记忆？\n' + old.text)) return '未修改长期记忆。';
    change(book,old,{removed:true});
    return '已移除「' + old.text + '」。';
  }
  if (!values.length || !['ADD','UPDATE'].includes(action)) return clarify;
  const parts = [...new Set(values.flatMap(preferenceParts))];
  const prior = action === 'UPDATE' ? old : undefined;
  if (parts.some(v => {
    const conflicting = conflictingPreference(book,v);
    return conflicting && conflicting !== prior && conflicting.text !== v;
  })) return clarify;
  const proposed = parts.join('；');
  if ((prior || parts.some(v => !text.includes(v))) &&
    !confirmChange((prior ? '原记忆：' + prior.text + '\n更新为：' : '添加长期记忆：') + proposed))
    return '未修改长期记忆。';
  if (prior) change(book,prior,{removed:true});
  for (const v of parts) rememberText(book,v,source);
  if (!parts.every(v=>memories(book).some(i=>i.text===v))) throw Error('Conflicting memory plan');
  return (prior ? '已更新：' : '已记住：') + proposed;
}
