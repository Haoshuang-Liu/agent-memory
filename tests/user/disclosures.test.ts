import { expect, it, afterAll } from 'vitest';
import { existsSync } from 'node:fs';
import { readPublicPages } from '../../src/user/source-db.js';
import { searchDisclosures } from '../../src/user/disclosures.js';
import { installPublicLibrary } from '../../web/src/services/public-library.js';
import { demoMemoryClient } from '../../web/src/services/demo-memory-client.js';
import { defaultWorkbenchServices } from '../../web/src/services/workbench-services.js';
import { personalTurn } from '../../web/src/services/personal-demo.js';
import { respond } from '../../src/user/conversations.js';
import { initialize, type Person } from '../../src/user/memory.js';
const path = 'data/screened/sources.sqlite';
const person: Person = {
  user_id: 'test',
  basic_info: { position: '财务审核', department: '测试', education: '', certification: [] },
  conversation_history: [],
};
afterAll(() => demoMemoryClient.resetDemoState());
it.skipIf(!existsSync(path))('公开披露库的四个主体在两个入口命中一致并带有物理页码', async () => {
  const pages = readPublicPages(path);
  installPublicLibrary(pages);
  const snap = defaultWorkbenchServices.getInitialSnapshot!();
  expect(snap.companies.map((c) => c.company_id)).toEqual(['C001', 'C002', 'C003', 'C004']);
  expect(snap.companyCards).toHaveLength(4);
  for (const [text, doc, phrase] of [
    ['旭阳新材前五大客户占比是多少', 'C001_doc_001', '16.06%'],
    ['广道数字什么时候摘牌', 'C002_doc_020', '2026 年 1 月 5 日'],
    ['华鲁恒升二元酸何时投产', 'C003_doc_003', '进入试生产'],
    ['宁波方正为何终止重组', 'C004_doc_004', '未能就本次交易'],
  ] as const) {
    const book = initialize(person);
    const demo = personalTurn(person, book, { text, asOf: null, sessionCompanyIds: [] })!;
    const backend = await respond(
      person,
      book,
      { text, session: 's', request: 'r' },
      [],
      undefined,
      pages,
    );
    expect(backend.pair.answer).toEqual(demo.assistant_message.text);
    expect(backend.pair.answer).toContain(phrase);
    expect(demo.assistant_message.citations?.[0]?.source_id).toBe(doc);
    expect(demo.assistant_message.citations?.every((c) => c.company_id === doc.slice(0, 4))).toBe(true);
  }
  expect(
    searchDisclosures(pages, 'C001', '旭阳新材', person, initialize(person), '2020-01-01'),
  ).toHaveLength(0);
});
