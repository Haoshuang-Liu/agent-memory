import { it, expect, vi, afterEach } from 'vitest';
import { realpathSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { UserBackend, analyze } from '../../src/user/backend.js';
import { startWorkbenchHost } from '../../src/agent/workbench-host.js';
import { active, type Book } from '../../src/user/memory.js';
import { acceptSuggestion, suggest } from '../../src/user/preferences.js';

const key = randomBytes(32).toString('hex');
const auth = {
  principal_id: 'operator-1',
  actor_type: 'human' as const,
  authorized_company_ids: ['a'],
  capabilities: ['read' as const, 'write' as const],
};
const info = { department: '上市公司管理部', position: '监管员', education: '', certification: [] };
const signal = new AbortController().signal;
const folder = () => mkdtempSync(join(tmpdir(), 'personal-'));
const question = '帮我分析泽瑞生物的现金流，用表格展示';
const empty = (): Book => ({ items: [], log: [] });
afterEach(() => vi.unstubAllEnvs());
it('首轮只推荐，逐个确认后才写入，临时或否定语句不形成建议', () => {
  const book = empty();
  const result = suggest(question, book);
  expect(result.map((c) => c.text)).toEqual(['现金流', '表格']);
  expect(active(book)).toEqual([]);
  acceptSuggestion(book, result[0]!);
  expect(active(book).map((i) => i.text)).toEqual(['现金流']);
  for (const input of ['仅本次看毛利率', '不要记住表格', '今天用列表', '同事喜欢表格'])
    expect(suggest(input, book)).toEqual([]);
});
it('模型只提供有原文依据的候选，异常或伪造回退，临时偏好不调用模型', async () => {
  const complete = vi
    .fn()
    .mockResolvedValueOnce('{"choices":[{"kind":"偏好","text":"表格","quote":"用表格展示"}]}')
    .mockResolvedValueOnce('{"choices":[{"kind":"关注","text":"存货","quote":"现金流"}]}')
    .mockRejectedValueOnce(new Error());
  const provider = { model: 'test', complete };
  const result = await analyze(question, empty(), provider);
  expect(result.mode).toBe('model');
  expect(result.suggestions).toHaveLength(1);
  for (let i = 0; i < 2; i++) expect((await analyze(question, empty(), provider)).mode).toBe('fallback');
  await analyze('这次用表格', empty(), provider);
  expect(complete).toHaveBeenCalledTimes(3);
});
it('加密持久化与版本控制，禁止指定其他主体或未授权企业', async () => {
  const dir = folder(),
    path = join(dir, 'personal.sqlite');
  let service = new UserBackend(path, auth, info, key);
  const post = (revision: number, operation: unknown) =>
    service.handle('POST', { revision, operation }, signal);
  try {
    expect((await post(0, { action: 'add', kind: '待办', text: '隔离标记', company: 'b' })).status).toBe(
      403,
    );
    expect((await post(0, { action: 'add', kind: '待办', text: '隔离标记', user_id: 'x' })).status).toBe(
      400,
    );
    expect((await post(0, { action: 'add', kind: '待办', text: '隔离标记', company: 'a' })).status).toBe(
      200,
    );
    expect((await post(0, { action: 'remove', id: 'U001' })).status).toBe(409);
    expect((await post(1, { action: 'progress', id: 'U001', state: '已完成' })).status).toBe(200);
    service.close();
    expect(readFileSync(path).includes(Buffer.from('隔离标记'))).toBe(false);
    service = new UserBackend(path, { ...auth, principal_id: 'second' }, info, key);
    expect(JSON.stringify((await service.handle('GET', null, signal)).data)).not.toContain('隔离标记');
    service.close();
    service = new UserBackend(path, auth, info, key);
    expect(JSON.stringify((await service.handle('GET', null, signal)).data)).toContain('隔离标记');
    expect((await post(2, { action: 'remove', id: 'U001' })).data).toMatchObject({
      items: [],
      revision: 3,
    });
  } finally {
    service.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
it('只读主体不能写入，系统主体不能读取个人记录', async () => {
  const reader = new UserBackend(':memory:', { ...auth, capabilities: ['read'] }, info, key);
  const system = new UserBackend(':memory:', { ...auth, actor_type: 'system' }, info, key);
  try {
    expect((await reader.handle('POST', {}, signal)).status).toBe(403);
    expect((await system.handle('GET', null, signal)).status).toBe(403);
  } finally {
    reader.close();
    system.close();
  }
});
it('通过实际本机工作台 HTTP 服务完成建议、确认和读取，不依赖企业模型', async () => {
  const root = realpathSync(folder()),
    file = join(root, 'host.json');
  vi.stubEnv('USER_MEMORY_KEY_HEX', key);
  writeFileSync(
    file,
    JSON.stringify({ root, auth, user_memory: { basic_info: info, personal_chat: true } }),
  );
  const host = await startWorkbenchHost(file, { port: 0 });
  try {
    const headers = { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:5173' };
    const { token } = (await (
      await fetch(host.origin + '/api/session', { method: 'POST', headers, body: '{}' })
    ).json()) as { token: string };
    const chats = host.origin + '/api/me/chats';
    expect((await fetch(chats, { headers })).status).toBe(401);
    const chatResponse = await fetch(chats, {
      method: 'POST',
      headers: { ...headers, Authorization: 'Bearer ' + token },
      body: JSON.stringify({ session: 'room', request: 'req', text: '我的待办' }),
    });
    expect(await chatResponse.json()).toMatchObject({ method: 'local' });
    const url = host.origin + '/api/me/memory';
    expect((await fetch(url, { headers })).status).toBe(401);
    const send = async (body?: unknown) =>
      (
        await fetch(url, {
          headers: { ...headers, Authorization: 'Bearer ' + token },
          ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
        })
      ).json();
    expect(await send({ revision: 0, operation: { action: 'suggest', text: question } })).toMatchObject({
      items: [],
      mode: 'rules',
      revision: 1,
    });
    expect(await send({ revision: 1, operation: { action: 'accept', index: 0 } })).toMatchObject({
      revision: 2,
      items: [{ text: '现金流' }],
    });
    expect(await send()).toMatchObject({ summary: expect.stringContaining('现金流') });
  } finally {
    await host.close();
    rmSync(root, { recursive: true, force: true });
  }
});
it('模型分析并发时不会覆盖已提交的变更', async () => {
  let done!: (value: string) => void;
  const provider = {
    model: 'test',
    complete: () =>
      new Promise<string>((resolve) => {
        done = resolve;
      }),
  };
  const service = new UserBackend(':memory:', auth, info, key, provider);
  try {
    const slow = service.handle(
      'POST',
      { revision: 0, operation: { action: 'suggest', text: question } },
      signal,
    );
    await service.handle(
      'POST',
      { revision: 0, operation: { action: 'add', kind: '关注', text: '现金流' } },
      signal,
    );
    done('{"choices":[]}');
    expect((await slow).status).toBe(409);
    expect(service.priorities()[0]).toBe('现金流');
  } finally {
    service.close();
  }
});

it('个人会话保存完整轮次，指令可重放，刷新后解密，只读和其他账号不可写入或串读', async () => {
  const root = folder(),
    path = join(root, 'chats.sqlite');
  let service = new UserBackend(path, auth, info, key);
  const send = (request: string, text: string) =>
    service.conversations('POST', { session: 'room', request, text }, signal);
  try {
    const first = await send('turn1', '待办：核实样例客户资料');
    expect(first.data).toMatchObject({ method: 'local' });
    expect(await send('turn1', '待办：核实样例客户资料')).toEqual(first);
    expect((await send('turn1', '新内容')).status).toBe(409);
    service.close();
    expect(readFileSync(path).includes(Buffer.from('核实样例客户资料'))).toBe(false);
    service = new UserBackend(path, auth, info, key);
    expect((await service.conversations('GET', null, signal)).data).toMatchObject({
      turns: [{ request: 'turn1' }],
    });
    expect((await send('turn2', '我的待办')).data).toMatchObject({
      answer: expect.stringContaining('核实样例客户资料'),
    });
    service.close();
    service = new UserBackend(
      path,
      { ...auth, principal_id: 'other', capabilities: ['read'] },
      info,
      key,
    );
    expect((await service.conversations('GET', null, signal)).data).toMatchObject({ turns: [] });
    expect((await send('turn3', '我的待办')).status).toBe(403);
  } finally {
    service.close();
    rmSync(root, { recursive: true, force: true });
  }
});
it('偏好分析在返回后完成，原文来自用户，模型回复和笔记不参与候选生成', async () => {
  let finish!: (v: string) => void;
  const extraction = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
  );
  const chat = vi.fn(async () => '模拟回复包含商誉减值');
  const service = new UserBackend(
    ':memory:',
    auth,
    info,
    key,
    { model: 'test', complete: extraction },
    { model: 'test', complete: chat },
  );
  const get = async () => (await service.handle('GET', null, signal)).data;
  try {
    const post = (request: string, text: string) =>
      service.conversations('POST', { session: 's', request, text }, signal);
    await post('a', '个人笔记：仅限本人');
    expect(chat).not.toHaveBeenCalled();
    expect((await post('b', question)).data).toMatchObject({ method: 'model' });
    expect(JSON.stringify(chat.mock.calls)).not.toContain('仅限本人');
    expect(await get()).toMatchObject({ pending: 1, suggestions: [] });
    expect(extraction).toHaveBeenCalledTimes(1);
    expect(extraction).toHaveBeenCalledWith(expect.objectContaining({
      messages:[expect.objectContaining({role:'system'}),{role:'user',content:question}]
    }));
    finish('{"choices":[{"kind":"关注","text":"现金流","quote":"现金流"}]}');
    await vi.waitFor(async () =>
      expect(await get()).toMatchObject({ pending: 0, suggestions: [{ text: '现金流' }] }),
    );
  } finally {
    service.close();
  }
});
it('无模型时完成规则建议与跨会话记忆，不伪造在线回答', async () => {
  const service = new UserBackend(':memory:', auth, info, key);
  const turn = (session: string, request: string, text: string) =>
    service.conversations('POST', { session, request, text }, signal);
  try {
    expect((await turn('a', 'r1', question)).data).toMatchObject({ method: 'offline' });
    await vi.waitFor(async () =>
      expect((await service.handle('GET', null, signal)).data).toMatchObject({
        revision: 1,
        mode: 'rules',
        suggestions: [{ text: '现金流' }, { text: '表格' }],
      }),
    );
    await service.handle('POST', { revision: 1, operation: { action: 'accept', index: 0 } }, signal);
    expect((await turn('b', 'r2', '我的用户摘要')).data).toMatchObject({
      answer: expect.stringContaining('现金流'),
    });
  } finally {
    service.close();
  }
});

it('单条格式词可以规范化，无法对应原文词表的数量要求不入库',async()=>{
 const result=await analyze('请用表格对比现金流和净利润的区别，只列两行。',empty(),{
  model:'test',complete:async()=>JSON.stringify({choices:[
   {kind:'偏好',text:'用表格对比',quote:'请用表格对比现金流'},
   {kind:'偏好',text:'只列两行',quote:'只列两行'}
  ]})
 });
 expect(result.mode).toBe('model');
 expect(result.suggestions.map(s=>s.text)).toEqual(['表格']);
});
it('临时格式修饰的问题仍交给问答模型，不送偏好提取器',async()=>{
 const extract=vi.fn(),complete=vi.fn(async()=> '模拟解释');
 const service=new UserBackend(':memory:',auth,info,key,{model:'test',complete:extract},{model:'test',complete});
 try{
  const response=await service.conversations('POST',{session:'room',request:'once',text:'这次请用一句话解释毛利率，不要表格。'},signal);
  expect(response.data).toMatchObject({method:'model',answer:'模拟解释'});
  expect(extract).not.toHaveBeenCalled();
 }finally{service.close()}
});
