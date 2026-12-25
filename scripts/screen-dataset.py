"""Offline screening. Run at repository root with Python 3 and pypdf installed."""
import csv, hashlib, json, re, sqlite3
from urllib.parse import unquote
from pathlib import Path
from collections import Counter
from pypdf import PdfReader
base=Path('dataset_files')
root=base/'data/Enterprise_Dataset'
if not root.is_dir():
    raise SystemExit('缺少 dataset_files/data/Enterprise_Dataset，请先按 README 准备授权数据包。')
out=Path('data/screened')
out.mkdir(exist_ok=True,parents=True)
tables=['source_manifest_v2.2.csv','C003_C004_PDF验收台账_V2.3.csv','incremental_download_manifest_v3.0.csv']
names={'C001':'旭阳新材','C002':'广道数字','C003':'华鲁恒升','C004':'宁波方正'}
pilots={'C001_doc_002','C001_doc_004','C001_doc_007','C002_doc_006','C002_doc_009','C002_doc_020','C003_doc_006','C003_doc_003','C004_doc_002','C004_doc_003','C004_doc_004'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
sources={}
for table in tables:
 with (base/'metadata'/table).open(encoding='utf-8-sig') as f:
  for r in csv.DictReader(f):
   assert r['sha256'] not in sources
   sources[r['sha256']]=dict(r,table=table)
readme={}
for line in (base/'README.md').read_text().splitlines():
 if re.match(r'^\| `C00\d_doc_',line):
  t=[v.strip(' `') for v in line.split('|')[1:-1]]
  readme[t[0]]=t
rows=[];pages=[];warn=[]
for pdf in sorted(root.glob('*/original/*.pdf')):
 digest=sha(pdf);r=sources[digest];doc=r.get('final_document_id') or r['document_id']
 co=pdf.parents[1].name
 assert doc.startswith(co+'_') and pdf.stat().st_size==int(r.get('size_bytes') or r['file_size_bytes']),doc
 reader=PdfReader(str(pdf))
 assert not reader.is_encrypted and len(reader.pages)==int(r['page_count']),doc
 count=len(reader.pages)
 info=readme[doc]
 folder=pdf.parents[1]/'parsed_chunked'/Path(info[5]).parent
 a=load(folder/'audit_report.json');m=load(folder/'merge_manifest.json')
 final=next(folder/f for f in ('combined_ocr_cleaned.md','combined_repaired.md','combined.md') if (folder/f).is_file())
 assert final.name==a['audited_markdown']==Path(info[5]).name,doc
 assert a['source_pdf'].replace('\\','/').split('/')[-1]==pdf.name,(doc,pdf,a['source_pdf'])
 assert a['status'] in ('pass','pass_with_content_fallbacks') and not a['structural_errors'] and not a['broken_image_links']
 assert int(info[3].replace(',',''))==count==a['covered_pages']==m['total_pages'],doc
 if info[2]!=r['published_at']: warn.append([doc,info[2],r['published_at']])
 text=final.read_text(encoding='utf-8-sig')
 links=re.findall(r'!\[[^\]]*\]\(([^)]+)\)',text)
 assert all((folder/unquote(link)).is_file() for link in links),(doc,'images')
 chunks=sorted(folder.glob('chunks/*/structured_content.json'))
 assert len(chunks)==a['chunks']==len(m['chunks']),doc
 raw=[p for f in chunks for p in load(f)['pages']]
 assert sorted(p['page_idx'] for p in raw)==list(range(count)),doc
 if final.name=='combined.md':
  method='structured_content.json'
  bodies={p['page_idx']+1:'\n'.join(b['content'] for b in p['blocks'] if b['type'] not in ('header','footer','page_number','image')) for p in raw}
 else:
  method='pdf_page'
  sections=re.split(r'<!--\s*pdf_page=(\d+);[^>]*-->',text)
  assert list(map(int,sections[1::2]))==list(range(1,count+1)),doc
  bodies={int(i):body.strip() for i,body in zip(sections[1::2],sections[2::2])}
 for n,body in sorted(bodies.items()):pages.append((doc,n,body))
 rows.append(dict(company_id=co,company=names[co],document_id=doc,title=info[1],published_at=r['published_at'],report_period=r['report_period'],pages=count,stage='首批' if doc in pilots else '扩展',version=final.name,page_source=method,pdf_path=str(pdf),markdown_path=str(final),audit_path=str(folder/'audit_report.json'),manifest=r['table'],pdf_sha256=digest,markdown_sha256=sha(final),source_url=r['source_url'],boundary_pages=a['boundary_issue_pages'],notes=info[6]))
assert len(set(i['document_id'] for i in rows))==len(rows)==len(sources)==len(readme)==45
rows.sort(key=lambda r:(r['company_id'],r['published_at'],r['document_id']))
print('date differences',warn)
print('docs/pages',len(rows),len(pages),Counter(i['version'] for i in rows),'pilot pages',sum(i['pages'] for i in rows if i['stage']=='首批'))
print('no text',[(d,n) for d,n,t in pages if not re.sub(r'!\[.*?\]\(.*?\)','',t).strip()][:30])
(out/'manifest.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
with (out/'manifest.csv').open('w',encoding='utf-8-sig',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
conn=sqlite3.connect(out/'sources.sqlite')
with conn:
 conn.execute('CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,company_id TEXT,title TEXT,published_at TEXT,metadata TEXT)')
 conn.execute('CREATE TABLE IF NOT EXISTS pages(document_id TEXT,page INTEGER,body TEXT,PRIMARY KEY(document_id,page))')
 conn.execute('DELETE FROM documents');conn.execute('DELETE FROM pages')
 conn.executemany('INSERT INTO documents VALUES(?,?,?,?,?)',[(r['document_id'],r['company_id'],r['title'],r['published_at'],json.dumps(r,ensure_ascii=False)) for r in rows])
 conn.executemany('INSERT INTO pages VALUES(?,?,?)',pages)
conn.close()

# One compact offline catalogue; source links resolve to the local dataset on this machine.
from html import escape
def local(file):
 return Path(file).resolve().as_uri()
def card(r):
 co=r['company_id'];pilot=r['stage']=='首批'
 version={'combined.md':'合并版','combined_repaired.md':'修复版','combined_ocr_cleaned.md':'OCR 精校版'}[r['version']]
 flags=' · 复核分块边界 '+','.join(map(str,r['boundary_pages']))+' 页' if r['boundary_pages'] else ''
 if r['document_id']=='C002_doc_019':flags+=' · 第 1 页为图片封面'
 title=escape(r['title']);stage=r['stage']
 return f"""<tr data-company="{co}" data-pilot="{int(pilot)}" data-pages="{r['pages']}"><td><b>{r['company']}</b><br><small>{r['document_id']}</small></td><td><strong>{title}</strong><br><small>{version} · {r['pages']} 页{flags}</small><details><summary>核验与文件位置</summary>{escape(r['notes'])}<br>报告期 {escape(r['report_period'] or '未标注')}<br>{escape(r['markdown_path'])}<br>PDF SHA-256<br>{r['pdf_sha256']}<br><a href="{local(r['audit_path'])}">查看审计记录</a></details></td><td>{r['published_at']}<br><small>{stage}</small></td><td><a href="{local(r['markdown_path'])}">正文</a>　<a href="{local(r['pdf_path'])}">PDF</a></td></tr>"""
html="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>企业资料筛选清单</title>
<style>body{margin:0;background:#f4f6f8;color:#17344a;font:15px/1.65 system-ui,sans-serif}main{max-width:1110px;margin:auto;padding:30px 4%}header{background:#11364a;color:white;padding:24px 30px;border-radius:15px}h1{font-size:26px;margin:3px 0 8px}header small{color:#98dfd1}p{margin:6px 0}nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:16px 0}button,select,input{padding:9px;border:1px solid #c7d3dc;border-radius:6px;background:white;color:inherit;font:inherit}button,summary{cursor:pointer}button[aria-pressed=true]{background:#087365;color:white}output{margin-left:auto;font-weight:600}section{overflow:auto;background:white;border-radius:10px}table{width:100%;min-width:680px;border-collapse:collapse}th,td{text-align:left;padding:14px;vertical-align:top;border-bottom:1px solid #e3eaed}th{background:#e3ebef}td:nth-child(2){width:50%;overflow-wrap:anywhere}small,details{color:#546f80;font-size:13px}a,summary{color:#04695d}summary{font-size:12px}footer{font-size:13px;color:#4b6272;padding-top:16px}</style>
<main><header><small>本机资料目录　 /　 2026.12.15</small><h1>企业披露资料筛选清单</h1><p>4 家企业 · 45 份原件 · 3,519 页。每份原件只选一个最终正文，保留 PDF 供引用核查。</p><p>建议先用 11 份短材料验证问询、处罚、项目投产和重组进度。表格跨页、扫描件和关键数字需回看 PDF。</p></header>
<nav><button id="pilot" aria-pressed="false">仅看首批</button><select id="co" aria-label="按企业筛选"><option value="">全部企业</option>"""+''.join(f'<option value="{k}">{k} · {v}</option>' for k,v in names.items())+"""</select><input type="search" id="q" placeholder="搜索标题或文档编号"><output id="result">45 份 · 3,519 页</output></nav><section><table><thead><tr><th>企业 / 正式编号</th><th>文档与最终版本</th><th>披露日期</th><th>本机文件</th></tr></thead><tbody>"""+''.join(map(card,rows))+"""</tbody></table></section><footer>原件已核对本地台账哈希和页数。合并版的物理页映射取自 structured_content.json，修复版及 OCR 精校版取自正文页标。C001 旭阳新材与演示企业 COMP-XUYANG 分开处理。请在本机浏览器打开本文件，移动项目后需重新生成链接。</footer></main>
<script>const el=id=>document.getElementById(id);let first=false;function filter(){let n=0,p=0;for(const row of document.querySelectorAll('tbody tr')){row.hidden=(first&&row.dataset.pilot!='1')||(el('co').value&&row.dataset.company!=el('co').value)||!row.textContent.toLowerCase().includes(el('q').value.trim().toLowerCase());if(!row.hidden){n++;p+=Number(row.dataset.pages)}}el('result').textContent=n+' 份 · '+p.toLocaleString()+' 页'}el('pilot').onclick=()=>{first=!first;el('pilot').setAttribute('aria-pressed',String(first));filter()};el('co').onchange=el('q').oninput=filter</script></html>"""
(out/'catalogue.html').write_text(html)
(out/'pilot.json').write_text(json.dumps([r for r in rows if r['stage']=='首批'],ensure_ascii=False,indent=2))
