import { it, expect } from 'vitest';
import { existsSync, readFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demoAccounts } from '../../src/user/demo-accounts.js';
import { rank } from '../../src/user/personal-ranking.js';
import { smartHandler } from '../../src/user/smart-demo.js';
// @ts-expect-error Node launcher is a native ES module.
import { workspace } from '../../scripts/user-workspace.mjs';
const users = demoAccounts(JSON.parse(readFileSync('user_data/userdata.json', 'utf8')).users);
const audit = users[0]!.user_id;
const post = (user: string, data: object = {}, path = 'files') => ({
  method: 'POST',
  pathname: '/api/demo/' + path,
  body: { user, ...data },
  signal: new AbortController().signal,
  search: '',
});
it('persists sessions and summary, rejects stale revisions and separates users', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'demo-user-'));
  const path = join(dir, 'test.sqlite');
  let db = workspace(users, path);
  const book = {
    items: [{ id: 'U1', kind: '偏好', version: 1, text: '表格' }],
    log: [],
    aiSummary: { text: '摘要' },
    chats: [{ id: 's', messages: [{ text: '问题', role: 'user' }] }],
  };
  const save = post(audit, { revision: 0, book }, 'book');
  expect((await db.handle(save)).status).toBe(200);
  db.close();
  db = workspace(users, path);
  expect((await db.handle(save)).status).toBe(409);
  expect((await db.handle(post(audit, {}, 'book'))).data.book).toEqual(book);
  expect((await db.handle(post('audit_peer_0', {}, 'book'))).data.revision).toBe(0);
  db.close();
  unlinkSync(path);
  rmdirSync(dir);
});
it('every demo account can upload to all four scopes', async () => {
  const db = workspace(users, ':memory:');
  const scopes = ['company', 'department', 'line', 'personal'];
  for (const { user_id } of users) {
    expect((await db.handle(post(user_id))).data.scopes).toEqual(scopes);
    for (const scope of scopes) {
      const res = await db.handle(
        post(user_id, {
          action: 'upload',
          scope,
          name: '范围.txt',
          consent: true,
          data: Buffer.from('可见范围测试').toString('base64'),
        }),
      );
      expect(res.status).toBe(200);
    }
  }
  db.close();
});
it('filters files before recall and prevents cross-owner deletion', async () => {
  const db = workspace(users, ':memory:');
  const upload = (user: string, scope: string) =>
    db.handle(
      post(user, {
        action: 'upload',
        scope,
        name: '资料.txt',
        consent: true,
        data: Buffer.from('回款核查').toString('base64'),
      }),
    );
  for (const scope of ['personal', 'line', 'department'])
    expect((await upload(audit, scope)).status).toBe(200);
  expect((await upload(audit, 'unknown')).status).toBe(400);
  await upload('user_it_tech_002', 'company');
  for (const [id, n] of [
    [audit, 4],
    ['audit_peer_0', 3],
    ['audit_peer_1', 2],
    ['user_trade_monitor_004', 1],
  ] as const) {
    expect(db.fragments(id, '回款')).toHaveLength(n);
    expect((await db.handle(post(id))).data.files).toHaveLength(n);
  }
  const id = (await db.handle(post(audit))).data.files.find((f: { scope: string }) => f.scope === 'line').id;
  expect((await db.handle(post('audit_peer_0', { action: 'delete', id }))).status).toBe(400);
  expect((await db.handle(post(audit, { action: 'delete', id }))).status).toBe(200);
  expect(db.fragments('audit_peer_0', '回款')).toHaveLength(2);
  db.close();
});
it('recalls by keyword without the vector worker', async () => {
  const r = await rank('回款核查', [{ text: '回款核查' }, { text: '客户名单' }], '', '', async () => null);
  expect(r.hits).toEqual([{ text: '回款核查' }]);
  expect(r.offline).toBe(true);
});
it('uses separate extraction and planning prompts and passes attachment provenance', async () => {
  const prompts: string[] = [];
  const provider = {
    model: 'test',
    complete: async (req: { messages: readonly { content: string }[] }) => {
      prompts.push(req.messages[1]!.content);
      return [
        '{"intent":"LONG_TERM","span":"以后用表格"}',
        '{"action":"ADD","values":["用表格"]}',
        '{"answer":"核对回款 [A1]"}',
      ][prompts.length - 1]!;
    },
  };
  const handle = smartHandler([], users, provider, true, undefined, () => [
    { id: 1, content: '回款核查', name: '办法', part: 1, scope: 'personal' },
  ]);
  const body = { recent: [], tags: [], company: null, asOf: null };
  expect(
    (await handle(post(audit, { ...body, kind: 'memory', text: '以后用表格' }, 'answer'))).data,
  ).toMatchObject({ action: 'ADD' });
  expect(prompts[1]).toContain('candidate');
  expect(
    (await handle(post(audit, { ...body, kind: 'ask', text: '回款核查' }, 'answer'))).data,
  ).toMatchObject({ answer: '核对回款 [A1]' });
  expect(prompts[2]).toContain('办法');
});

it('append only the new messages, reject stale prefix and preserve the original pair', async () => {
  const db = workspace(users, ':memory:');
  const save = (revision: number, storedPrefix: number, text: string) =>
    db.handle(
      post(
        audit,
        {
          revision,
          book: {
            items: [],
            log: [],
            chats: [{ id: 'chat', storedPrefix, messages: [{ role: 'user', text }] }],
          },
        },
        'book',
      ),
    );
  expect((await save(0, 0, '首问')).status).toBe(200);
  expect((await save(1, 1, '追问')).status).toBe(200);
  expect((await save(2, 1, '错位')).status).toBe(400);
  const state = (await db.handle(post(audit, {}, 'book'))).data;
  expect(state.revision).toBe(2);
  expect(state.book.chats[0].messages.map((m: { text: string }) => m.text)).toEqual(['首问', '追问']);
  db.close();
});
it('limits scope, avoids weak shared dates and combines adjacent chunks', async () => {
  const { selectTags, cleanFragment, mergeAdjacent } = await import('../../src/user/personal-ranking.js');
  const tags = [
    { kind: '偏好', text: '默认简洁回答' },
    { kind: '偏好', text: '分析IPO项目时使用表格' },
    { kind: '关注', text: '毛利率' },
  ];
  expect(selectTags('2026年国庆节后哪天开市', tags, false)).toEqual(tags.slice(0, 1));
  expect(selectTags('分析IPO项目毛利率', tags, true)).toHaveLength(3);
  expect(cleanFragment('www.bse.cn/foo.html')).toBe('');
  const results = await rank(
    '2026年国庆节休市安排的公告',
    [{ text: '2026年融资保证金公告' }, { text: '国庆节休市安排' }],
    '',
    '',
    async () => [0.56, 0.71],
    3,
    'file',
  );
  expect(results.hits).toEqual([{ text: '国庆节休市安排' }]);
  const f = { file: 'x', id: 1, scope: 'line', name: '公告' };
  expect(
    mergeAdjacent(
      [
        { ...f, part: 2, content: '国庆节' },
        { ...f, part: 1, content: '中秋国庆' },
      ],
      [],
    )[0]?.content,
  ).toBe('中秋国庆节');
});

it('unrelated long-term topics cannot boost memory rank',async()=>{
  const rows=[{text:'客户回款及毛利率'}];
  const score=(topic:string)=>rank('客户回款',rows,topic,'',async()=>[0.75]);
  expect((await score('毛利率')).reasons).toEqual((await score('')).reasons);
  expect((await score('客户回款')).reasons).not.toEqual((await score('')).reasons);
});

it('keeps deferred messages on save and finds archived questions without loading other accounts',async()=>{
  const db=workspace(users,':memory:');
  try {
    const chats=Array.from({length:12},(_,i)=>({id:'s'+i,messages:[
      {role:'user',text:i===11?'早期供应商核查':'常规任务'},
      {role:'assistant',text:'核查采购合同和发票'}]}));
    const book={items:[],log:[],chats};
    expect((await db.handle(post(audit,{book,revision:0},'book'))).status).toBe(200);
    const snapshot=(await db.handle(post(audit,{lazy:true},'book'))).data;
    expect(snapshot.book.chats[11]).toMatchObject({deferred:true,messages:[]});
    expect((await db.handle(post(audit,snapshot,'book'))).status).toBe(200);
    const query={action:'search',text:'供应商'};
    expect((await db.handle(post(audit,query,'book'))).data.hits[0].id).toBe('s11');
    expect((await db.handle(post('audit_peer_0',query,'book'))).data.hits).toHaveLength(0);
    expect((await db.handle(post(audit,{action:'page',session:'s11',offset:0},'book'))).data.messages).toEqual(chats[11]!.messages);
  }finally{db.close()}
});

it('keeps cards scoped, validates original quotes and deletes derived knowledge',async()=>{
  // @ts-expect-error native launcher
  const {extractCard}=await import('../../scripts/memory-orchestrator.mjs');
  const hooks={summarize:(parts:unknown[])=>extractCard({complete:async()=>JSON.stringify({
    topic:'回款',keywords:['回款'],summary:'需要核对回款记录',facts:[{part:1,quote:'核对回款记录'},{part:1,quote:'虚构的记录'}]})},parts)};
  const db=workspace(users,':memory:',undefined,hooks);
  try{
    const res=await db.handle(post(audit,{action:'upload',name:'知识.txt',consent:true,extract:true,scope:'personal',data:Buffer.from('核对回款记录').toString('base64')}));
    const id=res.data.files[0].id;
    await db.settled();
    expect(db.cards(audit,[id])[0].facts).toHaveLength(1);
    expect(db.cards('audit_peer_0',[id])).toEqual([]);
    await db.handle(post(audit,{action:'delete',id}));
    expect(db.cards(audit,[id])).toEqual([]);
  }finally{db.close()}
});

it.skipIf(!existsSync('data/screened/sources.sqlite'))('opens a verified C001 memory through AgentRuntime and restricts the company tool',async()=>{
  // @ts-expect-error Native ES module
  const {companyMemory}=await import('../../scripts/company-memory.mjs');
  // @ts-expect-error Native ES module
  const {companyTool}=await import('../../scripts/memory-orchestrator.mjs');
  const {readPublicPages}=await import('../../src/user/source-db.js');
  const {rmSync}=await import('node:fs');
  const root=mkdtempSync(join(tmpdir(),'company-bridge-'));
  const pages=readPublicPages('data/screened/sources.sqlite');
  try {
    for(let i=0;i<2;i++){
      const reader=await companyMemory(pages,root);
      try{
        const tool=companyTool(reader,'C001','客户集中度',null);
        const {details}=await tool.execute('call',{company:'C002'});
        expect(details).toHaveLength(1);
        expect(details[0].body).toContain('16.13%');
        expect(details[0].version).toBe(1);
        expect(await reader.read('C002','客户集中度',null)).toEqual([]);
        expect(await reader.read('C001','客户集中度','2020-01-01T00:00:00.000Z')).toEqual([]);
      }finally{reader.close()}
    }
  }finally{rmSync(root,{recursive:true,force:true})}
});

it('derives interests from distinct sessions and refuses stale same-version edits',async()=>{
  const db=workspace(users,':memory:');
  try{
    const book={items:[{id:'pref',text:'客户集中度',kind:'关注',removed:false,version:1}],log:[],
      chats:['a','b'].map(id=>({id,messages:[{role:'user',text:'客户集中度分析'}]}))};
    expect((await db.handle(post(audit,{book,revision:0},'book'))).status).toBe(200);
    expect(db.interests(audit,['客户集中度'])[0].count).toBe(2);
    expect(db.interests('audit_peer_0',['客户集中度'])).toEqual([]);
    book.items[0]!.removed=true;
    expect((await db.handle(post(audit,{book,revision:1},'book'))).status).toBe(400);
    book.items[0]!.version=2;
    expect((await db.handle(post(audit,{book,revision:1},'book'))).status).toBe(200);
    expect(db.interests(audit,['客户集中度'])).toEqual([]);
  }finally{db.close()}
});

// @ts-expect-error Native upload module
import { documentChunks } from '../../scripts/user-chunks.mjs';
it('短文没有重复尾块，跨问询标题不沿用上一题',()=>{
  for(const n of [420,421,460,480]) expect(documentChunks('甲'.repeat(n))).toEqual(['甲'.repeat(n)]);
  const a='问题1.销售情况\n'+'甲'.repeat(300)+'。核对回款。\n';
  const b='问题二、采购情况\n'+'乙'.repeat(220)+'。';
  expect(documentChunks(a+b)).toEqual([a,b]);
  const header='问题4.其他问题\n';
  const section='（1）'+'丙'.repeat(300)+'。\n';
  expect(documentChunks(header+section+section)[0]).toBe(header+section);
});
it('优先保留完整句，长文本重叠且不拆开代理对',()=>{
  const sentence='甲'.repeat(250)+'。';
  expect(documentChunks(sentence.repeat(3))).toEqual(Array(3).fill(sentence));
  const text='甲'.repeat(479)+'😀'+'乙'.repeat(450);
  const parts:string[]=documentChunks(text);
  expect(parts.every(p=>p.length<=480 && !p.endsWith(String.fromCharCode(0xd83d)) && !p.startsWith(String.fromCharCode(0xde00)))).toBe(true);
  expect(parts[0]+parts[1]!.slice(60)+parts[2]!.slice(60)).toBe(text);
});
