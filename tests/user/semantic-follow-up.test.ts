import {it,expect,vi} from 'vitest';
import {recommend,nextQuestion} from '../../src/user/personal-ranking.js';
const input={question:'客户集中度如何？',answer:'关注销售占比',summary:'检查销售占比',recent:['销售占比'],past:[],long:'营收',topics:['财务审核'],allowed:()=>true,candidates:['是否过度依赖少数大买家？','销售占比的变化原因是什么？']};
it('can admit a paraphrase and uses all four features in one local call',async()=>{
  const fn=vi.fn(async()=>[[0.91,0.9,0.9,0.8],[0.2,0.1,0.1,0.1]]);
  expect(nextQuestion(input)).toBe(input.candidates[1]);
  expect(await recommend(input,fn)).toBe(input.candidates[0]);
  expect(fn).toHaveBeenCalledExactlyOnceWith(input.candidates,['客户集中度如何？ 检查销售占比','销售占比','营收','财务审核']);
});
it('rejects low similarity and never embeds blocked, empty or duplicate candidates',async()=>{
  const fn=vi.fn(async(_qs:string[])=>[[0.45,0,0,0]]);
  expect(await recommend({...input,candidates:[input.question,'删除客户记录？','国庆哪天放假？']},fn)).toBeUndefined();
  expect(fn.mock.calls[0]?.[0]).toEqual(['国庆哪天放假？']);
  await recommend({...input,allowed:()=>false},fn);
  expect(fn).toHaveBeenCalledTimes(1);
});
it('uses original lexical ranking on timeout, unavailable or invalid scores',async()=>{
  for(const fn of [async()=>null,async()=>{throw Error()},async()=>[[1]],async()=>[[NaN,1,1,1],[1,1,1,1]]])
    expect(await recommend(input,fn)).toBe(nextQuestion(input));
});
