import { active, template, type Person, type Book } from './memory.js';
import { topics } from './preferences.js';
export const issuers = [
  {
    id: 'C001',
    name: '旭阳新材',
    code: '874421',
    exchange: '北交所',
    aliases: ['内蒙古旭阳新材料'],
    focus: ['审议结果', '业绩增长可持续性', '前五大客户'],
  },
  {
    id: 'C002',
    name: '广道数字',
    code: '920680',
    exchange: '北交所',
    aliases: ['839680', '广道高新', '广道退'],
    focus: ['摘牌', '行政处罚', '会计差错'],
  },
  {
    id: 'C003',
    name: '华鲁恒升',
    code: '600426',
    exchange: '上交所',
    aliases: [],
    focus: ['二元酸', '投产', '现金流'],
  },
  {
    id: 'C004',
    name: '宁波方正',
    code: '300998',
    exchange: '深交所',
    aliases: [],
    focus: ['终止', '重组', '业绩承诺'],
  },
];
export type DisclosurePage = {
  id: string;
  company_id: string;
  title: string;
  published_at: string;
  page: number;
  body: string;
};
export function identify(text: string) {
  return issuers.filter((c) => [c.id, c.name, c.code, ...c.aliases].some((t) => text.includes(t)));
}
const words = [
  ...topics,
  '前五大客户',
  '审议结果',
  '审议意见',
  '业绩增长',
  '运输费用',
  '应收账款',
  '现金流量',
  '营业收入',
  '净利润',
  '扣非',
  '问询',
  '第二轮',
  '第一轮',
  '会计差错',
  '处罚',
  '摘牌',
  '退市',
  '终止上市',
  '二元酸',
  '投产',
  '重组',
  '终止',
  '业绩承诺',
  '骏鹏通信',
  '铝粉',
  '安全生产',
  '持续性',
  '主营业务',
];
export const clean = (body: string) =>
  body
    .replace(/!\[[^\]]*\]\([^)]*\)|<!--.*?-->|<[^>]+>|\*\*/gs, ' ')
    .replace(/\s+/g, ' ')
    .trim();
export function searchDisclosures(
  pages: DisclosurePage[],
  company: string,
  text: string,
  person: Person,
  book: Book,
  asOf: string | null = null,
) {
  const issuer = issuers.find((i) => i.id === company);
  if (!issuer) return [];
  const normalized = text
    .replace(/客户集中度|前五名客户/g, '前五大客户')
    .replace(/上会|上市委/g, '审议结果')
    .replace(/营收/g, '营业收入')
    .replace(/首轮/g, '第一轮')
    .replace(/(?<!第)二轮问询/g, '第二轮问询');
  const years = normalized.match(/20\d{2}/g) ?? [];
  const explicit = [...new Set(words.filter((w) => normalized.includes(w)))].sort(
    (a, b) => b.length - a.length,
  );
  const focus = active(book)
    .filter((i) => i.kind === '关注')
    .map((i) => i.text);
  const defaults = template(person)?.topics ?? [];
  const terms = explicit.length ? explicit : [...focus, ...defaults, ...issuer.focus];
  const results = [];
  for (const page of pages) {
    if (page.company_id !== company || (asOf && page.published_at > asOf.slice(0, 10))) continue;
    const body = clean(page.body);
    if (!body || /^(目 录|目录)/.test(body)) continue;
    const all = page.title + ' ' + body;
    if (years.length && !years.some((y) => all.includes(y))) continue;
    const matched = terms.filter((t) => all.includes(t));
    if (!matched.length) continue;
    const keyword = matched.find((w) => body.includes(w)) ?? matched[0]!;
    const evidence = explicit.includes('前五大客户')
      ? /前五大客户合计销售收入[^。]{0,135}%/
      : explicit.includes('摘牌')
        ? /20\d{2}\s*年.{0,25}月.{0,12}日[^。]{0,35}摘牌/
        : explicit.includes('终止') && explicit.includes('重组')
          ? /未能.{0,35}达成一致|终止.{0,12}原因/
          : explicit.includes('投产')
            ? /进入试生产|正式投产/
            : undefined;
    const found = evidence?.exec(body);
    const position = found?.index ?? body.indexOf(keyword);
    const score =
      (found ? 30 : 0) +
      matched.reduce((n, t) => n + (body.includes(t) ? 5 : 0) + (page.title.includes(t) ? 9 : 0), 0) +
      (focus.some((w) => body.includes(w)) ? (explicit.length ? 1 : 18) : 0) +
      (defaults.some((w) => body.includes(w)) ? (explicit.length ? 0 : 7) : 0) +
      (body.includes('分别为') ? 1 : 0) -
      (body.includes('......') ? 8 : 0);
    const start = Math.max(0, position - 48);
    const excerpt =
      (start ? '…' : '') + body.slice(start, start + 235) + (body.length > start + 235 ? '…' : '');
    results.push({ ...page, excerpt, score, keyword });
  }
  const docs = new Set<string>();
  return results
    .sort((a, b) => b.score - a.score || b.published_at.localeCompare(a.published_at) || a.page - b.page)
    .filter((r) => {
      if (docs.has(r.id)) return false;
      docs.add(r.id);
      return true;
    })
    .slice(0, 3);
}
export function disclosureAnswer(
  pages: DisclosurePage[],
  company: string,
  text: string,
  person: Person,
  book: Book,
  asOf: string | null = null,
) {
  const hits = searchDisclosures(pages, company, text, person, book, asOf);
  const issuer = issuers.find((c) => c.id === company)!;
  const workflow = /清单|简报/.test(text);
  const role = template(person);
  const answer = hits.length
    ? issuer.name +
      ' · ' +
      (role?.role ?? '个人') +
      '视角 · 披露原文摘录\n\n' +
      hits
        .map(
          (p, i) =>
            '[C' +
            (i + 1) +
            '] ' +
            p.title +
            ' · ' +
            p.published_at +
            ' · PDF 第 ' +
            p.page +
            ' 页\n' +
            p.excerpt +
            (workflow ? '\n核查建议：' + (role?.action ?? '核查原文及披露日期') : ''),
        )
        .join('\n\n')
    : '当前范围没有匹配的原文，请补充具体主题。';
  return { hits, answer };
}
