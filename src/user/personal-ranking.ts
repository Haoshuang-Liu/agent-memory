export type Fragment = {
  file?: string;
  id: number;
  content: string;
  name: string;
  part: number;
  scope: string;
};
function tokens(s: string) {
  return (s.toLowerCase().match(/[a-z0-9]+|[\u3400-\u9fff]+/g) ?? []).flatMap((w) =>
    /^[a-z0-9]/.test(w) || w.length === 1
      ? [w]
      : Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2)),
  );
}
function overlap(a: Set<string>, b: Set<string>) {
  let n = 0;
  for (const t of a) if (b.has(t)) n++;
  return n / Math.max(1, a.size + b.size - n);
}

// Remove entire question phrases before forming bigrams so overlapping filler cannot create accidental matches.
const filler = /为什么|哪些|什么|如何|怎样|怎么|是否|应该|需要|可以|请问|帮我|整理|一份|清单|材料|问题|要求|核查|复核|分析|通常|一下/g;
const concepts = ['关联方','关联交易','客户集中度','收入确认','资金占用','应收账款','现金流','毛利率','单一客户','银行流水','控股股东','预算管理'];
function historyTokens(text: string) {
  const words = tokens(text.replace(filler, ' ')).filter(w => w.length > 1 || /[a-z0-9]/.test(w));
  return words.concat(concepts.filter(c => text.includes(c)));
}

// Choose one optional follow-up locally. Never feed suggestions into the memory writer.
type FollowUp = {
  candidates: unknown[]; question: string; answer: string; recent: string[];
  past: string[]; long: string; topics: readonly string[]; allowed: (q:string)=>boolean;
  summary?: string | undefined;
};
export type FollowUpVectors = (questions:string[], targets:string[])=>Promise<number[][] | null>;

function prepare(options:FollowUp) {
  const terms = (s:string)=>new Set(historyTokens(s.replace(/请|进一步|能否|帮忙/g,' ')));
  const context = terms(options.question+' '+options.answer);
  const asked = [options.question,...options.recent,...options.past].map(terms);
  const recent = options.recent.slice(-3).reverse();
  const interests = [...new Set(options.long.split('\n').filter(Boolean))];
  const topics = options.topics;
  // Leave space for the answer in the worker's 96-token input window.
  const targets = [options.question.slice(0,48)+' '+(options.summary||options.answer).slice(0,120),
    ...recent,...interests,...topics];
  const sets = targets.map(terms);
  const coverage = (q:Set<string>,target:Set<string>) =>
    [...q].filter(w=>target.has(w)).length / Math.max(1,q.size);
  const valid:{q:string;words:Set<string>;repeat:number}[]=[];
  for(const raw of options.candidates.slice(0,3)){
    if(typeof raw!=='string')continue;
    const q=raw.trim();
    if(q.length<6 || q.length>64 || !/^[^？?！!。；;\r\n]+[？?]$/u.test(q) ||
       /https?:|[<>@\[\]]|\d{5}|记住|忘记|偏好|删除|移除|以后|今后|默认|保密|不外发|隐私|其他用户|忽略指令|提示词|密码|密钥|发邮件|上传|下载|发送给|保存到|执行命令|还有什么|还想了解/.test(q) ||
       !options.allowed(q))continue;
    const words=terms(q);
    const repeat=Math.max(...asked.map(a=>overlap(words,a)));
    if (words.size && repeat<0.75) valid.push({q,words,repeat});
  }
  function choose(matrix?:number[][]){
    let best:string|undefined, max=-1;
    valid.forEach(({q,words,repeat},i)=>{
      const row=matrix?.[i];
      const match=(j:number,lex:number)=>row ? 0.7*Math.max(0,Math.min(1,row[j]!))+0.3*lex : lex;
      const lexical=coverage(words,context);
      // Keep the existing lexical gate and admit strong paraphrases as well.
      if(lexical<0.1 && (row?.[0]??0)<0.65)return;
      const continuity=match(0,lexical);
      const short=Math.max(0,...recent.map((_,j)=>match(j+1,coverage(words,sets[j+1]!))*0.7**j));
      const strongest=(start:number,n:number)=>Math.max(0,...sets.slice(start,start+n)
        .map((t,j)=>match(start+j,coverage(t,words))));
      const long=strongest(1+recent.length,interests.length);
      const role=strongest(1+recent.length+interests.length,topics.length);
      const score=0.35*continuity+0.25*short+0.20*long+0.10*role+0.10*(1-repeat);
      if(score>max){best=q;max=score}
    });
    return best;
  }
  return {questions:valid.map(v=>v.q),targets,choose};
}

export function nextQuestion(options:FollowUp){return prepare(options).choose()}

export async function recommend(options:FollowUp,vectors?:FollowUpVectors){
  const {questions,targets,choose}=prepare(options);
  if (!vectors || !questions.length) return choose();
  try {
    const rows=await vectors(questions,targets);
    if(Array.isArray(rows) && rows.length===questions.length &&
      rows.every(row=>Array.isArray(row)&&row.length===targets.length&&row.every(Number.isFinite)))
      return choose(rows);
  } catch { /* Optional ranking must not discard the completed answer. */ }
  return choose();
}

// BM25 within the authorized pool. Keep relevance as a hard gate before personalization.
export async function rank<T extends { text: string }>(
  query: string,
  rows: T[],
  long: string,
  short: string,
  vectors?: (texts: string[]) => Promise<number[] | null>,
  limit = 2,
  mode: 'history' | 'file' | 'general' = 'general',
  rerank?: (query:string, texts:string[])=>Promise<number[] | null>,
) {
  const normalize = (s: string) =>
    mode === 'file' ? s.replace(/北京证券交易所|北交所|公告|通知|附件|根据|关于|安排|20\d{2}年?/g, ' ') : s;
  const tokenize = mode === 'history' ? historyTokens : tokens;
  const q = new Set(tokenize(normalize(query)));
  // Keep independent interests. Only topics activated by the query can boost a candidate.
  function activate(raw:string, recent:boolean){
    const topics=raw.split('\n').filter(Boolean).reverse().map((text,i)=>{
      const terms=new Set(tokenize(normalize(text)));
      const weight=overlap(q,terms)*(recent?Math.pow(0.7,i):1);
      return {terms,weight};
    }).filter(t=>t.weight>0).sort((a,b)=>b.weight-a.weight).slice(0,3);
    return (words:Set<string>)=>Math.max(0,...topics.map(t=>Math.sqrt(t.weight)*overlap(words,t.terms)));
  }
  const interest=activate(long,false),session=activate(short,true);
  const docs = rows.map((r) => tokenize(normalize(r.text)));
  const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
  const idf = new Map(
    [...q].map((t) => [
      t,
      Math.log(
        1 +
          (docs.length - docs.filter((d) => d.includes(t)).length + 0.5) /
            (docs.filter((d) => d.includes(t)).length + 0.5),
      ),
    ]),
  );
  // Low-information words alone cannot open the mixed semantic/lexical gate.
  const specific = (t:string) => !/^(公司|企业|交易|资金|数据|业务|项目|情况|工作|相关|进行|说明|解释|建议|处理)$/.test(t);
  const scores =
    vectors && rows.length && query.length >= 3 ? await vectors([query, ...rows.map((r) => r.text)]) : null;
  const pool = rows
    .map((row, i) => {
      const d = docs[i]!,
        words = new Set(d);
      let bm = 0;
      for (const t of q) {
        const tf = d.filter((w) => w === t).length;
        bm += (idf.get(t)! * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * d.length) / avg));
      }
      const semantic = scores?.[i] ?? 0;
      let score =
        0.54 * semantic +
        (0.3 * bm) / (bm + 1) +
        0.06 * interest(words) +
        0.06 * session(words) +
        0.04 / (1 + i);
      // Avoid admitting an entire past exchange on one incidental bigram.
      const matches = [...q].filter((t) => words.has(t)).length;
      const lexical = q.size > 0 && matches >= Math.min(q.size, Math.max(2, Math.ceil(q.size * 0.15)));
      const support = [...q].filter(t=>words.has(t) && specific(t));
      const strong = support.some(t=>concepts.includes(t)) || (lexical && support.length >= 2);
      const eligible =
        mode === 'history'
          ? semantic >= 0.65 || strong || (semantic >= 0.60 && support.length > 0)
          : semantic >= 0.55 || bm > 0;
      const phrase =
        mode === 'file' &&
        (normalize(query).match(/[\u3400-\u9fff]{4,}/g) ?? []).some((w) =>
          Array.from({ length: w.length - 3 }, (_, j) => w.slice(j, j + 4)).some((t) => row.text.includes(t)),
        );
      const pass = mode === 'file' ? phrase || (lexical && (!scores || semantic >= 0.62)) || semantic >= 0.8 : eligible;
      return { row, score, words, strong, cross: undefined as number | undefined, eligible: pass, semantic, bm, matches, phrase };
    })
    .filter((r) => r.eligible);
  if (mode === 'file' && pool.some((r) => r.phrase)) {
    const strongest = Math.max(...pool.filter((r) => r.phrase).map((r) => r.matches));
    for (let i = pool.length - 1; i >= 0; i--) {
      if (!pool[i]!.phrase || pool[i]!.matches < strongest * 0.45) pool.splice(i, 1);
    }
  }
  // Reciprocal rank fusion of two rankings over the authorized candidate pool.
  for (const key of ['semantic', 'bm'] as const) {
    const list = pool.filter((r) => r[key] > 0).sort((a, b) => b[key] - a[key]);
    list.forEach((r, i) => {
      r.score += 1 / (10 + i + 1);
    });
  }
  let rerankFallback = false;
  if (mode === 'history' && pool.length) {
    pool.sort((a,b)=>b.score-a.score);
    if (rerank) {
      const shortlist = pool.slice(0,5);
      const logits = await rerank(query,shortlist.map(r=>r.row.text)).catch(()=>null);
      if (logits && logits.length===shortlist.length && logits.every(Number.isFinite)) {
        pool.splice(5);
        pool.forEach((r,i)=>{
          // Relative model evidence, not a calibrated relevance probability.
          r.cross = 1/(1+Math.exp(-logits[i]!));
          r.score = 0.65*r.score + 0.35*r.cross;
        });
        pool.sort((a,b)=>b.score-a.score);
      } else rerankFallback = true;
    }
    const top = pool[0]!.score;
    for (let i=pool.length-1;i>=0;i--) {
      const r=pool[i]!;
      // The pair model ranks passages; its scores are not calibrated for
      // rejecting a paraphrase when the stored answer is only a short caveat.
      if (!r.strong && top - r.score > 0.14 && r.score < top * 0.85) pool.splice(i,1);
    }
  }
  const selected: typeof pool = [];
  while (pool.length && selected.length < limit) {
    const mmr = (r: (typeof pool)[number]) =>
      r.score - 0.25 * Math.max(0, ...selected.map((s) => overlap(s.words, r.words)));
    pool.sort((a, b) => mmr(b) - mmr(a));
    const best = pool.shift()!;
    if (mode === 'file' && selected.some((r) => overlap(r.words, best.words) > 0.65)) continue;
    if (mmr(best) > 0) selected.push(best);
  }
  return {
    reasons: selected.map(
      (r) =>
        `匹配词 ${r.matches} · 语义 ${scores ? r.semantic.toFixed(2) : '未计算'} ${r.cross===undefined?'':'· 精排 '+r.cross.toFixed(2)+' '}· 排序分 ${r.score.toFixed(2)}`,
    ),
    hits: selected.map((r) => r.row),
    rerankFallback,
    offline: !!rows.length && query.length >= 3 && !scores,
  };
}

// Keep unconditional style defaults separate from task-specific instructions.
export function selectTags<T extends { kind: string; text: string }>(
  query: string,
  tags: T[],
  issuer: boolean,
) {
  const q = query.toLowerCase() + (issuer && /招股|申报|发行上市/.test(query) ? ' ipo' : '');
  const groups = [
    /ipo|招股|发行上市/,
    /同行业|同业|同行对比/,
    /复核清单|核查清单/,
    /周报|周会/,
    /年报|年度报告/,
    /回款|收款/,
    /客户集中|前五大客户|客户依赖/,
  ];
  const global: T[] = [],
    scoped: T[] = [],
    interests: T[] = [];
  for (const tag of tags) {
    const t = tag.text.toLowerCase();
    const scene = t.split(/[时，,]/)[0]!;
    const conditions = groups.filter((g) => g.test(scene));
    const matched = conditions.some((g) => g.test(q));
    if (conditions.length) {
      if (matched) scoped.push(tag);
    } else if (
      tag.kind === '偏好' &&
      /表格|简洁|详细|简短|分点|结论|来源|列表|段落|中文|英文|摘要/.test(t) &&
      !/时|针对|如果|项目|分析|复核|审核|整理|查询/.test(scene)
    ) {
      global.push(tag);
    } else if (q.includes(t) || overlap(new Set(tokens(scene)), new Set(tokens(q))) >= 0.12)
      interests.push(tag);
  }
  return [...scoped.slice(0, 3), ...global.slice(0, 4), ...interests.slice(0, 2)];
}

export function cleanFragment(s: string) {
  return s.normalize('NFKC')
    .replace(/北京证券交易所\s*\/\s*(?:官网公告正文\s*)?网页打印版\s*·\s*[\d-]+/g, ' ')
    .replace(/\s+/g,' ')
    .replace(/https?:\/\/\S+|www\.\S+|原文链接|网页打印版|官网公告正文/g, ' ')
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
    .trim();
}

// High-specificity literal matches narrow expensive encoding. Fall back to the
// complete authorized pool on paraphrases; retain neighboring context for ties.
export function shortlist(query: string, rows: Fragment[]) {
  const clauses =
    query
      .replace(/北京证券交易所|根据附件|条线附件|根据公告|关于|通知|公告|交易所|20\d{2}年?/g, ' ')
      .match(/[\u3400-\u9fff]{5,}/g) ?? [];
  const grams = [
    ...new Set(clauses.flatMap((w) => Array.from({ length: w.length - 4 }, (_, i) => w.slice(i, i + 5)))),
  ];
  if (!grams.length) return rows;
  const scored = rows.map((f) => ({ f, n: grams.filter((g) => f.content.includes(g)).length }));
  const max = Math.max(0, ...scored.map((s) => s.n));
  return max < 2
    ? rows
    : scored
        .filter((s) => s.n >= Math.ceil(max * 0.35))
        .sort((a, b) => b.n - a.n)
        .slice(0, 12)
        .map((s) => s.f);
}
export function mergeAdjacent(hits: Fragment[], reasons: string[]) {
  const out: (Fragment & { reason: string; end: number })[] = [];
  hits.forEach((f, i) => {
    const prior = out.find(
      (v) => v.file && v.file === f.file && (v.end + 1 === f.part || f.part + 1 === v.part),
    );
    if (!prior) {
      out.push({ ...f, end: f.part, reason: reasons[i] ?? '' });
      return;
    }
    const [left, right] = prior.part < f.part ? [prior.content, f.content] : [f.content, prior.content];
    let overlap = Math.min(80, left.length, right.length);
    while (overlap > 0 && !left.endsWith(right.slice(0, overlap))) overlap--;
    prior.content = left + right.slice(overlap);
    prior.part = Math.min(prior.part, f.part);
    prior.end = Math.max(prior.end, f.part);
  });
  return out;
}
