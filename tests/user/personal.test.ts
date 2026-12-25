import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { initialize, active, observe, command, template, type Person } from '../../src/user/memory.js';
import { personalTurn } from '../../web/src/services/personal-demo.js';
const users: Person[] = JSON.parse(readFileSync('user_data/userdata.json', 'utf8')).users;
const ask = (text: string) => ({ text, asOf: null, sessionCompanyIds: [] });
describe('personal demo', () => {
  it('derives roles without labels and leaves cold start blank', () => {
    expect(users.map((p) => template(p).role)).toEqual([
      '财务审核',
      '信息科技',
      '法律合规',
      '交易监管',
      '上市公司信披监管',
      '办公室综合','人力资源','预算管理',
    ]);
    expect(initialize(users[4]!).items).toHaveLength(0);
  });
  it('handles explicit updates and temporary instructions', () => {
    const b = initialize(users[4]!);
    command(b, '这次用表格展示');
    expect(b.items).toHaveLength(0);
    command(b, '以后默认用表格展示');
    command(b, '以后不用表格了，改用总结');
    expect(active(b)[0]?.version).toBe(2);
    command(b, '记住我关注商誉减值');
    command(b, '以后不用重点关注商誉减值了');
    expect(active(b)).toHaveLength(1);
  });
  it('keeps work personal and tracks completion', () => {
    const a = initialize(users[4]!),
      b = initialize(users[0]!);
    command(a, '待办：核查回款');
    expect(command(a, '我的待办')).toContain('核查回款');
    expect(command(b, '我的待办')).not.toContain('核查回款');
    command(a, 'U001 已完成');
    expect(command(a, '我的待办')).not.toContain('核查回款');
  });
  it('ranks the same company differently, keeping evidence aligned', () => {
    const first = users.map((p) => {
      const answer = personalTurn(p, initialize(p), ask('帮我分析一下旭阳新材'))!.assistant_message;
      expect(answer.citations?.map((c) => c.memory_id)).toEqual(
        answer.recalled_memories?.map((m) => m.memory_id),
      );
      return answer.recalled_memories![0]!.memory_id;
    });
    expect(new Set(first).size).toBeGreaterThanOrEqual(3);
  });
  it('applies new focus and keeps the checklist in chat only', () => {
    const p = users[0]!,
      b = initialize(p);
    personalTurn(p, b, ask('记住，以后我优先关注应收账款和回款风险'));
    const r = personalTurn(p, b, ask('帮我分析一下旭阳新材'))!;
    expect(r.highlighted_memory_ids[0]).toBe('MEM-010');
    const checklist = personalTurn(p, b, ask('生成旭阳新材岗位清单'));
    expect(checklist!.assistant_message.text).toContain('清单');
    expect(b.items.some(i => i.kind === '成果')).toBe(false);
    expect(personalTurn(p, b, ask('旭阳新材2025年营收'))).toBeUndefined();
  });
});

it('learns repeated questions but respects temporary and removed topics', () => {
  const b = initialize(users[4]!);
  observe(b, '今天只查毛利率');
  observe(b, '查毛利率');
  expect(active(b)).toHaveLength(0);
  observe(b, '毛利率是多少？');
  expect(active(b)[0]?.text).toBe('毛利率');
  command(b, '忘记毛利率');
  observe(b, '查看毛利率');
  observe(b, '毛利率如何？');
  expect(active(b)).toHaveLength(0);
});

describe('用户摘要', () => {
  it('combines role, repeated discussions and preferences without writing a new entry', () => {
    const person = users[0]!,
      book = initialize(person);
    const before = structuredClone(book);
    const answer = personalTurn(person, book, ask('我的用户摘要'))!.assistant_message.text;
    for (const expected of ['上市审核中心', 'IPO 财务审核', '优先展示财务异常点', '旭阳新材'])
      expect(answer).toContain(expected);
    expect(book).toEqual(before);
  });
  it('refreshes from current memory and does not infer preferences from a job title', () => {
    const person = users[4]!,
      book = initialize(person);
    const summary = () => personalTurn(person, book, ask('我的画像'))!.assistant_message.text;
    expect(summary()).toContain('还没有足够的对话');
    command(book, '记住我关注商誉减值');
    expect(summary()).toContain('商誉减值');
    command(book, '忘记商誉减值');
    expect(summary()).not.toContain('商誉减值');
    command(book, '待办：核查回款');
    expect(summary()).not.toContain('核查回款');
    command(book, 'U002 已完成');
    expect(summary()).not.toContain('核查回款');
  });
  it('does not learn from assistant statements', () => {
    const person = structuredClone(users[4]!);
    person.conversation_history.push({
      date: '2026-01-01',
      session_id: 'a',
      dialogues: [{ role: 'agent', content: '以后关注客户集中度' }],
    });
    expect(
      personalTurn(person, initialize(person), ask('用户摘要'))!.assistant_message.text,
    ).not.toContain('客户集中度');
  });
});

import { historyFor, appendTurn, type PersonalBook } from '../../web/src/services/personal-history.js';
describe('按账号续聊', () => {
  it('载入所有样例，保留发言顺序，按日期倒序且新员工为空', () => {
    const histories = users.map((p) => historyFor(p, initialize(p)));
    expect(histories.map((h) => h.length)).toEqual([4, 4, 4, 4, 0, 0, 0, 0]);
    expect(histories.flat().flatMap((h) => h.messages)).toHaveLength(88);
    expect(histories[3]![0]!.id).toBe('sess_016');
    expect(histories[0]![0]!.messages[1]!.role).toBe('assistant');
  });
  it('仅从当前会话追问，重载后继续且不新增工作事项', () => {
    const p = users[0]!,
      book: PersonalBook = initialize(p);
    book.chats = historyFor(p, book);
    const id = 'sess_001';
    const follow = (q: string) => personalTurn(p, book, { ...ask(q), personalSessionId: id })!;
    const turn = follow('前五大客户占比是多少？');
    expect(turn.assistant_message.text).toContain('历史记录摘录');
    expect(turn.assistant_message.text).toContain('前五大客户');
    appendTurn(book, id, turn);
    const restored = historyFor(p, structuredClone(book));
    expect(restored[0]?.messages).toHaveLength(8);
    expect(restored[0]?.id).toBe(id);
    expect(restored[1]?.messages).toHaveLength(6);
    expect(follow('继续上次的工作').assistant_message.text).toContain('首轮问询');
    const before = structuredClone(book);
    expect(follow('把上次的要求转为待办').assistant_message.text).toContain('未保存');
    expect(book).toEqual(before);
    expect(follow('帮我分析一下旭阳新材').focus_company_id).toBe('COMP-XUYANG');
  });
});

it('财务与交易历史绑定各自的企业档案', () => {
  const audit = historyFor(users[0]!, initialize(users[0]!));
  const trading = historyFor(users[3]!, initialize(users[3]!)).find((s) => s.id === 'sess_014')!;
  expect(audit.every((s) => s.mentioned_company_ids[0] === 'C001')).toBe(true);
  expect(JSON.stringify(audit)).toContain('16.06%');
  expect(trading.mentioned_company_ids).toEqual(['C002']);
  expect(JSON.stringify(trading)).toContain('2026 年 1 月 5 日');
});
it('升级旧样例时保留追加的个人提问并更新样例摘录', () => {
  const p = users[0]!,
    book: PersonalBook = initialize(p);
  book.chats = historyFor(p, book);
  const old = book.chats.find((s) => s.id === 'sess_001')!;
  old.title = '旧版样例';
  old.mentioned_company_ids = [];
  old.messages.push(
    { id: 'q', role: 'user', text: '前五大客户占比是多少？', timestamp: '10:00' },
    { id: 'a', role: 'assistant', text: '历史记录摘录 · 旧版数据', timestamp: '10:00' },
  );
  const upgraded = historyFor(p, book).find((s) => s.id === old.id)!;
  expect(upgraded.title).toContain('旭阳新材');
  expect(upgraded.messages.at(-2)?.id).toBe('q');
  expect(upgraded.messages.at(-1)?.text).toContain('16.06%');
});

import { initialMemory, memories, memoryCommand, memorySummary, rememberText } from '../../web/src/services/long-term.js';
it('统一记忆支持任意经验、去重、编辑、冲突更新与遗忘', () => {
  const b = initialMemory(users[4]!);
  const input = '审核收入时先核对回款';
  memoryCommand(b,'记住，' + input);
  memoryCommand(b,'记住，' + input);
  expect(memories(b)).toHaveLength(1);
  expect(memoryCommand(b,'我的长期记忆')).toContain(input);
  const first = memories(b)[0]!;
  rememberText(b,'以后用表格',first.source,first);
  expect(first.kind).toBe('偏好');
  memoryCommand(b,'以后默认详细回答');
  memoryCommand(b,'今后默认用列表');
  expect(memories(b).map(i=>i.text)).toEqual(['以后默认详细回答','今后默认用列表']);
  memoryCommand(b,'忘记今后默认用列表');
  expect(memories(b)).toHaveLength(1);
  expect(b.log[0]?.action).toBe('移除');
});
it('保留旧数据但不把独立工作事项纳入当前记忆及摘要', () => {
  const p = users[4]!;
  const b = initialize(p);
  command(b,'个人笔记：旧笔记Q7');
  command(b,'待办：旧记录Q8');
  const copy = structuredClone(b);
  expect(memories(b)).toEqual([]);
  expect(memorySummary(p,b)).not.toMatch(/Q7|Q8/);
  expect(memoryCommand(b,'我的待办')).toContain('未保存');
  expect(b).toEqual(copy);
  expect(initialMemory(users[0]!).items.every(i=>i.kind==='偏好'||i.kind==='关注')).toBe(true);
});
