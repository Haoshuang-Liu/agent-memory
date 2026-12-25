export const templates = [
  ...['办公室综合','人力资源','预算管理'].map((role,i)=>({
    match:new RegExp(role+'岗'),role,topics:[['公告','流程'],['培训','人才'],['预算','费用']][i]!,
    output:'工作清单',action:'核对适用范围、依据与执行时间',
  })),
  {
    match: /财务审核/,
    role: '财务审核',
    topics: ['客户集中度', '收入确认', '毛利率'],
    output: '财务问询清单',
    action: '核对披露口径、期间变化和支持凭证',
  },
  {
    match: /科技研发/,
    role: '信息科技',
    topics: ['配方技术', '技术服务', '材料认证'],
    output: '技术评审清单',
    action: '核验技术指标、验证方法和适用边界',
  },
  {
    match: /合规审查/,
    role: '法律合规',
    topics: ['问询函', '澄清', '延期回复'],
    output: '合规核查清单',
    action: '核对披露时间、程序及前后表述的一致性',
  },
  {
    match: /交易监控/,
    role: '交易监管',
    topics: ['传闻', '募投', '风险观察'],
    output: '监管跟踪简报',
    action: '跟踪后续公告，核对事件时间及市场反应',
  },
  {
    match: /上市公司信披监管/,
    role: '上市公司信披监管',
    topics: ['定期报告', '信息披露', '关联交易'],
    output: '信息披露核查清单',
    action: '核对披露时点、前后公告的一致性及差异说明',
  },
  {
    match: /监管员/,
    role: '上市公司监管',
    topics: ['主营业务', '产品', '行业'],
    output: '监管入门清单',
    action: '梳理业务背景，标记需要补充的资料',
  },
];
export type Person = {
  user_id: string;
  basic_info: { company?: string; line?: string; position: string; department: string; education: string; certification: string[] };
  conversation_history: {
    session_id: string;
    date: string;
    dialogues: { role: string; content: string }[];
  }[];
};
export type Entry = {
  id: string;
  kind: '关注' | '偏好' | '待办' | '笔记' | '成果';
  text: string;
  source: string;
  company: string;
  state: '待处理' | '进行中' | '已完成';
  version: number;
  removed: boolean;
};
export type Book = {
  seen?: Record<string, string>;
  items: Entry[];
  log: { time: string; action: string; id: string; version: number }[];
};
export const template = (p: Person) => templates.find((t) => t.match.test(p.basic_info.position))!;
export const active = (book: Book) => book.items.filter((i) => !i.removed);
export function record(b: Book, item: Entry, action: string) {
  b.log.unshift({ time: new Date().toISOString(), action, id: item.id, version: item.version });
}
export function change(
  b: Book,
  i: Entry,
  patch: Partial<Pick<Entry, 'text' | 'state' | 'removed' | 'source'>>,
) {
  if (i.removed || patch.text?.trim() === '') return;
  Object.assign(i, patch);
  i.version++;
  record(b, i, i.removed ? '移除' : patch.state ? '进度更新' : '修订');
}
export function add(b: Book, kind: Entry['kind'], text: string, source: string, company = '') {
  const prior = active(b).find((i) => i.kind === kind && i.text === text && i.company === company);
  if (prior) return prior;
  const item: Entry = {
    id: 'U' + String(b.items.length + 1).padStart(3, '0'),
    kind,
    text,
    source,
    company,
    state: '待处理',
    version: 1,
    removed: false,
  };
  b.items.unshift(item);
  record(b, item, '新增');
  return item;
}
export const dictionary = [
  '收入确认',
  '客户集中度',
  '研发费用资本化',
  '截止性',
  '同行业对标',
  '数据隔离',
  '权限管控',
  '数据不出域',
  '全链路可审计',
  '程序合规性',
  '裁量尺度',
  '上位法',
  '程序化交易',
  '策略类型分布',
  '异常波动',
  '商誉减值',
  '关联交易',
  '应收账款',
  '回款风险',
  '毛利率',
  '募投',
  '问询函',
  '存货',
  '现金流',
];
export function initialize(p: Person): Book {
  const b: Book = { items: [], log: [], seen: {} };
  const occurrences = new Map<string, Set<string>>();
  for (const s of p.conversation_history)
    for (const d of s.dialogues) {
      if (d.role !== 'user') continue;
      const source = s.date + ' · ' + s.session_id + '\n' + d.content;
      for (const word of dictionary.filter((w) => d.content.includes(w))) {
        const sessions = occurrences.get(word) ?? new Set<string>();
        sessions.add(s.session_id);
        occurrences.set(word, sessions);
        if (sessions.size >= 2 || /记住|以后/.test(d.content)) add(b, '关注', word, source);
      }
      if (/以后/.test(d.content))
        add(
          b,
          /每个月/.test(d.content) ? '待办' : '偏好',
          '以后' + d.content.split('以后').at(-1),
          source,
        );
    }
  if (p.user_id === 'user_audit_fin_001')
    add(
      b,
      '待办',
      '复核旭阳新材前五大客户集中度口径',
      '招股说明书（申报稿） · C001_doc_001 / PDF 190',
      'C001',
    );
  return b;
}
export function conflictingPreference(b: Book, text: string) {
  const groups = [/表格|列表|分点|段落/, /先.{0,2}结论|先.{0,2}依据/, /简洁|精简|详细|详尽/];
  const group = groups.find(g => g.test(text));
  return group && active(b).find(i => i.kind === '偏好' && group.test(i.text) &&
    groups.filter(g => g.test(i.text)).length === 1);
}
export function command(b: Book, raw: string, company = ''): string | undefined {
  const t = raw.trim();
  if (/不要记住|别记住|不必记住|无需记住|不要保存|不用记住/.test(t)) return '未加入长期偏好。';
  if (/这次|这一次|仅本次|本次|临时|今天/.test(t) && /记住|我偏好|我主要关注|我重点关注/.test(t))
    return '仅本次使用，不加入长期偏好。';
  const tasks = active(b).filter(
    (i) => i.kind === '待办' && i.state !== '已完成' && (!company || i.company === company),
  );
  if (/其他用户|别人的|其他人的/.test(t) && /记忆|待办|笔记|画像/.test(t))
    return '只能查看当前演示账号的个人记忆。';
  if (!/[?？]|是否|有没有|了吗|未完成/.test(t) && /(已完成|核查完毕|审核结束|办结)/.test(t)) {
    const selected = tasks.filter((i) => t.includes(i.id));
    const task =
      selected.length === 1
        ? selected[0]
        : !/[Uu]\d+/.test(t) && tasks.length === 1 && company
          ? tasks[0]
          : undefined;
    if (task) {
      change(b, task, { state: '已完成' });
      return '已完成 ' + task.id + ' · ' + task.text;
    }
    if (/待办|事项|U\d+/.test(t)) return '请在「我的记忆」中核对待办编号。';
  }
  if (/未完成|没有完成|还有什么工作|我的待办|继续上次|上次.*进度/.test(t))
    return tasks.length
      ? '尚未完成的工作\n' + tasks.map((i) => i.id + ' · ' + i.state + ' · ' + i.text).join('\n')
      : '当前范围没有未完成的待办。';
  if (/我的画像|我的偏好|我关注什么/.test(t))
    return (
      active(b)
        .filter((i) => ['偏好', '关注'].includes(i.kind))
        .map((i) => i.text)
        .join('、') || '暂无个人偏好。'
    );
  if (
    /^(今天|这次|这一次|仅本次|本次|临时)/.test(t) &&
    /展示|回答|用|关注/.test(t) &&
    !/查|分析|看看|介绍|如何|多少|解释|说明|比较|对比|总结|梳理|写一|为什么|什么|怎么|？|\?/.test(t)
  )
    return '本轮格式要求没有写入长期记忆。';
  if (/忘记|不再关注|不用.*关注|取消关注|不再重点关注/.test(t)) {
    const hits = active(b).filter((i) => ['偏好', '关注'].includes(i.kind) && t.includes(i.text));
    hits.forEach((i) => change(b, i, { removed: true }));
    return hits.length
      ? '已移除：' + hits.map((i) => i.text).join('、')
      : '没有精确匹配的偏好，请在「我的记忆」中选择。';
  }
  if (/^(个人笔记|我的笔记|工作笔记)[：:]/.test(t)) {
    const note = t.slice(5).trim();
    return note ? '已保存个人笔记 ' + add(b, '笔记', note, t, company).id : '请补充笔记内容。';
  }
  if (
    /^(新增待办|待办[：:]|我近期正在跟进)|(?:记一下|记住|帮我记录|记录一下).*(待办|跟进|需要|核查|提醒)/.test(
      t,
    )
  ) {
    const task = add(
      b,
      '待办',
      t.replace(/^(帮我)?(记一下|记住|新增待办|待办|记录一下)[，：: ]*/, '') || t,
      t,
      company,
    );
    return '已加入个人待办 ' + task.id + ' · ' + task.text + '\n可在新对话中问「我的待办」。';
  }
  if (
    /记住|以后|今后|我偏好|我重点关注|我优先关注|我更关注|我主要关注|我的偏好|记一下.*关注|记录一下.*关注/.test(
      t,
    )
  ) {
    if (/记住.*(岗位|我是|我负责)/.test(t) && !t.includes('关注'))
      return '岗位信息来自演示账号，暂不支持修改身份。';
    const focus = t.match(/关注(?:的是|的是：|点是)?[：: ]*([^，。！？]+)/)?.[1];
    if (focus) {
      const words = focus
        .split(/、|以及|和|与/)
        .map((w) => w.trim())
        .filter(Boolean);
      words.forEach((w) => add(b, '关注', w, t));
      return '已记住关注方向：' + words.join('、') + '。下次分析企业时会优先展示匹配材料。';
    }
    if (/默认|优先|偏好|习惯|展示|回答|输出|表格|摘要|总结/.test(t)) {
      const old = conflictingPreference(b,t);
      if (old) {
        const before = old.text;
        change(b, old, { text: t, source: t });
        return '已更新个人偏好：' + before + ' → ' + t;
      }
      else add(b, '偏好', t, t);
      return '已更新个人偏好：' + t;
    }
    if (/记住/.test(t)) return '请明确记忆类型，例如「记住我关注客户集中度」或「个人笔记：…」。';
  }
  if (/^(帮我)?记一下|^记录一下.*(我的|个人|偏好|习惯)/.test(t))
    return '请以「待办：」或「个人笔记：」指定保存位置。';
}

// Only learn repeated research topics from user questions. Explicit removals win.
export function observe(b: Book, text: string): boolean {
  if (
    !/查|分析|了解|如何|情况|多少|[？?]/.test(text) ||
    /今天|这次|本次|临时|不用|不要|不再|忽略|记住|记一下|记录|忘记|个人/.test(text)
  )
    return false;
  const seen = (b.seen ??= {});
  let dirty = false;
  for (const word of dictionary) {
    if (!text.includes(word) || b.items.some((i) => i.kind === '关注' && i.text === word)) continue;
    if (!seen[word]) {
      seen[word] = text;
      dirty = true;
    } else if (seen[word] !== text) {
      add(b, '关注', word, '两次相关提问 · 规则推断\n' + seen[word] + '\n' + text);
      delete seen[word];
      dirty = true;
    }
  }
  return dirty;
}
