import { retireDemoFixtures } from './retire-demo-fixtures.mjs';
import { documentChunks } from './user-chunks.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';

function parseFile(name, data) {
  return new Promise((resolve, reject) => {
    const proc = execFile(
      existsSync('.user-parser/bin/python') ? '.user-parser/bin/python' : 'python3',
      ['scripts/user-document.py', name.split('.').pop().toLowerCase()],
      { timeout: 10000, maxBuffer: 600000 },
      (err, out) => (err ? reject(err) : resolve(out.trim())),
    );
    proc.stdin.on('error', reject);
    proc.stdin.end(Buffer.from(data, 'base64'));
  });
}
export function workspace(people, path = 'data/user-workspace/personal.sqlite', warm = () => {}, hooks = {}) {
  if (path !== ':memory:') mkdirSync('data/user-workspace', { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(user_id TEXT PRIMARY KEY, company TEXT, department TEXT, line TEXT, profile TEXT);
    CREATE TABLE IF NOT EXISTS books(user_id TEXT PRIMARY KEY REFERENCES users, revision INTEGER, metadata TEXT, summary TEXT);
    CREATE TABLE IF NOT EXISTS preferences(user_id TEXT, id TEXT, position INTEGER, kind TEXT, content TEXT, version INTEGER, removed INTEGER, payload TEXT, PRIMARY KEY(user_id,id));
    CREATE TABLE IF NOT EXISTS events(user_id TEXT, position INTEGER, payload TEXT, PRIMARY KEY(user_id,position));
    CREATE TABLE IF NOT EXISTS sessions(user_id TEXT,id TEXT,position INTEGER,metadata TEXT,PRIMARY KEY(user_id,id));
    CREATE TABLE IF NOT EXISTS messages(user_id TEXT,session TEXT,position INTEGER,role TEXT,content TEXT,payload TEXT,PRIMARY KEY(user_id,session,position));
    CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,owner TEXT REFERENCES users,scope TEXT,unit TEXT,name TEXT,created TEXT,original BLOB);
    CREATE TABLE IF NOT EXISTS chunks(id INTEGER PRIMARY KEY,file TEXT REFERENCES files ON DELETE CASCADE,part INTEGER,content TEXT);
    CREATE INDEX IF NOT EXISTS files_unit ON files(scope,unit,created DESC);
    CREATE INDEX IF NOT EXISTS chunks_file ON chunks(file,part);
    CREATE TABLE IF NOT EXISTS org_memories(
      file_id TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
      status TEXT NOT NULL, card TEXT, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS tool_traces(
      trace_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,session_id TEXT,kind TEXT,status INTEGER,
      duration_ms REAL,detail TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS trace_user ON tool_traces(user_id,created);
    CREATE INDEX IF NOT EXISTS messages_by_session ON messages(user_id,session,position);
    CREATE VIRTUAL TABLE IF NOT EXISTS terms USING fts5(tokens);
  `);
  const sql = (s) => db.prepare(s);
  sql("UPDATE org_memories SET status='failed' WHERE status='pending'").run();
  db.function('question_terms', { deterministic:true }, text=>terms(text.slice(0,500)).join(' '));
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS question_index USING fts5(words);
    CREATE TRIGGER IF NOT EXISTS question_insert AFTER INSERT ON messages WHEN new.role='user' BEGIN
      INSERT INTO question_index(rowid,words) VALUES(new.rowid,question_terms(new.content));
    END;
    CREATE TRIGGER IF NOT EXISTS question_remove AFTER DELETE ON messages WHEN old.role='user' BEGIN
      DELETE FROM question_index WHERE rowid=old.rowid;
    END;
    CREATE TRIGGER IF NOT EXISTS question_update AFTER UPDATE ON messages BEGIN
      DELETE FROM question_index WHERE rowid=old.rowid;
      INSERT INTO question_index(rowid,words) SELECT new.rowid,question_terms(new.content) WHERE new.role='user';
    END;
    CREATE INDEX IF NOT EXISTS recent_questions ON messages(user_id,role);
    CREATE TABLE IF NOT EXISTS vector_deletions(file TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY);
  `);
  if(!sql("SELECT 1 FROM migrations WHERE name='question_index'").get())transaction(()=>{
    db.exec("INSERT OR REPLACE INTO question_index(rowid,words) SELECT rowid,question_terms(content) FROM messages WHERE role='user'; INSERT INTO migrations VALUES('question_index')");
  });
  transaction(() => retireDemoFixtures(db));
  const accounts = new Map();
  for (const p of people) {
    const user = p.user_id,
      company = p.basic_info.company || '北京证券交易所',
      department = p.basic_info.department,
      line = p.basic_info.line || p.basic_info.position;
    sql('INSERT OR REPLACE INTO users VALUES(?,?,?,?,?)').run(
      user,
      company,
      department,
      line,
      JSON.stringify(p.basic_info),
    );
    const units = {
      personal: user,
      line: JSON.stringify([company, department, line]),
      department: JSON.stringify([company, department]),
      company,
    };
    const scopes = ['company', 'department', 'line', 'personal'];
    accounts.set(user, { units, scopes, path: [company, department, line, user] });
  }
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  async function purge(id){
    if(hooks.drop && await hooks.drop(id))sql('DELETE FROM vector_deletions WHERE file=?').run(id);
  }
  if(hooks.drop)for(const row of sql('SELECT file FROM vector_deletions').all())void purge(row.file).catch(()=>{});
  function saveTrace(id,user,session,kind,status,ms,detail){
    if(!accounts.has(user))return;
    sql('INSERT INTO tool_traces(trace_id,user_id,session_id,kind,status,duration_ms,detail) VALUES(?,?,?,?,?,?,?)')
      .run(id,user,session??null,kind,status,ms,JSON.stringify(detail));
  }
  function interests(user,topics) {
    const recent=sql(`SELECT session,content FROM messages WHERE user_id=? AND role='user'
      ORDER BY rowid DESC LIMIT 80`).all(user);
    const blocked=sql('SELECT content FROM preferences WHERE user_id=? AND removed=1').all(user);
    const dismissed=JSON.parse(sql('SELECT metadata FROM books WHERE user_id=?').get(user)?.metadata||'{}').dismissed||[];
    return topics.filter(t=>!blocked.some(b=>b.content.includes(t))&&!dismissed.some(b=>b.includes(t))).map(topic=>{
      const sessions=new Set();
      let score=0;
      recent.forEach(({session,content},i)=>{
        if(!content.includes(topic)||/不外发|保密|隐私|不要|取消|删除|忘记|临时|这次|本次|记住|笔记/.test(content))return;
        if(!sessions.has(session))score+=Math.pow(0.97,i);
        sessions.add(session);
      });
      return {topic,score:Math.round(score*100)/100,count:sessions.size};
    }).filter(t=>t.count>=2).sort((a,b)=>b.score-a.score).slice(0,5);
  }
  function older(user,query,exclude) {
    const expr=terms(query).slice(0,50).map(t=>'"'+t+'"').join(' OR ');
    if(!expr)return [];
    return sql(`SELECT q.session,a.payload AS answer,q.payload AS question,s.metadata
      FROM question_index JOIN messages q ON q.rowid=question_index.rowid
      JOIN sessions s ON s.user_id=q.user_id AND s.id=q.session
      JOIN messages a ON a.user_id=q.user_id AND a.session=q.session AND a.position=q.position+1
      WHERE question_index MATCH ? AND q.user_id=? AND q.session<>? AND a.role='assistant'
      ORDER BY rank LIMIT 16`).all(expr,user,exclude??'').map(r=>({
        ...JSON.parse(r.metadata),id:r.session,messages:[JSON.parse(r.question),JSON.parse(r.answer)]
      }));
  }
  function read(user,lazy=false) {
    const row = sql('SELECT * FROM books WHERE user_id=?').get(user);
    if (!row) return { revision: 0 };
    const rows = (table) => sql('SELECT * FROM ' + table + ' WHERE user_id=? ORDER BY position').all(user);
    const unpack = (r) => JSON.parse(r.payload);
    const selected=JSON.parse(row.metadata).lastChat;
    const load=sql('SELECT payload FROM messages WHERE user_id=? AND session=? ORDER BY position');
    const chats = rows('sessions').map((s,i) => {
      const deferred=lazy && i>=10 && s.id!==selected && s.id!=='session-new-1';
      return {...JSON.parse(s.metadata),...(deferred?{deferred:true}:{}),
        messages:deferred?[]:load.all(user,s.id).map(unpack)};
    });
    return {
      revision: row.revision,
      book: {
        ...JSON.parse(row.metadata),
        aiSummary: JSON.parse(row.summary) ?? undefined,
        items: rows('preferences').map(unpack),
        log: rows('events').map(unpack),
        chats,
      },
    };
  }
  function write(user, rev, { items, log, chats = [], aiSummary, ...metadata }) {
    return transaction(() => {
      const current = sql('SELECT revision FROM books WHERE user_id=?').get(user)?.revision ?? 0;
      if (current !== rev) return { status: 409, data: { error: 'STALE' } };
      if(!Array.isArray(items)||!Array.isArray(log)||!Array.isArray(chats))throw Error();
      const unique=rows=>new Set(rows.map(r=>r.id)).size===rows.length &&
        rows.every(r=>typeof r.id==='string' && r.id.length>0 && r.id.length<=200);
      if(!unique(items)||!unique(chats))throw Error();
      const old=new Map(sql('SELECT id,version,content,removed FROM preferences WHERE user_id=?').all(user).map(x=>[x.id,x]));
      for(const m of items){
        if(!['偏好','关注','待办','笔记','成果'].includes(m.kind)||!Number.isSafeInteger(m.version)||m.version<1||
          typeof m.text!=='string'||!m.text.trim()||m.text.length>2000||(m.removed!==undefined && typeof m.removed!=='boolean'))throw Error();
        const prior=old.get(m.id);
        if(prior && (m.version<prior.version ||
          (m.version===prior.version && (prior.content!==m.text || prior.removed!==+!!m.removed))))throw Error();
        old.delete(m.id);
      }
      // An existing preference must be removed through a versioned tombstone.
      if(old.size)throw Error();
      const json = JSON.stringify;
      sql('INSERT OR REPLACE INTO books VALUES(?,?,?,?)').run(
        user,
        rev + 1,
        json(metadata),
        json(aiSummary ?? null),
      );
      sql('DELETE FROM events WHERE user_id=? AND position>=?').run(user, log.length);
      const item = sql(`INSERT INTO preferences VALUES(?,?,?,?,?,?,?,?)
        ON CONFLICT(user_id,id) DO UPDATE SET position=excluded.position,kind=excluded.kind,
          content=excluded.content,version=excluded.version,removed=excluded.removed,payload=excluded.payload
        WHERE preferences.position<>excluded.position OR preferences.payload<>excluded.payload`);
      const event = sql(
        'INSERT INTO events VALUES(?,?,?) ON CONFLICT(user_id,position) DO UPDATE SET payload=excluded.payload WHERE events.payload<>excluded.payload',
      );
      items.forEach((m, i) => item.run(user, m.id, i, m.kind, m.text, m.version, +!!m.removed, json(m)));
      log.forEach((e, i) => event.run(user, i, json(e)));
      const keep = new Set(chats.map((c) => c.id));
      for (const { id } of sql('SELECT id FROM sessions WHERE user_id=?').all(user)) {
        if (!keep.has(id)) {
          sql('DELETE FROM messages WHERE user_id=? AND session=?').run(user, id);
          sql('DELETE FROM sessions WHERE user_id=? AND id=?').run(user, id);
        }
      }
      const message = sql(
        'INSERT INTO messages VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,session,position) DO UPDATE SET role=excluded.role,content=excluded.content,payload=excluded.payload WHERE messages.payload<>excluded.payload',
      );
      const session = sql(
        'INSERT INTO sessions VALUES(?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET position=excluded.position,metadata=excluded.metadata WHERE sessions.position<>excluded.position OR sessions.metadata<>excluded.metadata',
      );
      chats.forEach(({ messages, deferred, storedPrefix = 0, ...s }, i) => {
        if(deferred){
          if(messages.length || !sql('UPDATE sessions SET position=? WHERE user_id=? AND id=?').run(i,user,s.id).changes)throw Error();
          return;
        }
        if (!Number.isSafeInteger(storedPrefix) || storedPrefix < 0) throw Error();
        if (
          storedPrefix &&
          sql('SELECT COALESCE(MAX(position)+1,0) AS n FROM messages WHERE user_id=? AND session=?').get(
            user,
            s.id,
          ).n !== storedPrefix
        )
          throw Error();
        session.run(user, s.id, i, json(s));
        if (!storedPrefix)
          sql('DELETE FROM messages WHERE user_id=? AND session=? AND position>=?').run(
            user,
            s.id,
            messages.length,
          );
        messages.forEach((m, j) => message.run(user, s.id, storedPrefix + j, m.role, m.text, json(m)));
      });
      return { status: 200, data: { revision: rev + 1 } };
    });
  }
  const access = `((scope='personal' AND unit=?) OR (scope='line' AND unit=?)
    OR (scope='department' AND unit=?) OR (scope='company' AND unit=?))`;
  const args = (user) => {
    const { personal, line, department, company } = accounts.get(user).units;
    return [personal, line, department, company];
  };
  // Revalidate only the source IDs of candidate answers, independent of keyword ranking.
  function visibleFiles(user, ids) {
    if (!ids.length) return [];
    return sql('SELECT id FROM files WHERE id IN (SELECT value FROM json_each(?)) AND ' + access)
      .all(JSON.stringify(ids), ...args(user)).map(row => row.id);
  }
  function fragments(user, query) {
    const expr = terms(query)
      .slice(0, 60)
      .map((t) => '"' + t + '"')
      .join(' OR ');
    const select =
      'SELECT c.id,c.file,c.content,c.part,f.name,f.scope FROM chunks c JOIN files f ON f.id=c.file ';
    const matches = expr
      ? sql(
          select +
            'JOIN terms ON terms.rowid=c.id WHERE ' +
            access +
            ' AND terms MATCH ? ORDER BY rank LIMIT 24',
        ).all(...args(user), expr)
      : [];
    const recent = sql(select + ' WHERE ' + access + ' ORDER BY f.created DESC,c.part LIMIT 24').all(
      ...args(user),
    );
    return [...matches, ...recent.filter((c) => !matches.some((m) => m.id === c.id))].slice(0, 32);
  }
  let queue=Promise.resolve();
  function schedule(id) {
    queue=queue.then(async()=>{
      const parts=sql('SELECT part,content FROM chunks WHERE file=? ORDER BY part').all(id);
      if(!parts.length)return;
      try{
        // Stratify locally, retaining at most the existing twelve-chunk budget.
        const selected=parts.length<=12?parts:Array.from({length:12},(_,i)=>{
          const group=parts.slice(Math.floor(i*parts.length/12),Math.floor((i+1)*parts.length/12));
          const score=p=>Math.min(240,p.content.length)+20*(p.content.match(/要求|核查|重点|风险|说明|规定|应当|安排/g)||[]).length;
          return group.sort((a,b)=>score(b)-score(a))[0];
        });
        const card={...await hooks.summarize(selected),totalParts:parts.length};
        sql("UPDATE org_memories SET status='ready',card=?,updated=CURRENT_TIMESTAMP WHERE file_id=?")
          .run(JSON.stringify(card),id);
      }catch{
        sql("UPDATE org_memories SET status='failed' WHERE file_id=?").run(id);
      }
    }).catch(()=>{});
  }
  function cards(user,ids){
    if(!ids.length)return [];
    return sql("SELECT id,card FROM files JOIN org_memories ON id=file_id WHERE status='ready' AND id IN (SELECT value FROM json_each(?)) AND "+access)
      .all(JSON.stringify(ids),...args(user)).map(row=>({id:row.id,...JSON.parse(row.card)}));
  }
  async function handle({ body: b, pathname, method }) {
    const user = b?.user,
      account = accounts.get(user);
    if (method !== 'POST' || !account) return { status: 403, data: {} };
    try {
      if(pathname==='/api/demo/book' && b.action==='search')
        return {status:200,data:{hits:older(user,b.text,b.session)}};
      if(pathname==='/api/demo/book' && b.action==='page'){
        if(!Number.isSafeInteger(b.offset)||b.offset<0)throw Error();
        const rows=sql('SELECT payload FROM messages WHERE user_id=? AND session=? AND position>=? ORDER BY position LIMIT 101').all(user,b.session,b.offset);
        return {status:200,data:{messages:rows.slice(0,100).map(m=>JSON.parse(m.payload)),more:rows.length>100,
          revision:sql('SELECT revision FROM books WHERE user_id=?').get(user)?.revision}};
      }
      if (pathname === '/api/demo/book')
        return b.book ? write(user, b.revision, b.book) : { status: 200, data: read(user,b.lazy===true) };
      if (pathname !== '/api/demo/files') return { status: 404, data: {} };
      if (b.action === 'upload') {
        if (
          !account.scopes.includes(b.scope) ||
          b.consent !== true ||
          typeof b.name !== 'string' ||
          !/^.{1,120}\.(txt|md|pdf|docx)$/i.test(b.name) ||
          typeof b.data !== 'string' ||
          b.data.length > 2800000
        )
          throw Error();
        const content = await parseFile(b.name, b.data);
        if (!content || content.length > 100000) throw Error();
        const texts = [];
        const id = randomUUID();
        transaction(() => {
          sql('INSERT INTO files VALUES(?,?,?,?,?,?,?)').run(
            id,
            user,
            b.scope,
            account.units[b.scope],
            b.name,
            new Date().toISOString(),
            Buffer.from(b.data, 'base64'),
          );
          if(b.extract===true && hooks.summarize)
            sql("INSERT INTO org_memories(file_id,status) VALUES(?,'pending')").run(id);
          for (const [i,part] of documentChunks(content).entries()) {
            texts.push(
              part
                .replace(/https?:\/\/\S+|www\.\S+|原文链接|网页打印版|官网公告正文/g, ' ')
                .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
                .trim(),
            );
            const result = sql('INSERT INTO chunks(file,part,content) VALUES(?,?,?)').run(
              id,
              i + 1,
              part,
            );
            sql('INSERT INTO terms(rowid,tokens) VALUES(?,?)').run(
              result.lastInsertRowid,
              terms(texts[texts.length-1]).join(' '),
            );
          }
        });
        warm(texts,id);
        if(b.extract===true && hooks.summarize)schedule(id);
      } else if(b.action==='extract'){
        if(!hooks.summarize||b.consent!==true||!sql('SELECT id FROM files WHERE id=? AND owner=?').get(b.id,user))throw Error();
        const queued=sql("INSERT INTO org_memories(file_id,status) VALUES(?,'pending') ON CONFLICT(file_id) DO UPDATE SET status='pending',card=NULL WHERE status!='pending'").run(b.id);
        if(queued.changes)schedule(b.id);
      } else if (b.action === 'delete'){
        transaction(() => {
          if (!sql('SELECT id FROM files WHERE id=? AND owner=?').get(b.id, user)) throw Error();
          sql('DELETE FROM terms WHERE rowid IN(SELECT id FROM chunks WHERE file=?)').run(b.id);
          if(hooks.drop)sql('INSERT OR IGNORE INTO vector_deletions VALUES(?)').run(b.id);
          sql('DELETE FROM files WHERE id=?').run(b.id);
        });
        await purge(b.id).catch(()=>{});
      }
      const files = sql(
        'SELECT id,name,scope,owner,status,card,(SELECT substr(content,1,100) FROM chunks WHERE file=f.id AND part=1) AS preview FROM files f LEFT JOIN org_memories ON f.id=file_id WHERE ' +
          access +
          ' ORDER BY created DESC',
      ).all(...args(user));
      for(const f of files)f.card=f.card?JSON.parse(f.card):null;
      return { status: 200, data: { files, scopes: account.scopes, path: account.path } };
    } catch {
      return { status: 400, data: { error: 'INVALID' } };
    }
  }
  return { handle, interests, fragments, visibleFiles, cards, saveTrace, settled:()=>queue, close: () => db.close() };
}
function terms(s) {
  return (s.toLowerCase().match(/[a-z0-9]+|[\u3400-\u9fff]+/g) || []).flatMap((w) =>
    /^[a-z0-9]/.test(w) || w.length === 1
      ? [w]
      : Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2)),
  );
}
