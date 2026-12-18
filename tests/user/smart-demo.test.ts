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
  const result = await handle(request({...body, history:['广道数字摘牌','笔记：私人内容','这次仅看毛利率','旭阳新材上市委审议情况','股价波动']}));
  expect(vectors).toHaveBeenCalledWith(['审议结果如何？','上市委审议情况','股价波动']);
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
