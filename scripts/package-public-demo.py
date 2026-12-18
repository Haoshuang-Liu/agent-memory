"""Package only the public SQLite snapshot and compiled offline UI. No account secrets."""
from pathlib import Path
import sys,zipfile,sqlite3,hashlib
root=Path(__file__).resolve().parents[1]
site=root/'dist-user-demo'
database=root/'data/screened/sources.sqlite'
target=Path(sys.argv[1])
with sqlite3.connect(database.as_uri()+'?mode=ro',uri=True) as db:
    assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    assert set(row[0] for row in db.execute("select name from sqlite_master where type='table'"))=={'documents','pages'}
    assert db.execute('select count(*) from pages').fetchone()[0]==3519
    assert db.execute('select count(*) from documents').fetchone()[0]==45
launch="""from pathlib import Path
import json,sqlite3,webbrowser,sys,hashlib
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parent
db_path=root/'data/screened/sources.sqlite'
if hashlib.sha256(db_path.read_bytes()).hexdigest()!='DIGEST':
    raise RuntimeError('Database integrity check failed')
with sqlite3.connect(db_path.as_uri()+'?mode=ro',uri=True) as db:
    db.row_factory=sqlite3.Row
    rows=db.execute('SELECT d.id,d.company_id,d.title,d.published_at,p.page,p.body FROM documents d JOIN pages p ON d.id=p.document_id ORDER BY d.id,p.page')
    payload=json.dumps([dict(r) for r in rows],ensure_ascii=False,separators=(',',':')).encode()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):
        super().__init__(*a,directory=str(root/'web'),**kw)
    def do_GET(self):
        if self.headers.get('Host')!='127.0.0.1:'+str(self.server.server_port):
            return self.send_error(403)
        if self.path=='/disclosures.json':
            self.send_response(200)
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Content-Length',str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        super().do_GET()
with ThreadingHTTPServer(('127.0.0.1',5218),Handler) as server:
    url='http://127.0.0.1:5218/'
    print(url,flush=True)
    if '--no-browser' not in sys.argv:webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
""".replace('DIGEST',hashlib.sha256(database.read_bytes()).hexdigest())
guide="""企业公开披露与用户记忆演示

解压整个目录。需要 Python 3.9 或更新版本及现代浏览器，不需要 Node、数据库服务或 API Key。
Mac 在终端进入解压目录后运行 python3 start.py
Windows 在解压目录打开终端运行 py -3 start.py
访问 http://127.0.0.1:5218/ 。不要直接双击 index.html。停止服务请按 Ctrl+C。

试问
旭阳新材前五大客户占比是多少？
广道数字什么时候摘牌？
华鲁恒升二元酸项目投产了吗？
宁波方正为何终止重组？

数据来自公开披露，人物与对话为模拟。应用从 data/screened/sources.sqlite 只读加载 4 家企业、45 份文档、3519 个页码记录。
提供本地关键词查询、页码与原文摘录。每份文档在企业库中对应一个索引条目，不代表模型已抽取全部业务记忆。
不含原始 PDF、正式用户库、个人密钥、程序源码或在线模型。不要上传附件或填写内部信息。个人记忆仅保存在此浏览器的本机站点存储。
"""
with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED) as z:
    z.writestr('PublicDemo/README.txt',guide)
    z.writestr('PublicDemo/start.py',launch)
    z.write(database,'PublicDemo/data/screened/sources.sqlite')
    z.write(site/'index.html','PublicDemo/web/index.html')
    for f in (site/'assets').iterdir():
        if f.suffix in ('.css','.js'):
            assert not any(word in f.read_bytes() for word in [b'DEEPSEEK_API_KEY',b'DEMO-890001',b'USER_MEMORY_KEY_HEX'])
            z.write(f,'PublicDemo/web/assets/'+f.name)
