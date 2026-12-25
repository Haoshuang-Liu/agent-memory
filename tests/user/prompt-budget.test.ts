import { test, expect } from 'vitest';
import { fitPrompt } from '../../src/user/prompt-budget.js';
test('token budget accepts the boundary even when bytes exceed limit',async()=>{
  const obj={question:'客户占比 16.13%'};
  expect(await fitPrompt('系统',obj,{limit:10,count:async()=>10})).toBe(JSON.stringify(obj));
});
test('prunes pairs before earlier turns and protects evidence',async()=>{
  const obj={pastAnswers:['a','b'],pastQuestions:['A','B'],previousQuestions:['old','new'],evidence:['C1']};
  const seen: unknown[]=[];
  await fitPrompt('system',obj,{limit:1,count:async(_,s)=>{seen.push(JSON.parse(s));return 5-seen.length}});
  expect(seen[1]).toMatchObject({pastAnswers:['a'],pastQuestions:['A'],previousQuestions:['old','new']});
  expect(obj).toEqual({pastAnswers:[],pastQuestions:[],previousQuestions:['new'],evidence:['C1']});
});
test('stops if required data alone is over budget',async()=>{
  await expect(fitPrompt('s',{question:'Q'},{limit:1,count:async()=>2})).rejects.toThrow('context budget');
});
test('worker failure cannot bypass the limit',async()=>{
  await expect(fitPrompt('s',{question:'Q'},{limit:1,count:async()=>null})).rejects.toThrow('context budget');
});
