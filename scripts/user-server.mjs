import { startDemo } from './smart-demo.mjs';
import { createReadStream, realpathSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { build, preview } from 'vite';
import { PiDeepSeekChatProvider } from '../dist-agent/providers/pi-deepseek-chat.js';

const manifest = resolve('data/screened/manifest.json');
const pdfs = new Map((existsSync(manifest)?JSON.parse(readFileSync(manifest,'utf8')):[])
  .map(row=>['/disclosure-pdf/'+row.document_id,row.pdf_path]));
const settings = resolve('.env.user');
if (!existsSync(settings))
  writeFileSync(settings, readFileSync('scripts/user-settings.example'), { mode: 0o600, flag: 'wx' });
const cfg = parseEnv(readFileSync(settings, 'utf8'));
const key = (cfg.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
const model = cfg.DEEPSEEK_MODEL || 'deepseek-flash';
if (!['deepseek-flash', 'deepseek-v4-pro'].includes(model)) throw Error('Unsupported DEEPSEEK_MODEL');
const online = cfg.USER_MODEL_ENABLED === '1';
if (!online || !key) throw Error('Set DEEPSEEK_API_KEY in .env.user and USER_MODEL_ENABLED=1');
if (process.argv.includes('--check')) {
  try {
    const reply = await new PiDeepSeekChatProvider({ model, apiKey: key }).complete({
      messages: [{ role: 'user', content: 'Reply only with OK.' }],
    });
    if (!reply.trim()) throw Error();
    console.log('DeepSeek connection succeeded:', model);
  } catch {
    console.error('DeepSeek connection failed. Check API key, account balance and network.');
    process.exitCode = 1;
  }
} else {
  const port = 5187;
  const host = '127.0.0.1';
  process.env.VITE_WORKBENCH_MODE = 'demo';
  const options = { mode: 'demo', build: { outDir: '../dist-user-demo', emptyOutDir: true } };
  const url = 'http://' + host + ':' + port;
  const running = await fetch(url + '/__user_workspace_status', {
    redirect: 'error', signal: AbortSignal.timeout(1200),
  }).catch(() => null);
  if (running?.headers.get('x-user-workspace') === '5187') {
    console.log('用户工作台已启动，直接打开 ' + url + ' 。如需重新加载配置，请先停止原服务。');
    process.exit(0);
  }
  if (!existsSync('data/screened/sources.sqlite')) {
    throw Error('缺少企业披露库。请按 README 放置授权数据集并运行 python scripts/screen-dataset.py。');
  }
  await build(options);
  const demo = await startDemo(`http://${host}:${port}`, key, model, cfg.USER_PREFERENCE_MODEL === '1', cfg.USER_PYTHON, cfg);
  try {
    const web = await preview({
      ...options,
      preview: {
        host, port, strictPort: true,
        proxy: {
          '/api/demo/': {
            target: demo.origin, changeOrigin: true,
            rewrite: path => path === '/api/demo/session' ? '/api/session' : path,
          },
        },
      },
      plugins: [{
        name: 'demo-only',
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url === '/__user_workspace_status') {
              res.writeHead(204, { 'x-user-workspace': '5187' }).end();
              return;
            }
            const path = req.url?.split('?')[0] ?? '';
            if(path.startsWith('/disclosure-pdf/')){
              try {
                const file=realpathSync(pdfs.get(path));
                if(req.method!=='GET'||!file.startsWith(resolve('dataset_files/data/Enterprise_Dataset')+'/')||!file.endsWith('.pdf'))throw Error();
                res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'inline','X-Content-Type-Options':'nosniff'});
                createReadStream(file).on('error',()=>res.destroy()).pipe(res);
              }catch{res.writeHead(404).end();}
              return;
            }
            if (path === '/personal' || path === '/personal/') {
              res.writeHead(302, { Location: '/' }).end();
            } else if (path.startsWith('/api/') && !path.startsWith('/api/demo/')) {
              res.writeHead(404).end();
            } else next();
          });
        },
      }],
    });
    web.printUrls();
    const close = async () => {
      await web.close();
      await demo.close();
    };
    process.once('SIGINT', close);
    process.once('SIGTERM', close);
  } catch (error) {
    await demo.close();
    throw error;
  }
}
