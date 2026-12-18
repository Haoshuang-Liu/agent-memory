import {identify,disclosureAnswer,type DisclosurePage} from './disclosures.js';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { idSchema } from '../domain/primitives.js';
import type { ChatCompletionProvider } from '../providers/llm-chat.js';
import { active, command, type Book, type Person } from './memory.js';
import { summarize } from './summary.js';
import { temporary } from './preferences.js';

export const inputSchema = z
  .object({ session: idSchema, request: idSchema, text: z.string().trim().min(1).max(2000) })
  .strict();
type Input = z.infer<typeof inputSchema>;
export type Pair = Input & {
  answer: string;
  time: string;
  method: 'local' | 'model' | 'offline' | 'fallback';
};

export class ConversationStore {
  constructor(
    private db: DatabaseSync,
    private owner: string,
    private key: Buffer,
  ) {
    db.exec(`CREATE TABLE IF NOT EXISTS personal_turns (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT NOT NULL,session TEXT NOT NULL,
 request TEXT NOT NULL,payload BLOB NOT NULL,UNIQUE(owner,request));
 CREATE INDEX IF NOT EXISTS turns_by_session ON personal_turns(owner,session,seq);`);
  }
  private aad(session: string, request: string) {
    return Buffer.from(JSON.stringify(['chat-v1', this.owner, session, request]));
  }
  private decode(row: Record<string, unknown>): Pair {
    const bytes = Buffer.from(row.payload as Uint8Array);
    const decipher = createDecipheriv('aes-256-gcm', this.key, bytes.subarray(0, 12));
    decipher.setAAD(this.aad(String(row.session), String(row.request)));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
  }
  last(session?: string, limit = 200) {
    const rows = session
      ? this.db
          .prepare('SELECT * FROM personal_turns WHERE owner=? AND session=? ORDER BY seq DESC LIMIT ?')
          .all(this.owner, session, limit)
      : this.db
          .prepare('SELECT * FROM personal_turns WHERE owner=? ORDER BY seq DESC LIMIT ?')
          .all(this.owner, limit);
    return rows.map((r) => this.decode(r)).reverse();
  }
  prior(request: string) {
    const row = this.db
      .prepare('SELECT * FROM personal_turns WHERE owner=? AND request=?')
      .get(this.owner, request);
    return row ? this.decode(row) : undefined;
  }
  append(pair: Pair) {
    const iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(this.aad(pair.session, pair.request));
    const content = Buffer.concat([cipher.update(JSON.stringify(pair)), cipher.final()]);
    this.db
      .prepare('INSERT INTO personal_turns(owner,session,request,payload) VALUES(?,?,?,?)')
      .run(this.owner, pair.session, pair.request, Buffer.concat([iv, cipher.getAuthTag(), content]));
  }
}

export async function respond(
  person: Person,
  book: Book,
  input: Input,
  previous: Pair[],
  provider?: ChatCompletionProvider,
  pages:DisclosurePage[]=[],
) {
  const text = input.text;
  let method: Pair['method'] = 'local';
  let answer = /^(我的用户摘要|我的画像|用户摘要|我的记忆|你对我了解多少)[？?]?$/.test(text)
    ? summarize(person, book)
    : command(book, text);
  // Explicit writes, work notes and recaps never require a model.
  if (!answer && /^(继续上次|回顾上次|总结上次|上次聊了什么)/.test(text)) {
    const last = previous.filter((p) => !/^继续上次|^回顾上次|^总结上次|^上次聊/.test(p.text)).at(-1);
    answer = last
      ? '上次提问：' + last.text + '\n当时的回复（仅供回顾）：' + last.answer.slice(0, 600)
      : '当前会话没有可回顾的提问。';
  }
  const companies=identify(text);
  if(!answer&&companies.length){
    const target=companies[0]!;
    answer=companies.length>1?'请一次选择一家企业。':pages.some(p=>p.company_id===target.id)
      ?disclosureAnswer(pages,target.id,text,person,book).answer:'当前没有该企业的可用授权资料。';
  }
  const analyze =
    !answer && !temporary(text) && !/笔记|待办|我的记忆|我的画像|忘记|删除|记住/.test(text);
  if (!answer && provider) {
    try {
      const context = previous
        .filter((p) => p.method === 'model')
        .slice(-3)
        .map((p) => [p.text, p.answer.slice(0, 1200)]);
      const preferences = active(book)
        .filter((i) => i.kind === '关注' || i.kind === '偏好')
        .slice(0, 8)
        .map((i) => i.text.slice(0, 80));
      answer = (
        await provider.complete({
          temperature: 0,
          messages: [
            {
              role: 'system',
              content:
                '你是个人工作助手。用中文回答。历史、偏好仅为参考数据，当前明确要求优先。没有企业档案或工具权限，不能声称已查询、发送、存储或执行任务；未知信息明确说明。',
            },
            { role: 'user', content: JSON.stringify({ context, preferences, question: text }) },
          ],
        })
      )
        .trim()
        .slice(0, 12000);
      if (!answer) throw new Error('empty');
      method = 'model';
    } catch {
      method = 'fallback';
      answer = '模型调用未成功，已保留提问。请检查本机配置或稍后重试。';
    }
  }
  if (!answer) {
    method = 'offline';
    answer = '当前处于本机规则模式，可以记录偏好、笔记和待办。开放式问答需要启用 DeepSeek。';
  }
  const pair: Pair = { ...input, answer, method, time: new Date().toISOString() };
  return { pair, analyze };
}
