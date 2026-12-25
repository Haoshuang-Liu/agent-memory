import type { Person } from './memory.js';

// Two empty accounts make same-line and cross-line visibility observable.
export function demoAccounts(seed: Person[]): Person[] {
  const audit = seed.find((p) => p.user_id === 'user_audit_fin_001');
  if (!audit) return seed;
  return [
    ...seed.filter(p=>!p.user_id.startsWith('demo_')),
    ...['财务审核', '综合复核'].map((line, i) => ({
      user_id: 'audit_peer_' + i,
      basic_info: {
        company: audit.basic_info.company ?? '北京证券交易所',
        department: audit.basic_info.department,
        position: '财务审核岗',
        line,
        education: '会计学本科',
        certification: [],
      },
      conversation_history: [],
    })),
    ...seed.filter(p=>p.user_id.startsWith("demo_")),
  ];
}
