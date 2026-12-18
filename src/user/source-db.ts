import { DatabaseSync } from 'node:sqlite';
import { issuers, type DisclosurePage } from './disclosures.js';
export function readPublicPages(file: string): DisclosurePage[] {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const pages = db
      .prepare(
        'SELECT d.id,d.company_id,d.title,d.published_at,p.page,p.body FROM documents d JOIN pages p ON d.id=p.document_id ORDER BY d.id,p.page',
      )
      .all() as DisclosurePage[];
    if (
      pages.length !== 3519 ||
      new Set(pages.map((p) => p.id)).size !== 45 ||
      pages.some(
        (p) => !issuers.some((c) => c.id === p.company_id) || !p.id.startsWith(p.company_id + '_doc_'),
      )
    )
      throw Error('披露库不完整，请检查 data/screened/sources.sqlite');
    return pages;
  } finally {
    db.close();
  }
}
