import { active, type Book, type Person } from './memory.js';

// Count distinct sessions, not repeated mentions or assistant responses.
const themes: [string, RegExp][] = [
  ['IPO 财务审核', /IPO|招股|首轮问询|二轮问询|上会/],
  ['收入确认与截止性核查', /收入确认|截止性|收入增长/],
  ['客户集中度', /客户集中度|前五大客户/],
  ['企业记忆系统建设', /企业记忆系统|用户级记忆/],
  ['数据安全与权限管理', /数据隔离|数据安全|权限管控|数据不出域|隐私数据/],
  ['规则与通知的合法性审查', /上位法|合法性审查|通知.*合规风险/],
  ['监管措施与法律程序', /监管措施|警示函|行政复议|裁量/],
  ['交易异常监测', /异常波动|异常拉升|异常高/],
  ['程序化交易监管', /程序化交易/],
  ['证券公司执业评价', /执业质量评价/],
  ['财务数据分析', /财务|营收|毛利率|现金流/],
];

function concise(value: string, limit = 50) {
  const text = value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[。！？]+$/, '');
  return text.length > limit ? text.slice(0, limit) + '…' : text;
}

export function summarize(person: Person, book: Book) {
  const info = person.basic_info;
  const items = active(book);
  const hidden = book.items.filter((i) => i.removed && i.kind === '关注').map((i) => i.text);
  const chats = (book as Book & {chats?: {messages:{role:string;text:string}[]}[]}).chats;
  const history = chats?.map(c => c.messages.filter(m => m.role === 'user' &&
    !/笔记|待办|忘记|取消关注|不再关注|不要保存|删除记忆|我的画像|用户摘要/.test(m.text))
    .map(m => m.text).join('\n')).filter(Boolean) ?? person.conversation_history.map((s) =>
    s.dialogues
      .filter((d) => d.role === 'user')
      .map((d) => d.content)
      .join('\n'),
  );
  const topics = themes
    .map(([name, pattern]) => ({
      name,
      count: history.filter((text) => pattern.test(text)).length,
    }))
    .filter((t) => t.count && !hidden.some((w) => t.name.includes(w)))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const focus = items
    .filter((i) => i.kind === '关注')
    .slice(0, 4)
    .map((i) => concise(i.text, 18));
  const preferences = items.filter((i) => i.kind === '偏好');
  const primary =
    preferences
      .filter((i) => i.version > 1 || !/^\d{4}-/.test(i.source))
      .sort(
        (a, b) => book.log.findIndex((l) => l.id === a.id) - book.log.findIndex((l) => l.id === b.id),
      )[0] ??
    preferences.find((i) => i.source.includes('记住')) ??
    preferences[0];
  const task = items.find((i) => i.kind === '待办' && i.state !== '已完成');
  const sentences = [
    '你在' +
      info.department +
      '工作，担任' +
      info.position.replace('监管组 ', '监管组的').replace(/ +/g, '') +
      (info.education ? '，拥有' + info.education + '学位。' : '。'),
  ];
  if (topics.length) {
    const frequent = topics.filter((t) => t.count >= 2);
    sentences.push(
      (frequent.length ? '你在多次对话中讨论过' : '你曾讨论过') +
        (frequent.length ? frequent : topics).map((t) => t.name).join('、') +
        '。',
    );
  } else if (!history.length && !focus.length && !primary) {
    sentences.push('目前还没有足够的对话来判断你的个人偏好。岗位默认关注点仅供参考。');
  }
  if (focus.length) sentences.push('你目前关注' + focus.join('、') + '。');
  if (primary) {
    const value = concise(primary.text.replace(/^(记住[，, ]*|以后|今后)+/, ''));
    sentences.push(
      '你希望' +
        value
          .replace(/^我负责的IPO项目[，,]/, '审核 IPO 项目时，')
          .replace('优先给我看', '优先看')
          .replace('不用先输出全文内容', '不必先展示全文') +
        '。',
    );
  }
  if (task)
    sentences.push('待办事项包括「' + concise(task.text.replace(/^(待办[：:]|以后)/, ''), 36) + '」。');
  return sentences.join('');
}
