import { localVectors } from './user-vectors.mjs';
import { readFileSync } from 'node:fs';
import { PiDeepSeekChatProvider } from '../dist-agent/providers/pi-deepseek-chat.js';
import { createWorkbenchHttpServer } from '../dist-agent/agent/http-server.js';
import { readPublicPages } from '../dist-agent/user/source-db.js';
import { smartHandler } from '../dist-agent/user/smart-demo.js';
export async function startDemo(allowedOrigin, apiKey, model, preferences, python) {
  const provider = new PiDeepSeekChatProvider({apiKey,model});
  const pages = readPublicPages('data/screened/sources.sqlite');
  const people = JSON.parse(readFileSync('user_data/userdata.json', 'utf8')).users;
  return createWorkbenchHttpServer({
    port: 0, allowedOrigin, maxBodyBytes: 48000, maxConcurrentRequests: 3, requestTimeoutMs: 35000,
    handler: smartHandler(pages,people,provider,preferences,localVectors(python)),
  });
}
