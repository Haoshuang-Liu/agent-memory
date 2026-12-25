import { expect, it, vi } from 'vitest';
import { smartHandler } from '../../src/user/smart-demo.js';
import { smartTurn } from '../../web/src/services/smart-client.js';
import { initialize, type Person } from '../../src/user/memory.js';
import { readFileSync } from 'node:fs';

const people: Person[] = JSON.parse(readFileSync('user_data/userdata.json', 'utf8')).users;
const p = people[0]!;
const pages = [
  {
    id: 'C001_doc_007',
    company_id: 'C001',
    published_at: '2026-07-24',
    page: 1,
    title: '审议结果公告',
    body: '审议结果：符合发行条件。运输费用须准确列报。',
  },
  {
    id: 'C002_doc_002',
    company_id: 'C002',
    published_at: '2024-01-01',
    page: 2,
    title: '审议结果',
    body: '其他企业测试秘密',
  },
];
const body = {
  user: p.user_id,
  kind: 'ask',
  text: '旭阳新材审议结果如何？',
  company: 'C001',
  recent: [],
  tags: [],
  asOf: null,
};
const request = (args: unknown) => ({
  method: 'POST',
  pathname: '/api/demo/answer',
  search: '',
  body: args,
  signal: new AbortController().signal,
});
it('仅向模型传入该公司截止时点内的页，引用由本机生成', async () => {
  const complete = vi.fn(async () => JSON.stringify({ answer: '运输费用须准确列报 [C1]' }));
  const handle = smartHandler(pages, people, { model: 'fixture', complete }, true);
  expect(await handle(request(body))).toMatchObject({
    status: 200,
    data: { refs: [{ id: 'C001_doc_007', page: 1 }] },
  });
  expect(JSON.stringify(complete.mock.calls)).not.toContain('其他企业测试秘密');
  expect((await handle(request({ ...body, asOf: '2025-01-01T00:00:00.000Z' }))).status).toBe(422);
  expect((await handle(request({ ...body, company: 'C002' }))).status).toBe(400);
  expect(complete).toHaveBeenCalledTimes(1);
});
it('不存在的引用、缺少引用和无依据百分比均不交付', async () => {
  for (const answer of ['无引用', '别的来源 [C7]', '增长 87.63% [C1]']) {
    const handler = smartHandler(
      pages,
      people,
      { model: 'fixture', complete: async () => JSON.stringify({ answer }) },
      true,
    );
    expect((await handler(request(body))).status).toBe(422);
  }
});
it('模型不可用、偏好分析关闭、未识别账号时拒绝对应操作', async () => {
  expect((await smartHandler(pages, people, undefined, false)(request(body))).status).toBe(503);
  const handler = smartHandler(
    pages,
    people,
    {
      model: 'fixture',
      complete: async () => {
        throw Error('network');
      },
    },
    false,
  );
  expect((await handler(request(body))).status).toBe(502);
  expect((await handler(request({ ...body, user: 'wrong' }))).status).toBe(403);
  expect((await handler(request({ ...body, kind: 'profile' }))).status).toBe(403);
});
it('隐含偏好需本人确认，不采纳模型臆造的标签或临时要求', async () => {
  const handler = smartHandler(
    pages,
    people,
    {
      model: 'test',
      complete: async () =>
        JSON.stringify({
          answer: '好的',
          suggestions: [
            { kind: '偏好', text: '先看结论' },
            { kind: '关注', text: '存货' },
          ],
        }),
    },
    true,
  );
  for (const [text, n] of [
    ['我平时喜欢先看结论', 1],
    ['这次只想先看结论', 0],
  ] as const) {
    const result = await handler(request({ ...body, text, company: null }));
    expect(result.data).toMatchObject({ suggestions: n ? [{ kind: '偏好', text: '先看结论' }] : [] });
  }
});
it('笔记与显式记忆操作不调用远程服务', async () => {
  const mock = vi.fn();
  vi.stubGlobal('fetch', mock);
  try {
    for (const text of ['个人笔记：保密内容', '记住我关注回款', '我的待办', '忘记存货']) {
      expect(
        await smartTurn(p, initialize(p), { text, asOf: null, sessionCompanyIds: [] }),
      ).toBeUndefined();
    }
    expect(mock).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('跨会话语义召回先排除其他企业、笔记和临时要求，向量输入去掉企业名称', async () => {
  const vectors = vi.fn(async (_texts:string[]) => [0.6, 0.3]);
  let prompt = '';
  const handle = smartHandler(pages, people, {model:'fixture', complete: async req => {
    prompt = JSON.stringify(req.messages);
    return JSON.stringify({answer:'运输费用 [C1]'});
  }}, true, vectors);
  const result = await handle(request({...body, briefs:['','','','已核查','已核查'], history:['广道数字摘牌','笔记：私人内容','这次仅看毛利率','旭阳新材上市委审议情况','股价波动']}));
  expect(vectors).toHaveBeenCalledWith(['审议结果如何','上市委审议情况 已核查','股价波动 已核查']);
  expect(result.data).toMatchObject({recalled:[3]});
  expect(prompt).toContain('旭阳新材上市委审议情况');
  expect(prompt).not.toMatch(/私人内容|股价波动|广道数字/);
});
it('修订格式不会覆盖独立的详略偏好',async()=>{
  const {command,active}=await import('../../src/user/memory.js');
  const book={items:[],log:[]};
  for(const q of ['以后默认用表格','以后默认详细回答','今后默认用列表']) command(book,q);
  expect(active(book).map(i=>i.text)).toEqual(['以后默认详细回答','今后默认用列表']);
});

it('跨会话展示与模型实际收到的问答一致，过滤弱相关历史和受限回答',async()=>{
  const history=['上市公司年度报告差异','关联方转账如何排查','银行流水怎么查'];
  let sent:any;
  const handle=smartHandler(pages,people,{model:'fixture',complete:async req=>{
    sent=JSON.parse(req.messages[1]!.content);
    return JSON.stringify({answer:'检查对手方'});
  }},true,async()=>[0.49,0.85,0.77]);
  const result=await handle(request({...body,company:null,text:'上市企业通过关联方转账有何特征？',history,
    briefs:['无关回复','核对账户','笔记：个人内容']}));
  expect(sent.pastQuestions).toEqual(history.slice(1,2));
  expect(sent.pastAnswers).toEqual(['核对账户']);
  expect(result.data).toMatchObject({exchanges:sent.pastQuestions.map((question:string,i:number)=>({question,summary:sent.pastAnswers[i]}))});
});

it('使用完整答复生成的摘要，摘要无效时从完整句提取摘要',async()=>{
  const answer='请先比对流水。'+'需要核对业务背景。'.repeat(16)+'仅凭转账不能判断资金占用。';
  const summary='核对流水和业务背景，不能单凭转账判断资金占用。';
  let answerSummary=summary;
  const handle=smartHandler(pages,people,{model:'fixture',complete:async req=>{
    expect(req.messages[0]!.content).toContain('answerSummary');
    return JSON.stringify({answer,answerSummary});
  }},true);
  const run=()=>handle(request({...body,company:null,text:'如何核对转账？'}));
  expect((await run()).data).toMatchObject({answer,answerSummary:summary});
  for(answerSummary of ['超长'.repeat(70),'需要确认800万元资金占用。','关键结论…']){
    const result=await run();
    expect(result.data).toMatchObject({answer});
    expect(result.data).toMatchObject({answerSummary:expect.stringContaining('仅凭转账不能判断资金占用。')});
  }
});

it('附件回答仅在源文件仍可访问时按问答对召回，不能用同名文件替代', async () => {
  let file = 'original';
  let prompt: any;
  const handle = smartHandler(pages, people, {
    model: 'fixture',
    complete: async req => {
      prompt = JSON.parse(req.messages[1]!.content);
      return JSON.stringify({ answer: '国庆节休市安排见公告。' });
    },
  }, true, async texts => texts.slice(1).map(() => 0.96),
  () => [{ id: 1, file, name: '公告.pdf', content: '国庆节休市安排见公告。', scope: 'personal', part: 1 }]);
  const data = { ...body, company: null, text: '国庆节休市安排是什么？',
    history: ['国庆节休市安排怎么查？','国庆节休市时间？'],
    briefs: ['参见休市安排公告。',''], briefFiles: [['original'],[]] };
  const first = await handle(request(data));
  expect(first.data).toMatchObject({answerFiles:['original'],answerSummary:'国庆节休市安排见公告。'});
  expect(prompt.pastQuestions).toEqual([data.history[0]]);
  expect(prompt.pastAnswers).toEqual([data.briefs[0]]);
  file = 'replacement';
  const next = await handle(request(data));
  expect(next.data).toMatchObject({exchanges:[]});
  expect(prompt.pastQuestions).toEqual([]);
  expect(prompt.pastAnswers).toEqual([]);
});

it('相同问题的句末标点不影响检索，摘要只重合清单时不引入资金占用', async()=>{
  const vectors=vi.fn(async (_texts:string[])=>[0.61]);
  const handle=smartHandler(pages, people, {model:'fixture',complete:async()=>JSON.stringify({answer:'核对回款'})},true,vectors);
  for(const text of ['帮我整理一份应收账款复核清单。','帮我整理一份应收账款复核清单']){
    const result=await handle(request({...body,company:null,text,history:['大股东通过关联方占用公司资金，银行流水中通常会出现什么特征？'],briefs:['核对关联方清单及银行流水。']}));
    expect(result.data).toMatchObject({recalled:[]});
  }
  expect(vectors.mock.calls.map(c=>c[0][0])).toEqual(Array(2).fill('帮我整理一份应收账款复核清单'));
});

it('同一轮回答返回追问，剔除重复问题和跨企业问题，不写偏好',async()=>{
  const complete=vi.fn(async()=>JSON.stringify({
    answer:'运输费用须准确列报 [C1]',
    followUpQuestions:[body.text,'清禾精密材料的运输费用如何核查？','运输费用列报应核查哪些原始凭证？'],
    suggestions:[],
  }));
  const handle=smartHandler(pages,people,{model:'fixture',complete},true);
  expect(await handle(request(body))).toMatchObject({status:200,data:{
    followUp:'运输费用列报应核查哪些原始凭证？',suggestions:[],
  }});
  expect(complete).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(complete.mock.calls)).toContain('followUpQuestions');
});
