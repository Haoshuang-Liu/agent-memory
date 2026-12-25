import { AgentRuntime } from '../dist-agent/agent/runtime.js';
import { openStorageDatabase } from '../dist-agent/storage/database.js';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

// The isolated demo owns this root. Never open or seed a colleague's live database.
export async function companyMemory(pages, directory='data/user-workspace/enterprise') {
  const page=pages.find(p=>p.id==='C001_doc_001' && p.page===190);
  const fact=page?.body.match(/报告期各期，公司向合并口径前五大客户合计销售收入[^。]+。/)?.[0];
  if(!fact || !fact.includes('16.13%')) throw Error('缺少招股书第190页的客户集中度原文');
  mkdirSync(directory,{recursive:true});
  const root=realpathSync(directory);
  const db=openStorageDatabase(join(root,'memory.db'));
  const id='C001';
  const now=new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO companies VALUES(?,?,?,?,?)').run(id,'旭阳新材','[]',now,now);
  const exists=db.prepare('SELECT 1 FROM memories WHERE company_id=?').get(id);
  db.close();
  const auth={principal_id:'demo_reader',actor_type:'human',authorized_company_ids:[id],capabilities:['read','write']};
  const subject={type:'company',id};
  // Deterministic extraction from one verified public passage, no remote LLM or SQL memory inserts.
  const adapter={model:'local-verified-passage',async complete(req){
    const prompt=req.messages.at(-1).content;
    const m=/document_id: ([A-Za-z0-9_-]+), chunk_id: ([A-Za-z0-9_-]+)/.exec(prompt);
    if(!m)throw Error('Missing bound source');
    const ref={source_type:'document_chunk',document_id:m[1],chunk_id:m[2]};
    if(prompt.includes('【来源清单（') && prompt.includes(fact))
      return JSON.stringify({company_profile:null,financial_characteristics:[{topic_key:'concentration_dependence',title:'客户集中度与前五大客户销售占比',body_markdown:fact+'[S1]',source_refs:[ref],time_info:null}],major_event:null,tracking_issue:null,review_record:null});
    if(prompt.includes('候选记忆'))return JSON.stringify({decision_status:'decided',action:'ADD',subtype:null,target_memory_id:null,reason:'招股说明书第190页原文',evidence_refs:[ref],proposed_patch:null,suggested_related_memory_ids:[]});
    throw Error('Unexpected extraction request');
  }};
  if(!exists){
    const writer=await AgentRuntime.open({root,auth,allowModelOutbound:true,chatProvider:adapter});
    try{
      const content=Buffer.from('旭阳新材 '+page.title+' · C001_doc_001 · 第190页\n'+fact);
      const saved=await writer.ingestDocument({request_id:'req_customer',source_operation_id:'op_customer_v1',subject,
        file:{filename:'C001_doc_001_p190.md',content,sha256:createHash('sha256').update(content).digest('hex')},
        metadata:{document_type:'basic_info',published_at:page.published_at.slice(0,10)+'T00:00:00.000Z',report_period:null}});
      if(!saved.candidates.some(c=>c.outcome==='committed'))throw Error('Enterprise ingest: '+JSON.stringify(saved).slice(0,550));
    }finally{writer.close()}
  }
  const reader=await AgentRuntime.open({root,auth:{...auth,capabilities:['read']},allowModelOutbound:false});
  return {close:()=>reader.close(),async read(company,query_text,as_of){
    if(company!==id || !/前五大客户|客户集中度|单一客户|客户依赖|企业概览|整体情况|优先核查/.test(query_text))return [];
    const explicit_conditions=/前五大客户|客户集中度|单一客户/.test(query_text)?{topic_keys:['concentration_dependence']}:{};
    return reader.recallCompany({request_id:randomUUID(),subject,query_text,explicit_conditions,as_of,read_scope:'profile'});
  }};
}
