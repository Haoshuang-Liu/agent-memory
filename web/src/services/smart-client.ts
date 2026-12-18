import { preferenceParts } from '../../../src/user/format.js';
import { simpleRemoval, applyDecision, memoryCommand, isMemoryRequest, memories, type Decision } from './long-term.js';
import { active, template, type Person } from '../../../src/user/memory.js';
import { identify, issuers } from '../../../src/user/disclosures.js';
import type { SmartInput } from '../../../src/user/smart-demo.js';
import type { AgentTurnRequest, TurnExecutionResult } from './chat-types.js';
import type { PersonalBook } from './personal-history.js';
import type { Suggestion } from '../../../src/user/preferences.js';

type Info = { model: string | null; preferences: boolean };
type Answer = {
  answer: string;
  model: string;
  refs: { index: number; id: string; title: string; page: number; excerpt: string }[];
  suggestions: Suggestion[];
  recalled?: number[];
  recallUnavailable?: boolean;
};
let token: Promise<string> | undefined;
async function request<T>(path: string, data: object, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, path === 'demo/status' ? 3000 : 36000);
  const send = (url: string, body: object, auth?: string) =>
    fetch('/api/' + url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: 'Bearer ' + auth } : {}),
      },
      body: JSON.stringify(body),
    });
  try {
    token ??= send('demo/session', {})
      .then(async (r) => {
        if (!r.ok) throw Error();
        const session = await r.json();
        if (typeof session.token !== 'string') throw Error();
        return session.token;
      })
      .catch((e) => {
        token = undefined;
        throw e;
      });
    const res = await send(path, data, await token);
    if (res.status === 401) token = undefined;
    if (!res.ok) throw Error('No verified answer');
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
export const smartStatus = () => request<Info>('demo/status', {});
function profile(person: Person, book: PersonalBook) {
  return {
    user: person.user_id,
    tags: active(book)
      .sort((a,b) => Number(b.kind === '偏好') - Number(a.kind === '偏好'))
      .flatMap((i) =>
        i.kind === '关注' || i.kind === '偏好' ? [{ kind: i.kind, text: i.text.slice(0, 150) }] : [],
      )
      .slice(0, 12),
  };
}
function recentTopics(book: PersonalBook) {
  return (book.chats ?? []).flatMap(c => [...c.messages].reverse())
    .filter(m => m.role === 'user' && !local.test(m.text))
    .slice(0,3).map(m => m.text.slice(0, 180));
}
export const generateSummary = (person: Person, book: PersonalBook) =>
  request<{ summary: string }>('demo/answer', {
    ...profile(person, book),
    kind: 'profile',
    text: '用户摘要',
    company: null,
    asOf: null,
    recent: recentTopics(book),
  } satisfies SmartInput);
const privateText =
  /待办|笔记|记住|忘记|我的记忆|我的长期记忆|我的画像|我的偏好|我的用户摘要|用户摘要|取消关注|不再关注|不要保存|删除记忆|工作事项|我的工作|你对我了解多少|帮我记|我关注什么|回到上次|上次的工作|U\d{3}|以后|今后|我重点关注|我主要关注|我偏好|其他用户|别人的|其他人的/;
const local = { test: (t:string) => privateText.test(t) || isMemoryRequest(t) };
export const planMemory = (person:Person, book:PersonalBook, text:string, signal?:AbortSignal) =>
  request<Decision>('demo/answer', {
    user: person.user_id, kind:'memory', text, recent:[], company:null, asOf:null,
    tags: memories(book).slice(0,48).map(i=>({kind:i.kind,text:i.text.slice(0,150)})),
  },signal);

export async function smartTurn(
  person: Person,
  book: PersonalBook,
  req: AgentTurnRequest,
  signal?: AbortSignal,
): Promise<TurnExecutionResult | undefined> {
  const text = req.text.trim();
  const explicit = identify(text);
  if (local.test(text) || explicit.length > 1 || req.attachment) return;
  const company = explicit[0]?.id ?? req.sessionCompanyIds.at(-1) ?? null;
  if (company && !issuers.some((c) => c.id === company)) return;
  const chat = book.chats?.find((c) => c.id === req.personalSessionId);
  const recent = (chat?.messages ?? [])
    .filter(
      (m) => m.role === 'user' && !local.test(m.text) && identify(m.text).every((i) => i.id === company),
    )
    .slice(-3)
    .map((m) => m.text.slice(0, 350));
  const context = profile(person, book);
  const history = (book.chats ?? [])
    .filter(c => c.id !== req.personalSessionId && c.mentioned_company_ids.every(id => id === company))
    .flatMap(c => [...c.messages].reverse()
      .filter(m => m.role === 'user' && !local.test(m.text) && !book.items.some(i => i.removed && m.text.includes(i.text)) && m.text.trim().length >= 2 &&
        !/隐私|保密|不外发|别保存|临时|这次|本次|今天/.test(m.text) &&
        identify(m.text).every(i => i.id === company))
      .map(m => ({title:c.title, text:m.text.trim().slice(0,180)})))
    .filter((h,i,all) => all.findIndex(a => a.text === h.text) === i).slice(0,48);
  const result = await request<Answer>(
    'demo/answer',
    {
      ...context,
      history: history.map(h => h.text),
      text,
      company,
      kind: 'ask',
      recent,
      asOf: req.asOf,
    } satisfies SmartInput,
    signal,
  );
  if (signal?.aborted || !result.answer || !Array.isArray(result.refs)) throw Error();
  const citations = result.refs.map((r) => ({
    citation_id: 'C' + r.index,
    source_kind: 'source_evidence' as const,
    company_id: company!,
    source_id: r.id,
    anchor: r.id + '-p' + r.page,
    source_title: r.title,
    segment_title: 'PDF 第 ' + r.page + ' 页',
    excerpt: r.excerpt,
  }));
  const refs = result.refs
    .map((r) => '[C' + r.index + '] ' + r.title + ' · PDF 第 ' + r.page + ' 页')
    .join('\n');
  const id = crypto.randomUUID(),
    timestamp = new Date().toTimeString().slice(0, 5);
  const answer = result.answer + (refs ? '\n\n' + refs : '');
  book.suggestions = result.suggestions
    .filter((s) => !book.dismissed?.includes(s.text))
    .map((s) => ({ ...s, source: req.personalSessionId ? '对话 ' + req.personalSessionId + '\n' + text : text }));
  return {
    user_message: { role: 'user', id: id + '-u', text, timestamp },
    assistant_message: {
      role: 'assistant',
      id: id + '-a',
      memoryContext: [
        '岗位 · ' + template(person).role,
        ...context.tags.map(t => '长期记忆 · ' + t.text),
        ...(result.recalled ?? []).flatMap(i => history[i] ?
          ['历史提问 · ' + history[i]!.title + '｜' + history[i]!.text] : []),
        ...(result.recallUnavailable ? ['本机向量服务不可用，本次未检索历史会话'] : []),
      ],
      timestamp,
      text: 'DeepSeek · ' + template(person).role + '\n' + answer,
      citations,
      ...(company ? { answer_kind: 'source_evidence' as const } : {}),
    },
    detected_company_ids: company ? [company] : [],
    focus_company_id: company,
    suggested_panel_tab: 'profile',
    highlighted_memory_ids: result.refs.map((r) => r.id),
  };
}

// Only committed client mutations may produce a success message.
export async function memoryTurn(person: Person, book: PersonalBook, req: AgentTurnRequest,
  allowModel:boolean, signal?:AbortSignal): Promise<TurnExecutionResult> {
  const text = req.text.trim();
  const source = req.personalSessionId ? '对话 ' + req.personalSessionId + '\n' + text : text;
  const localAnswer = () => memoryCommand(book,text,req.personalSessionId);
  const exactRemoval = simpleRemoval.test(text);
  const exactAdd = preferenceParts(text).length > 1 ||
    /^(?:以后|今后)(?:回答)?默认(?:用)?(?:表格|列表|详细回答|简洁回答|分点回答)$/.test(text);
  const literal = /^记住[，, ]*我(?:重点|主要)?关注/.test(text) ||
    /^(忘记|取消关注|不再关注)/.test(text) && memories(book).some(i=>text.endsWith(i.text));
  let answer: string | undefined;
  if (exactRemoval || exactAdd || literal) {
    answer = localAnswer();
  } else if (!allowModel && /移除|删除|取消|去掉|撤销|清除|删掉|忘记/.test(text)) {
    answer = '未修改长期记忆。请在「我的记忆」中编辑或移除目标条目。';
  } else if (!allowModel) {
    answer = localAnswer();
  } else {
    const decision = await planMemory(person,book,text,signal);
    if (signal?.aborted) throw Error('Cancelled');
    answer = applyDecision(book,text,source,decision,message => window.confirm(message));
  }
  const id = crypto.randomUUID(), timestamp = new Date().toTimeString().slice(0,5);
  return {
    user_message:{role:'user',text,id:id+'-u',timestamp},
    assistant_message:{role:'assistant',text:answer || '没有修改长期记忆，请在「我的记忆」中编辑。',id:id+'-a',timestamp},
    detected_company_ids:[],focus_company_id:null,suggested_panel_tab:'profile',highlighted_memory_ids:[],
  };
}
