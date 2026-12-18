import { publicPages } from './public-library.js';
import { identify, disclosureAnswer } from '../../../src/user/disclosures.js';
import { continueChat, type PersonalBook } from './personal-history.js';
import { suggest, topics, formats } from '../../../src/user/preferences.js';
import { memoryCommand, memorySummary } from './long-term.js';
import { active, template, type Person } from '../../../src/user/memory.js';
import { VERIFICATION_LABELS } from './taxonomy.js';
import { demoMemoryClient as client } from './demo-memory-client.js';
import type { AgentTurnRequest, TurnExecutionResult } from './chat-types.js';

export function personalTurn(
  person: Person,
  b: PersonalBook,
  request: AgentTurnRequest,
): TurnExecutionResult | undefined {
  const { text, asOf } = request;
  // Single-character company aliases can match ordinary words such as 清单.
  const ids = publicPages.length
    ? identify(text).map((c) => c.id)
    : client
        .listCompanies()
        .filter((c) => text.includes(c.name) || text.includes(c.company_id) || text.includes(c.code))
        .map((c) => c.company_id);
  const company = ids.length === 1 ? ids[0] : undefined;
  const role = template(person);
  const reply = (answer: string): TurnExecutionResult => {
    const id = crypto.randomUUID(),
      timestamp = new Date().toTimeString().slice(0, 5);
    return {
      user_message: { id: 'u-' + id, role: 'user', text, timestamp },
      assistant_message: { id: 'a-' + id, role: 'assistant', text: answer, timestamp },
      detected_company_ids: ids,
      focus_company_id: company ?? null,
      suggested_panel_tab: 'profile',
      highlighted_memory_ids: [],
    };
  };
  if (
    /^(请|帮我)?(看看|查看|展示|显示|总结一下)?(我的)?(用户摘要|记忆摘要|用户画像|画像|你对我的了解|你对我了解多少|你记得我什么)[？?。]*$/.test(
      text.trim(),
    )
  )
    return reply(memorySummary(person, b));
  const chat = b.chats?.find((s) => s.id === request.personalSessionId);
  const inHistory = chat && !ids.length && !/其他用户|别人的|其他人的/.test(text);
  if (
    inHistory &&
    /^(请|帮我|请帮我)?(继续上次|继续之前|接着)/.test(
      text.trim(),
    )
  ) {
    const answer = continueChat(b, chat, text);
    if (answer) return reply(answer);
  }
  const response = memoryCommand(b, text, request.personalSessionId);
  if (response) return reply(response);
  if (publicPages.length) {
    if (ids.length > 1) return reply('请一次指定一家企业，以便核对原文。');
    const target = company ?? request.sessionCompanyIds.at(-1);
    if (target && client.listCompanies().some((c) => c.company_id === target)) {
      const { hits, answer } = disclosureAnswer(publicPages, target, text, person, b, asOf);
      const turn = reply(answer);
      turn.focus_company_id = target;
      turn.detected_company_ids = [target];
      turn.highlighted_memory_ids = hits.map((p) => p.id);
      turn.assistant_message.answer_kind = hits.length ? 'source_evidence' : 'memory_gap';
      turn.assistant_message.citations = hits.map((p, i) => ({
        citation_id: 'C' + (i + 1),
        company_id: target,
        source_id: p.id,
        source_kind: 'source_evidence',
        source_title: p.title,
        segment_title: 'PDF 第 ' + p.page + ' 页',
        anchor: p.id + '-p' + p.page,
        excerpt: p.excerpt,
      }));
      return turn;
    }
    if (inHistory) {
      const history = continueChat(b, chat, text);
      if (history) return reply(history);
    }
    return reply(
      '请选择一家企业：旭阳新材、广道数字、华鲁恒升或宁波方正。也可以告诉我你想记住什么。',
    );
  }
  if (inHistory) {
    const answer = continueChat(b, chat, text);
    if (answer) return reply(answer);
  }
  if (ids.length > 1) return;
  const id = company ?? request.sessionCompanyIds.at(-1);
  if (!id) {
    if (
      !person.conversation_history.length &&
      /我负责|我主要|我平时|我习惯|我喜欢|我经常|我想了解/.test(text) &&
      suggest(text, b).length
    )
      return reply(
        '我从这句话里找到了可能的工作偏好。请选择希望以后沿用的项目，部门和岗位仍以基础资料为准。',
      );
    return;
  }
  const name = client.getCompany(id).name;
  const question = text.replace(name, '').replace(/[，。？?\s]/g, '');
  const askedFormat = formats.find((f) => question.includes(f) && !/不用|不要/.test(question));
  const queryTopic = topics.filter((t) => question.includes(t)).sort((a, b) => b.length - a.length)[0];
  const focused =
    queryTopic &&
    /查|分析|看看|介绍|如何|多少/.test(question) &&
    !/20\d{2}|历史|争议|仅看|只看|排除|对比|比较|和|以及/.test(question);
  const workflow =
    /^(请|帮我)?生成(岗位清单|工作清单|财务问询清单|技术评审清单|合规核查清单|监管跟踪简报|监管入门清单)$/.test(
      question,
    );
  if (
    !workflow &&
    !focused &&
    !/^(请|帮我|请帮我)?(分析一下|分析|介绍一下|看看|概览|岗位分析)(目前|当前)?(有哪些值得关注的问题|的情况|有哪些问题)?$/.test(
      question,
    )
  )
    return;
  const result = client.searchMemories({
    company_id: id,
    query_text: focused ? queryTopic! : '',
    as_of: asOf,
    category: 'all',
    topic_key: 'all',
    verified_only: false,
    verification_status: 'all',
    lifecycle_status: 'active',
    tracking_status: 'all',
    risk_status: 'all',
    report_period: 'all',
  });
  if (result.status !== 'OK') return reply('没有可用于岗位分析的完整材料，请查看企业档案。');
  const items = active(b);
  const ranked = result.hits
    .map((hit) => {
      const s = hit.current;
      const content = s.title + ' ' + s.keywords.join(' ') + ' ' + s.body;
      const matches = items.filter((i) => i.kind === '关注' && content.includes(i.text));
      const direct = matches.find((i) => s.title.includes(i.text));
      const focus = direct ?? matches[0];
      const manual = focus && !/^\d{4}-|^两次相关提问/.test(focus.source);
      const topic = role.topics.find((w) => content.includes(w));
      const citation = result.citations.find((c) => c.memory_id === hit.memory_id);
      const reason =
        [focus && '关注 · ' + focus.text, topic && '岗位 · ' + topic]
          .filter(Boolean)
          .join(' / ') || '企业资料';
      return {
        hit,
        s,
        citation,
        reason,
        score: (manual ? 12 : 0) + (direct ? 12 : focus ? 6 : 0) + (topic ? 3 : 0),
      };
    })
    .filter((r) => r.citation)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  if (!ranked.length) return reply('缺少可核查的企业来源。');
  const title = name + ' · ' + (workflow ? role.output : role.role + '视角');
  const lines = ranked.map(({ s, reason, hit }, idx) => {
    const flag = VERIFICATION_LABELS[s.verification_status];
    return (
      idx +
      1 +
      '. ' +
      (focused && s.source_refs.length === 1 ? s.body.replace(/\[S\d+\]/g, '') : s.title) +
      '〔' +
      flag +
      '〕 [C' +
      (idx + 1) +
      ']\n' +
      (workflow ? '建议：' + role.action + '。' : '') +
      reason +
      ' · ' +
      hit.memory_id +
      ' v' +
      s.version
    );
  });
  const format =
    askedFormat ??
    items.find((i) => i.kind === '偏好' && /表格|摘要|总结|简洁/.test(i.text))?.text ??
    '';
  const compact = !workflow && /摘要|总结|简洁|先给结论/.test(format);
  const table = !workflow && !compact && format.includes('表格');
  const answer =
    title +
    '\n\n' +
    (compact
      ? lines.map((l) => l.split('\n')[0]).join('\n')
      : table
        ? '核查事项  ｜  推荐依据\n' + lines.map((l) => l.replace('\n', '  ｜  ')).join('\n')
        : lines.join('\n\n'));
  const turn = reply(answer);
  turn.focus_company_id = id;
  turn.detected_company_ids = [id];
  turn.highlighted_memory_ids = ranked.map((r) => r.hit.memory_id);
  Object.assign(turn.assistant_message, {
    answer_kind: 'long_term_memory',
    recalled_memories: ranked.map((r) => r.hit),
    citations: ranked.map((r, i) => ({ ...r.citation, company_id: id, citation_id: 'C' + (i + 1) })),
  });
  return turn;
}
