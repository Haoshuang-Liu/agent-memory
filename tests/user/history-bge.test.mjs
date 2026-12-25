import test from 'node:test';
import assert from 'node:assert/strict';
import {historyReranker} from '../../scripts/history-rerank.mjs';
const settings={USER_BGE_RERANK:'1',SILICONFLOW_API_KEY:'test'};
const run=(_,fn)=>fn();
const local=async()=>[3,4];
const call=(request,cfg=settings)=>historyReranker(cfg,local,run,request,15)('q',['a','b']);
test('BGE restores original order and preserves scores after sigmoid',async()=>{
  const scores=await call(async(url,opts)=>{
    assert.equal(JSON.parse(opts.body).model,'BAAI/bge-reranker-v2-m3');
    return Response.json({results:[{index:1,relevance_score:0.9},{index:0,relevance_score:0.2}]});
  });
  assert.deepEqual(scores.map(x=>Math.round(100/(1+Math.exp(-x)))),[20,90]);
});
for(const [name,fn] of Object.entries({
  network:async()=>{throw Error()},timeout:async(_,o)=>new Promise((_,reject)=>{
    const timer=setTimeout(()=>reject(Error('late')),500);
    o.signal.onabort=()=>{clearTimeout(timer);reject(Error('timeout'))};
  }),rateLimit:async()=>new Response(null,{status:429}),server:async()=>new Response(null,{status:503}),
  malformed:async()=>new Response('bad'),partial:async()=>Response.json({results:[]}),
  duplicate:async()=>Response.json({results:[0,0].map(index=>({index,relevance_score:0.2}))}),
  invalid:async()=>Response.json({results:[0,1].map(index=>({index,relevance_score:2}))})
}))test(name+' falls back to MiniLM',async()=>assert.deepEqual(await call(fn),[3,4]));
test('missing key or disabled never contacts provider',async()=>{
 let calls=0;
 for(const cfg of [{USER_BGE_RERANK:'1'},{...settings,USER_BGE_RERANK:'0'}])
   assert.deepEqual(await call(()=>{calls++},cfg),[3,4]);
 assert.equal(calls,0);
});
