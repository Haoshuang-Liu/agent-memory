import type { Book, Person } from '../../../src/user/memory.js';
import type { ChatSessionView, TurnExecutionResult } from './chat-types.js';

export type PersonalBook = Book & {
  aiSummary?: { text: string };
  suggestions?: import('../../../src/user/preferences.js').Suggestion[];
  dismissed?: string[];
  chats?: ChatSessionView[];
  lastChat?: string;
};
const titles: Record<string, string> = {
  sess_001: '旭阳新材 · 首轮问询与客户集中度',
  sess_002: '旭阳新材 · 二轮问询与产品毛利率',
  sess_003: '旭阳新材 · 审议结果与运输费用',
  sess_004: '旭阳新材 · IPO 复盘与行业清单',
  sess_005: '向量数据库选型调研',
  sess_006: '企业记忆系统 · 数据安全与权限',
  sess_007: '上线压测与异常降级',
  sess_008: '用户记忆模块 · 隐私与技术对接',
  sess_009: '自律监管措施与复核程序',
  sess_010: '信披违规 · 警示函法律审核',
  sess_011: '融资保证金调整合规审查',
  sess_012: '做市商管理细则修订审查',
  sess_013: '两融交易与尾盘异常监测',
  sess_014: '广道数字 · 摘牌与后续安排',
  sess_015: '券商执业质量评价',
  sess_016: '程序化交易月度监测',
};

export function historyFor(person: Person, book: PersonalBook): ChatSessionView[] {
  const companies: Record<string, string> = {
    sess_001: 'C001',
    sess_002: 'C001',
    sess_003: 'C001',
    sess_004: 'C001',
    sess_014: 'C002',
  };
  const samples: ChatSessionView[] = [...person.conversation_history]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((s) => ({
      id: s.session_id,
      title: titles[s.session_id] ?? s.dialogues[0]?.content.slice(0, 22) ?? '历史会话',
      updated_at: s.date,
      mentioned_company_ids: companies[s.session_id] ? [companies[s.session_id]!] : [],
      messages: s.dialogues.map((d, n) => ({
        id: s.session_id + '-' + n,
        role: d.role === 'user' ? 'user' : 'assistant',
        timestamp: s.date,
        text: d.content,
      })),
    }));
  // Refresh only untouched, auto-derived source snippets. Preserve personal edits.
  for (const item of book.items) {
    if (item.version !== 1 || !/^\d{4}-/.test(item.source)) continue;
    const session = person.conversation_history.find((s) =>
      item.source.startsWith(s.date + ' · ' + s.session_id + '\n'),
    );
    if (!session || !companies[session.session_id]) continue;
    const match = session.dialogues.find((d) => d.role === 'user' && d.content.includes(item.text));
    if (match) item.source = session.date + ' · ' + session.session_id + '\n' + match.content;
  }
  if (!book.chats) return samples;
  // Refresh bundled examples without dropping manually added turns or personal notes.
  return book.chats.map((chat) => {
    const sample = samples.find((s) => s.id === chat.id);
    if (chat.deferred || !sample || !companies[chat.id] || chat.title === sample.title) return chat;
    const tail = chat.messages.filter((m) => !m.id.startsWith(chat.id + '-'));
    return {
      ...chat,
      title: sample.title,
      mentioned_company_ids: [
        ...new Set([...sample.mentioned_company_ids, ...chat.mentioned_company_ids]),
      ],
      messages: [
        ...sample.messages,
        ...tail.map((m, index) => {
          if (m.role !== 'assistant' || !/^历史记录摘录|^会话回顾/.test(m.text)) return m;
          const question = tail[index - 1]?.text;
          const refreshed = question && continueChat(book, sample, question);
          return { ...m, text: refreshed || '样例材料已更新，请重新查询。' };
        }),
      ],
    };
  });
}

// Persist complete pairs before the visual reply animation. Never snapshot the company library.
export function appendTurn(
  book: PersonalBook,
  chatId: string,
  turn: TurnExecutionResult,
  title?: string,
) {
  const chats = book.chats ?? [];
  const prior = chats.find((s) => s.id === chatId);
  const messages = [...(prior?.messages ?? [])];
  for (const { text, role, timestamp, citations, memoryContext, metrics, answerFiles, answerSummary, answer_kind } of [
    turn.user_message,
    turn.assistant_message,
  ])
    messages.push({ id: crypto.randomUUID(), text, role, timestamp, citations, memoryContext, metrics, answerFiles, answerSummary, answer_kind });
  book.chats = [
    {
      id: chatId,
      title: prior?.title ?? title ?? turn.user_message.text.slice(0, 22),
      updated_at: new Date().toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      mentioned_company_ids: [
        ...new Set([...(prior?.mentioned_company_ids ?? []), ...turn.detected_company_ids]),
      ],
      messages,
    },
    ...chats.filter((s) => s.id !== chatId),
  ];
  book.lastChat = chatId;
}

const meta =
  /^(请|帮我|请帮我)?(继续|接着|上次|之前|刚才|总结|回顾|梳理|把上|把这|将上|整理|下一步|还有哪些)/;
export function continueChat(book: Book, chat: ChatSessionView, text: string): string | undefined {
  const q = text.trim();
  const recap =
    meta.test(q) &&
    /继续|接着|回顾|总结|进度|聊|讨论|说了|安排|重点|要点|下一步|之前|刚才|清单|对话|上次/.test(q);
  const pairs = chat.messages.flatMap((m, i) => {
    if (m.role !== 'user') return [];
    const next = chat.messages[i + 1];
    if (
      next?.text.startsWith('会话回顾') ||
      next?.text.startsWith('已从本次对话') ||
      next?.text.startsWith('历史记录摘录')
    )
      return [];
    return [{ ask: m.text, answer: next?.role === 'assistant' ? next.text : '' }];
  });
  const last = pairs.at(-1);
  if (!last) return;
  if (recap) {
    const points = pairs
      .slice(-3)
      .map((p, i) => i + 1 + '. ' + p.ask)
      .join('\n');
    return (
      '会话回顾 · ' +
      chat.title +
      '\n' +
      points +
      '\n\n上次回复摘录（仅供回顾，未核验执行结果）\n' +
      last.answer.slice(0, 260) +
      '\n\n可以继续追问这次对话中的内容。'
    );
  }
  if (
    !chat.id.startsWith('sess_') ||
    chat.mentioned_company_ids.length > 1 ||
    /^(请|帮我)?(分析|介绍|生成|看看|概览)/.test(q) ||
    /^(记住|忘记|我的|待办|个人笔记|工作笔记|以后|新增待办)/.test(q)
  )
    return;
  const terms =
    q
      .replace(
        /请问|之前|这家|公司|多少|一下|帮我|什么|如何|哪些|情况|现在|继续|上次|还有|有没有|能否|我们|那个|这个/g,
        ' ',
      )
      .match(/[\p{L}\d]{2,}/gu) ?? [];
  const tokens = new Set(
    terms.flatMap((t) => Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2))),
  );
  const hit = pairs
    .map((p) => ({ ...p, score: [...tokens].filter((w) => (p.ask + p.answer).includes(w)).length }))
    .sort((a, b) => b.score - a.score)[0];
  if (hit?.score)
    return (
      '历史记录摘录 · ' +
      chat.title +
      '（未核验最新状态）\n原问题：' +
      hit.ask +
      '\n当时的回复：' +
      hit.answer
    );
  if (chat.mentioned_company_ids.length) return;
  return '本次会话中没有找到相关记录。可输入「继续上次的工作」回顾要点，或指定企业全名查询企业档案。';
}
