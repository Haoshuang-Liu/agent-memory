import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { add, type Person } from '../../src/user/memory.js';
import { smartHandler } from '../../src/user/smart-demo.js';
import { ensureTable, wantsTable } from '../../src/user/format.js';
import { renderFormattedAssistantText } from '../../web/src/components/ChatWorkspace.js';
import { initialMemory, memories, applyDecision, splitLegacyPreferences } from '../../web/src/services/long-term.js';
import { memoryTurn } from '../../web/src/services/smart-client.js';

const person: Person = JSON.parse(readFileSync('user_data/userdata.json','utf8')).users[3];
const compound = '以后回答默认用表格并详细回答';
const req = (text:string) => ({text,asOf:null,sessionCompanyIds:[]});
it.each([false,true])('复合偏好仅删除详细回答，旧数据=%s', async legacy => {
  const book = initialMemory(person);
  if (legacy) add(book,'偏好',compound,'旧对话');
  else await memoryTurn(person,book,req(compound),true);
  splitLegacyPreferences(book);
  splitLegacyPreferences(book);
  expect(memories(book).some(i=>i.text==='默认详细回答')).toBe(true);
  const result = await memoryTurn(person,book,req('移除详细回答'),true);
  expect(result.assistant_message.text).toContain('已移除');
  expect(memories(book).map(i=>i.text)).toContain('默认用表格展示');
  expect(memories(book).some(i=>/详细|简洁/.test(i.text))).toBe(false);
  expect((await memoryTurn(person,book,req('移除详细回答'),true)).assistant_message.text).not.toContain('已移除');
});
it('临时要求优先；缺少表格时保留内容；表格和普通文本安全渲染',()=>{
  expect(wantsTable('解释毛利率',[compound])).toBe(true);
  expect(wantsTable('一句话解释毛利率，不用详细回答',[compound])).toBe(false);
  const input = '预算建议\n\n| 类别 | 占比 |\n|---|---|\n| 系统 | 50% |\n| 其他 | <script> |\n\n后续建议';
  expect(ensureTable(input)).toBe(input);
  for (const content of [input,ensureTable('定义。口径 [C1]。')]) {
    const html = renderToStaticMarkup(createElement(Fragment,null,renderFormattedAssistantText(content)));
    expect(html).toContain('<table>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('|---');
    expect(html).toContain(content===input?'后续建议':'[C1]');
  }
});
it('语义操作只能更新当前账号的有效目标；拒绝确认保留原值',()=>{
  const book = initialMemory(person);
  add(book,'偏好','默认详细回答','原话');
  const before = structuredClone(book);
  for(const target of [0,999]) applyDecision(book,'以后说重点','来源',{action:'UPDATE',target,values:['默认简洁回答']},()=>false);
  expect(book).toEqual(before);
  applyDecision(book,'以后说重点','来源',{action:'UPDATE',target:0,values:['默认简洁回答']},()=>true);
  expect(memories(book)[0]?.text).toBe('默认简洁回答');
});
it('模型操作校验、普通问答不可假称保存、普通问题遵从表格要求',async()=>{
  const complete = vi.fn().mockResolvedValueOnce('{"intent":"LONG_TERM","span":"移除表格偏好"}')
    .mockResolvedValueOnce('{"action":"DELETE","target":20}')
    .mockResolvedValueOnce('{"answer":"已移除详细回答要求。"}')
    .mockResolvedValueOnce('{"answer":"毛利率的定义。还需核对口径。"}');
  const handler = smartHandler([], [person], {model:'fixture',complete},true);
  const run=(kind:string)=>handler({method:'POST',pathname:'/api/demo/answer',search:'',signal:new AbortController().signal,
    body:{kind,user:person.user_id,company:null,asOf:null,recent:[],tags:[{kind:'偏好',text:compound}],text:kind==='memory'?'移除表格偏好':'解释毛利率'}});
  expect((await run('memory')).status).toBe(422);
  expect((await run('ask')).status).toBe(422);
  expect((await run('ask')).data).toMatchObject({answer:expect.stringContaining('| --- |')});
});

it('重置演示用户时仅财务审核有 IPO 三列表头，不重建已移除的初始条目',()=>{
  const users:Person[]=JSON.parse(readFileSync('user_data/userdata.json','utf8')).users;
  for(const u of users){
    const b=initialMemory(u);
    splitLegacyPreferences(b);
    const texts=memories(b).map(i=>i.text);
    expect(texts.filter(t=>t.includes('核查事项、风险原因、补充材料'))).toHaveLength(u.user_id==='user_audit_fin_001'?1:0);
    if(u.user_id==='user_audit_fin_001')expect(texts).not.toContain('以后查同行业项目的时候，优先推荐这份财务核查清单。');
    if(u.user_id==='user_legal_compliance_003')expect(texts).not.toContain('以后做业务规则法律审查都按这个框架来');
    if(u.user_id==='demo_finance')expect(texts).not.toContain('关联交易');
  }
});
