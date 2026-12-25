import { useState, useRef, type ReactNode } from 'react';
import { publicPages } from '../services/citation-pages.js';
import { clean } from '../../../src/user/disclosures.js';

type Citation = { company_id:string; source_id?:string; anchor?:string; excerpt?:string; segment_title?:string };
export function CitationEvidence({citation:c,children}:{citation:Citation;children:ReactNode}){
  const [opened,setOpened]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const page=publicPages.find(p=>p.company_id===c.company_id && p.id===c.source_id && p.id+'-p'+p.page===c.anchor);
  const quote=c.excerpt?.trim() || '';
  const body=opened && page ? clean(page.body) : '';
  const i=quote ? body.indexOf(quote) : -1;
  return <>
    <button type="button" className="memory-ref-chip" title="点击核对引用" onClick={()=>{setOpened(true);dialog.current?.showModal();}}>
      {children}{page && ' · 第 '+page.page+' 页 ↗'}
    </button>
    <dialog ref={dialog} style={{width:'min(760px,86vw)',maxHeight:'78vh',border:0,borderRadius:14,padding:24,color:'#153451',lineHeight:1.8}}>
      <button type="button" style={{float:'right'}} onClick={()=>dialog.current?.close()}>关闭</button>
      {opened && <><strong>引用依据 · {page?.title ?? c.segment_title}</strong>
      {page && <p><a target="_blank" rel="noopener noreferrer" href={'/disclosure-pdf/'+page.id+'#page='+page.page}>打开原始 PDF · 第 {page.page} 页 ↗</a></p>}
      {quote && <blockquote style={{background:'#fff4cf',margin:'16px 0',padding:12}}>{quote}</blockquote>}
      {page ? <><strong>该页提取文本 · 表格请核对 PDF</strong><div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{i<0?body:<>{body.slice(0,i)}<mark>{quote}</mark>{body.slice(i+quote.length)}</>}</div></> : !quote && <p>该引用没有可显示的原文。</p>}
    </>}</dialog>
  </>;
}
