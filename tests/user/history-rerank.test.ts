import { expect, it } from 'vitest';
import { rank } from '../../src/user/personal-ranking.js';
const query='如果怀疑控股股东借其他公司把钱转走，应该从账户转账路径和资金回流中找哪些信号？';
const related={text:'大股东通过关联方占用公司资金，银行流水中通常会出现什么特征？短期回流形成闭环。'};
const budget={text:'我刚接手部门预算跟踪，先核对哪些数据，哪些差异需要单独解释？'};
it('rejects filler-only matches before the cross encoder',async()=>{
  let seen:string[]=[];
  const r=await rank(query,[related,budget],'','',async()=>[0.73,0.62],2,'history',async(_,rows)=>{
    seen=rows;return [1];
  });
  expect(seen).toEqual([related.text]);
  expect(r.hits).toEqual([related]);
  expect(r.reasons[0]).toContain('精排');
});
it('truncates a weaker runner-up without independent topic evidence',async()=>{
  const r=await rank('付款异常原因',[{text:'回收时间'},{text:'其他情况'}],'','',async()=>[0.96,0.66],2,'history');
  expect(r.hits.map(x=>x.text)).toEqual(['回收时间']);
});
it('only reranks five and lets pair relevance change the winner',async()=>{
  const rows=Array.from({length:8},(_,i)=>({text:'历史记录'+i}));
  let count=0;
  const r=await rank(query,rows,'','',async()=>rows.map(()=>0.74),2,'history',async(_,docs)=>{
    count=docs.length;return [-5,5,-5,-5,-5];
  });
  expect(count).toBe(5);
  expect(r.hits).toEqual([rows[1]]);
});
it('preserves distinct well-supported candidates and handles invalid scores',async()=>{
  const rows=[{text:'应收账款账龄变化'},{text:'客户集中度走势'}];
  const r=await rank('应收账款与客户集中度',rows,'','',async()=>[0.96,0.48],2,'history',async()=>[NaN]);
  expect(r.rerankFallback).toBe(true);
  expect(r.hits).toHaveLength(2);
});
it('preserves a qualified paraphrase even if the summary only contains a caveat',async()=>{
  const short={text:'大股东通过关联方占用公司资金，银行流水中通常会出现什么特征？ 核查时应结合合同、审批、账务和关联方清单交叉验证，单凭流水特征不能直接认定占用。'};
  const r=await rank(query,[short,budget],'','',async()=>[0.745,0.643],2,'history',
    async(_,texts)=>texts.map(()=>-5.439));
  expect(r.hits).toEqual([short]);
});
it('does not force a result when every candidate fails the relevance gate',async()=>{
  const r=await rank(query,[budget],'','',async()=>[0.643],2,'history',async()=>[5]);
  expect(r.hits).toEqual([]);
});
