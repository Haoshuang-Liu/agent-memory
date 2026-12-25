import { useState, useEffect } from 'react';
import { request } from './services/smart-client.js';

const labels: Record<string, string> = {
  personal: '仅本人',
  line: '条线',
  department: '部门',
  company: '全公司',
};
type Library = {
  path: string[];
  scopes: string[];
  files: { id: string; name: string; owner: string; scope: string; status?: string; card?: {topic:string;summary:string;keywords:string[];totalParts?:number;parts:number;facts:{part:number;quote:string}[]}; preview: string }[];
};
export function UserFiles({ user }: { user: string }) {
  const [library, set] = useState<Library>();
  const [scope, select] = useState('personal');
  const [notice, report] = useState('');
  const [busy, lock] = useState(false);
  async function update(payload: object) {
    lock(true);
    report('');
    try {
      set(await request<Library>('demo/files', { user, ...payload }));
    } catch {
      report('操作失败，请检查权限、文件大小和可提取文字，或刷新重试。');
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    void update({});
  }, [user]);
  useEffect(()=>{
    if(busy||!library?.files.some(f=>f.status==='pending'))return;
    const timer=setTimeout(()=>void update({}),3000);
    return ()=>clearTimeout(timer);
  },[busy,library]);
  return (
    <details style={{ marginBlock: 18, overflowWrap: 'anywhere' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
        知识与附件 · {library?.files.length ?? 0}
      </summary>
      <p>{library?.path[0]} · {library?.path[3]}</p>
      {library && <p>所属部门：{library.path[1]}　业务条线：{library.path[2]}</p>}
      <small>
        演示账号可自由切换，请只用模拟资料。原件存本机，问答时会将相关片段发给 DeepSeek。支持 UTF-8 TXT、MD、文字
        PDF、DOCX，最多 2 MB、10 万字。
      </small>
      <p>
        可见范围　<select
          aria-label="附件可见范围"
          disabled={busy}
          value={scope}
          onChange={(e) => select(e.target.value)}
        >
          {library?.scopes.map((s) => (
            <option value={s} key={s}>
              {labels[s]}
            </option>
          ))}
        </select>
      </p>
      <p>选择文件后立即上传至「{labels[scope]}」，并从全文选取最多 12 段发给 DeepSeek 生成摘要。</p>
      <input
        type="file"
        style={{ maxWidth: '100%' }}
        disabled={busy || !library}
        accept=".txt,.md,.pdf,.docx"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 2097152) return report('文件超过 2 MB');
          const reader = new FileReader();
          reader.onload = () =>
            void update({
              action: 'upload',extract:true,
              scope,
              name: file.name,
              data: String(reader.result).split(',')[1],
              consent: true,
            });
          reader.onerror = () => report('读取失败');
          reader.readAsDataURL(file);
        }}
      />
      <div role="status">{busy ? '处理中…' : notice}</div>
      {library?.files.map((f) => (
        <p key={f.id}>
          <strong>{f.name}</strong> · {labels[f.scope]}
          <br />
          {f.card ? <span style={{display:'block',padding:'10px 0'}}>
            <b>{f.card.topic}</b><br/>{f.card.summary}<br/>
            <small>{f.card.totalParts?'全文 '+f.card.totalParts+' 段，选取':'旧版取前'} {f.card.parts} 段 · {f.card.keywords.join(' / ')}</small>
            {f.card.facts.map((fact,i)=><small key={i} style={{display:'block'}}>原文第 {fact.part} 段 · {fact.quote}</small>)}
          </span> : <small>{f.status==='pending'?'摘要生成中… ':f.status==='failed'?'摘要暂不可用 ':''}{f.preview}</small>}
          {f.owner===user && !f.card?.totalParts && f.status!=='pending' &&
            <span><small>点击即同意从全文分区选取最多 12 段发送给 DeepSeek。</small>
            <button disabled={busy} onClick={()=>void update({action:'extract',id:f.id,consent:true})}>{f.card?'重新提取摘要':'提取摘要'}</button></span>}
          {f.owner === user && (
            <button
              disabled={busy}
              onClick={() =>
                confirm('删除原件及索引？已生成的对话会保留。') && void update({ action: 'delete', id: f.id })
              }
            >
              删除
            </button>
          )}
        </p>
      ))}
    </details>
  );
}
