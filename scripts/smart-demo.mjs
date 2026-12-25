import { demoAccounts } from '../dist-agent/user/demo-accounts.js';
import { workspace } from './user-workspace.mjs';
import { localVectors } from './user-vectors.mjs';
import { readFileSync } from 'node:fs';
import { PiDeepSeekChatProvider } from '../dist-agent/providers/pi-deepseek-chat.js';
import { createWorkbenchHttpServer } from '../dist-agent/agent/http-server.js';
import { readPublicPages } from '../dist-agent/user/source-db.js';
import { companyMemory } from './company-memory.mjs';
import { orchestrate, extractCard } from './memory-orchestrator.mjs';
export async function startDemo(allowedOrigin, apiKey, model, preferences, python, prices={}) {
  const provider = new PiDeepSeekChatProvider({ apiKey, model });
  const pages = readPublicPages('data/screened/sources.sqlite');
  const people = demoAccounts(JSON.parse(readFileSync('user_data/userdata.json', 'utf8')).users);
  const vectors = localVectors(python);
  const company=await companyMemory(pages).catch(e=>{
    console.warn('演示企业记忆未就绪，继续使用原始披露。',e.code||e.name);
    return null;
  });
  const storage=workspace(people,undefined,undefined,{
    summarize:parts=>extractCard(provider,parts),
    drop:id=>vectors.drop(id),
  });
  const answer=orchestrate({provider,storage,company,pages,people,preferences,vectors,prices});
  const server=await createWorkbenchHttpServer({
    port: 0,
    allowedOrigin,
    maxBodyBytes: 8388608,
    maxConcurrentRequests: 3,
    requestTimeoutMs: 35000,
    handler: (req) =>
      ['/api/demo/book', '/api/demo/files'].includes(req.pathname) ? storage.handle(req) : answer(req),
  });
  return {origin:server.origin,async close(){
    await server.close();await storage.settled();storage.close();company?.close();vectors.close();
  }};
}
