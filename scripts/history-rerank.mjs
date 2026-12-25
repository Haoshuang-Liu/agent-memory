// Only called after the history permission, scope and relevance filters.
async function bge(query, documents, key, request, timeout) {
  const response = await request('https://api.siliconflow.cn/v1/rerank', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model:'BAAI/bge-reranker-v2-m3', query, documents,
      top_n: documents.length, return_documents:false }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Error('BGE unavailable');
  }
  const { results } = await response.json();
  if (!Array.isArray(results) || results.length !== documents.length) throw Error('Incomplete BGE results');
  const scores = new Array(documents.length);
  for (const { index, relevance_score: p } of results) {
    if (!Number.isInteger(index) || index < 0 || index >= scores.length ||
        scores[index] !== undefined || !Number.isFinite(p) || p < 0 || p > 1)
      throw Error('Invalid BGE result');
    // Restore input order and logits: personal-ranking applies sigmoid once.
    scores[index] = Math.log(Math.max(p, 1e-8) / Math.max(1-p, 1e-8));
  }
  return scores;
}

export function historyReranker(settings, local, run, request = fetch, timeout = 3000) {
  const enabled = settings.USER_BGE_RERANK === '1';
  const key = settings.SILICONFLOW_API_KEY?.trim();
  return async (query, texts) => {
    if (!texts.length || texts.length > 5) throw Error('Invalid history batch');
    if (enabled && key) {
      try {
        return await run('历史精排 · 硅基流动 BGE', () => bge(query, texts, key, request, timeout));
      } catch {
        // Do not log request text, credentials or provider responses.
      }
    }
    return run(enabled ? '历史精排 · 回退本地 MiniLM' : '历史精排 · 本地 MiniLM', async () => {
      const scores = await local(query, texts);
      if (!scores || scores.length !== texts.length || !scores.every(Number.isFinite))
        throw Error('Local rerank unavailable');
      return scores;
    });
  };
}
