import { clean, issuers, type DisclosurePage } from '../../../src/user/disclosures.js';
import type { CompanyDataset } from './demo-data.js';
import { demoMemoryClient } from './demo-memory-client.js';
import {setCitationPages} from './citation-pages.js';
export {publicPages} from './citation-pages.js';
export function installPublicLibrary(pages: DisclosurePage[]) {
  if (pages.length !== 3519 || new Set(pages.map((p) => p.id)).size !== 45)
    throw Error('企业资料不完整');
  const datasets = issuers.map((c) => {
    const rows = pages.filter((p) => p.company_id === c.id);
    const byDoc = new Map<string, DisclosurePage[]>();
    for (const p of rows) {
      const list = byDoc.get(p.id) ?? [];
      list.push(p);
      byDoc.set(p.id, list);
    }
    const dates = [...new Set(rows.map((r) => r.published_at))].sort().reverse();
    const data: CompanyDataset = {
      company: {
        company_id: c.id,
        code: c.code,
        name: c.name,
        short_name: c.name,
        sector: '公开信息披露',
        board_tag: c.exchange,
        summary:
          c.name +
          ' · ' +
          byDoc.size +
          ' 份公开披露，共 ' +
          rows.length +
          ' 页。下列条目为文档索引，不代表独立核验结论。',
        latest_cutoff_label: dates[0]!,
        report_periods: [],
        as_of_presets: [
          { value: null, label: '全部披露', description: '当前资料包' },
          ...dates.map((d) => ({ value: d + 'T23:59:59.000Z', label: d, description: '按披露日查看' })),
        ],
      },
      sources: [],
      memory_histories: {},
      events: [],
      quick_questions: c.focus.map((w) => c.name + ' ' + w),
      profile_quick_asks: c.focus.map((w) => ({ label: w, query: c.name + ' ' + w })),
    };
    for (const [id, group] of byDoc) {
      const row = group[0]!,
        date = row.published_at + 'T00:00:00.000Z';
      const segments = group.map((p) => ({
        anchor: id + '-p' + p.page,
        source_ref: { kind: 'document_chunk' as const, document_id: id, chunk_id: 'p' + p.page },
        title: 'PDF 第 ' + p.page + ' 页',
        page: p.page,
        section: null,
        available_at: date,
        text: clean(p.body) || '图像页，请查看原始 PDF',
      }));
      data.sources.push({
        id,
        company_id: c.id,
        source_kind: 'document',
        document_type: 'other',
        kind_label: '公开披露',
        title: row.title,
        published_at: date,
        available_at: date,
        report_period: null,
        synthetic_note: '',
        data_origin: 'real_disclosure',
        synthetic: false,
        segments,
      });
      const topic = /重组|收购|关联交易|购买资产/.test(row.title)
        ? 'major_restructuring'
        : /问询|审议|处罚|摘牌|立案/.test(row.title)
          ? 'regulatory_legal_event'
          : /投产|项目/.test(row.title)
            ? 'major_contract_project'
            : 'financial_accounting_event';
      data.memory_histories[id] = [
        {
          memory_id: id,
          company_id: c.id,
          version: 1,
          changed_at: date,
          created_at: date,
          updated_at: date,
          memory_category: 'major_event',
          memory_type: 'event',
          topic_key: topic,
          title: row.title,
          impression: row.published_at + ' 披露 · ' + group.length + ' 页',
          body: segments[0]!.text.slice(0, 320) + '…[S1]',
          lifecycle_status: 'active',
          verification_status: 'unverified',
          tracking_status: null,
          status_as_of: null,
          risk_status: null,
          effective_from: null,
          effective_to: null,
          report_periods: [],
          event_time: null,
          work_time: null,
          related_memory_ids: [],
          source_refs: [{ marker: '[S1]', anchor: segments[0]!.anchor, ref: segments[0]!.source_ref }],
          change_reason: '公开资料索引',
          keywords: [row.title],
        },
      ];
    }
    return data;
  });
  demoMemoryClient.loadCustomDatasets(datasets, {
    label: '公开披露资料库',
    dataOrigin: 'real_disclosure',
    synthetic: false,
  });
  setCitationPages(pages);
}
