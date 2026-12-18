import { startDemo } from './smart-demo.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { build, preview } from 'vite';
import { PiDeepSeekChatProvider } from '../dist-agent/providers/pi-deepseek-chat.js';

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
  await build(options);
  const demo = await startDemo(`http://${host}:${port}`, key, model, cfg.USER_PREFERENCE_MODEL === '1', cfg.USER_PYTHON);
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
            const path = req.url?.split('?')[0] ?? '';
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
