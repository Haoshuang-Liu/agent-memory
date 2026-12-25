import type { PersonalBook } from './personal-history.js';
import { request } from './smart-client.js';
import type { Book } from '../../../src/user/memory.js';
let database: Promise<IDBDatabase> | undefined;
function legacy(id: string, value?: Book): Promise<Book | undefined> {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('research-demo-personal-v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('books');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  return database.then(
    (db) =>
      new Promise<Book | undefined>((resolve, reject) => {
        const tx = db.transaction('books', value ? 'readwrite' : 'readonly');
        const books = tx.objectStore('books');
        const request = value ? books.put(value, id) : books.get(id);
        tx.oncomplete = () => resolve(value ?? request.result);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

// Demo resets must start from the curated seed, never a stale IndexedDB snapshot.
// Compare only against the last acknowledged revision. Changed prefixes use full replacement.
const snapshots = new Map<string, Map<string, string[]>>();
function signatures(book: PersonalBook) {
  return new Map((book.chats ?? []).map((c) => [c.id, c.messages.map((m) => JSON.stringify(m))]));
}
const revisions = new Map<string, number>();
const pending = new Map<string, Promise<unknown>>();
export function store(id: string, value?: Book): Promise<Book | undefined> {
  if (import.meta.env.MODE !== 'demo') return legacy(id, value);
  const user = id.replace(/^disclosures-v1-/, '');
  const task = async () => {
    if (!value) {
      const result = await request<{ revision: number; book?: Book }>('demo/book', { user, lazy:true });
      revisions.set(user, result.revision);
      snapshots.delete(user);
      if (result.book) {
        snapshots.set(user, signatures(result.book));
        return result.book;
      }
      return undefined;
    }
    const revision = revisions.get(user);
    if (revision === undefined) throw Error('未载入工作区');
    const next = signatures(value);
    const chats = (value as PersonalBook).chats?.map((c) => {
      const old = snapshots.get(user)?.get(c.id);
      const now = next.get(c.id)!;
      if (!old?.length || !old.every((v, i) => v === now[i])) return c;
      return { ...c, storedPrefix: old.length, messages: c.messages.slice(old.length) };
    });
    const result = await request<{ revision: number }>('demo/book', {
      user,
      revision,
      book: { ...value, chats },
    });
    snapshots.set(user, next);
    revisions.set(user, result.revision);
    return value;
  };
  const job = (pending.get(user) ?? Promise.resolve()).then(task, task);
  pending.set(user, job);
  return job;
}

export async function loadDeferred(id:string, chat:import('./chat-types.js').ChatSessionView) {
  await pending.get(id);
  const revision=revisions.get(id);
  const messages: typeof chat.messages=[];
  do {
    const page=await request<{messages:typeof messages;more:boolean;revision:number}>('demo/book',{
      user:id.replace(/^disclosures-v1-/,''),action:'page',session:chat.id,offset:messages.length,
    });
    if(page.revision!==revision || revisions.get(id)!==revision)throw Error('STALE');
    messages.push(...page.messages);
    if(!page.more)break;
  }while(true);
  chat.messages=messages;
  delete chat.deferred;
  snapshots.get(id)?.set(chat.id,messages.map(m=>JSON.stringify(m)));
  return {...chat};
}
