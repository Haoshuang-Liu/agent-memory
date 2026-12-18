import type { Book } from '../../../src/user/memory.js';
let database: Promise<IDBDatabase> | undefined;
export function store(id: string, value?: Book): Promise<Book | undefined> {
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
