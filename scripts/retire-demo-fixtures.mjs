// Clean restored snapshots without matching new conversations on topic alone.
export function retireDemoFixtures(db) {
  const sql = q => db.prepare(q);
  const migration = 'demo-dec18-retired-v1';
  if (sql('SELECT 1 FROM migrations WHERE name=?').get(migration)) return;
  const audit = 'user_audit_fin_001';
  const question = '旭阳新材的审议结果是什么？结合我的岗位，优先提醒我核查什么？';
  const ipo = '以后分析IPO项目时，默认用三列表格，列名为核查事项、风险原因、补充材料。';
  for (const [user, sid, stamp, retired] of [
    [audit,'session-new-1','12/18 15:38',['以后同行业项目直接套用。','以后查同行业项目的时候，优先推荐这份财务核查清单。']],
    ['user_legal_compliance_003','session-new-2','12/18 15:39',['以后做业务规则法律审查都按这个框架来']],
    ['demo_finance',null,null,['关联交易']],
  ]) {
    const book = sql('SELECT metadata FROM books WHERE user_id=?').get(user);
    if (!book) continue;
    const meta = JSON.parse(book.metadata);
    let changed = false;
    const session = sid && sql('SELECT metadata FROM sessions WHERE user_id=? AND id=?').get(user,sid);
    if (session && JSON.parse(session.metadata).updated_at === stamp) {
      const rows = sql('SELECT role,content FROM messages WHERE user_id=? AND session=? ORDER BY position').all(user,sid);
      if (rows.length===2 && rows[0].role==='user' && rows[0].content===question && rows[1].role==='assistant') {
        sql('DELETE FROM messages WHERE user_id=? AND session=?').run(user,sid);
        sql('DELETE FROM sessions WHERE user_id=? AND id=?').run(user,sid);
        if (meta.lastChat===sid) delete meta.lastChat;
        changed=true;
      }
    }
    const items = sql('SELECT * FROM preferences WHERE user_id=?').all(user);
    for(const item of items) {
      if(item.removed || !retired.includes(item.content)) continue;
      const payload = {...JSON.parse(item.payload),removed:true,version:item.version+1};
      sql('UPDATE preferences SET removed=1,version=?,payload=? WHERE user_id=? AND id=?')
        .run(payload.version,JSON.stringify(payload),user,item.id);
      changed=true;
    }
    if(user===audit && changed && !items.some(i=>i.content===ipo)) {
      const id='U'+String(items.length+1).padStart(3,'0');
      if(!items.some(i=>i.id===id)){
        const entry={id,kind:'偏好',text:ipo,source:'财务审核 · 预置偏好',company:'',state:'待处理',version:1,removed:false};
        sql('INSERT INTO preferences VALUES(?,?,?,?,?,?,?,?)').run(user,id,-1,entry.kind,ipo,1,0,JSON.stringify(entry));
      }
    }
    if(changed) sql('UPDATE books SET metadata=?,revision=revision+1 WHERE user_id=?').run(JSON.stringify(meta),user);
  }
  sql('INSERT INTO migrations VALUES(?)').run(migration);
}
