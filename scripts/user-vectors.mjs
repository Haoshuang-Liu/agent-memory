import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

export function localVectors(python) {
  const child = spawn(python || 'python3', ['scripts/user-vectors.py'], {
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const pending = [];
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    child.kill();
    for (const done of pending.splice(0)) done(null);
    console.warn('用户向量检索不可用，请检查 Python 环境及本机 text2vec 模型。');
  }
  child.on('error', stop).on('exit', stop);
  child.stdin.on('error', stop);
  process.once('SIGINT', () => child.kill());
  process.once('SIGTERM', () => child.kill());
  process.once('exit', () => child.kill());
  createInterface({ input: child.stdout }).on('line', line => {
    try {
      const scores = JSON.parse(line);
      pending.shift()?.(scores);
    } catch { stop(); }
  });
  return texts => new Promise(resolve => {
    if (stopped) return resolve(null);
    const timer = setTimeout(stop, 12000);
    pending.push(scores => { clearTimeout(timer); resolve(scores); });
    child.stdin.write(JSON.stringify(texts) + '\n');
  });
}
