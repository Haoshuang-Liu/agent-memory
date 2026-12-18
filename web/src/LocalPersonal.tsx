import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pair } from '../../src/user/conversations.js';
import type { ChatSessionView, TurnExecutionResult } from './services/chat-types.js';
import App from './App.js';
import type { Entry } from '../../src/user/memory.js';
import type { Suggestion } from '../../src/user/preferences.js';
import type { WorkbenchServices } from './services/memory-client.js';
import './styles/personal.css';

const personalChat = import.meta.env.VITE_PERSONAL_CHAT === '1';
function pairMessages(pair: Pair): Pick<TurnExecutionResult, 'assistant_message' | 'user_message'> {
  return {
    user_message: { role: 'user', id: pair.request + '-u', timestamp: pair.time, text: pair.text },
    assistant_message: {
      role: 'assistant',
      id: pair.request + '-a',
      timestamp: pair.time,
      text: pair.answer,
    },
  };
}
export function restoreChats(turns: Pair[]) {
  const sessions = new Map<string, ChatSessionView>();
  for (const turn of turns) {
    const item: ChatSessionView = sessions.get(turn.session) ?? {
      id: turn.session,
      title: turn.text.slice(0, 22),
      messages: [],
      mentioned_company_ids: [],
      updated_at: '',
    };
    const pair = pairMessages(turn);
    item.messages.push(pair.user_message, pair.assistant_message);
    item.updated_at = new Date(turn.time).toLocaleString('zh-CN');
    sessions.delete(turn.session);
    sessions.set(turn.session, item);
  }
  return [...sessions.values()].reverse();
}
export type PersonalView = {
  pending?: number;
  chatModel?: string | null;
  revision: number;
  summary: string;
  items: Entry[];
  suggestions: Suggestion[];
  mode: string;
  canWrite: boolean;
  modelEnabled: boolean;
  audit: { revision: number; action: string; changed_at: string }[];
};

export function LocalPersonal({ base }: { base: WorkbenchServices }) {
  const [view, setView] = useState<PersonalView>();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, write] = useState('');
  const [kind, choose] = useState('关注');
  const [editing, edit] = useState('');
  const [lastQuery, remember] = useState('');
  const sessionIds = useRef(new Map<string, string>());
  const services = useMemo<WorkbenchServices>(
    () => ({
      ...base,
      ...(personalChat ? { readOnlyResearch: false, librarySupported: false } : {}),
      agent: {
        ...base.agent,
        createPresetSessions: async (signal) => {
          if (!personalChat) return base.agent.createPresetSessions(signal);
          const { turns } = await base.personalChats!(signal);
          return { status: 'OK', data: restoreChats(turns) };
        },
        runAgentTurn: async (req, signal) => {
          if (personalChat && req.personalSessionId) {
            const local = req.personalSessionId;
            const session = local.startsWith('session-new-')
              ? (sessionIds.current.get(local) ?? crypto.randomUUID())
              : local;
            sessionIds.current.set(local, session);
            try {
              const pair = await base.personalTurn!(
                { session, request: crypto.randomUUID(), text: req.text },
                signal,
              );
              if (!signal?.aborted) {
                remember(req.text);
                void apply();
              }
              return {
                status: 'OK',
                data: {
                  ...pairMessages(pair),
                  detected_company_ids: [],
                  focus_company_id: null,
                  suggested_panel_tab: 'profile',
                  highlighted_memory_ids: [],
                },
              };
            } catch {
              return {
                status: 'ERROR',
                error: {
                  code: 'INTERNAL_ERROR',
                  message: '本机对话未保存，请检查服务、输入长度或稍后重试。',
                  retryable: true,
                },
              };
            }
          }
          const response = await base.agent.runAgentTurn(req, signal);
          if (!signal?.aborted && response.status === 'OK') remember(req.text);
          return response;
        },
      },
    }),
    [base],
  );
  async function apply(operation?: unknown) {
    if (!base.personalMemory) return;
    setBusy(true);
    setError('');
    try {
      const next = await base.personalMemory(
        operation ? { revision: view?.revision, operation } : undefined,
      );
      setView((old) => (old && old.revision > next.revision ? old : next));
      if (operation) {
        write('');
        edit('');
      }
    } catch {
      setError('读取或保存失败，请刷新个人记忆并检查服务配置和权限。');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void apply();
  }, [base]);
  useEffect(() => {
    if (!view?.pending || busy || error) return;
    const timer = setTimeout(() => void apply(), 750);
    return () => clearTimeout(timer);
  }, [view, busy, error]);
  const hint = personalChat && (
    <div className="preference-hint" role="status">
      <strong>{view?.chatModel ?? '本机规则模式'}</strong> ·{' '}
      {view?.chatModel
        ? '普通提问、近期对话与已确认偏好会发送给模型。'
        : '可用「记住我关注现金流」「待办：核对回款」试用。'}
      {view?.modelEnabled ? ' 提问可用于模型偏好分析。' : ''}
      {view?.pending ? ' 正在分析偏好…' : null}
      {view?.suggestions.map((s, index) => (
        <button disabled={busy} key={s.kind + s.text} onClick={() => apply({ action: 'accept', index })}>
          ＋ 记住{s.kind} · {s.text}
        </button>
      ))}
      {error && <p>{error}</p>}
    </div>
  );
  const menu = (
    <div className="personal">
      <button className="personal-open" onClick={() => dialog.current?.showModal()}>
        我的记忆 <span>{view?.items.length ?? 0} 条 ›</span>
      </button>
    </div>
  );
  return (
    <>
      <App personalHint={hint} services={services} personalMenu={menu} personalRole="本机工作台" />
      <dialog className="personal personal-sheet" ref={dialog} aria-label="我的记忆">
        <header>
          <strong>我的记忆</strong>
          <button disabled={busy} onClick={() => apply()}>
            刷新
          </button>
          <button onClick={() => dialog.current?.close()}>关闭 ×</button>
        </header>
        {error && <p role="alert">{error}</p>}
        {view && (
          <>
            <section>
              <strong>用户摘要</strong>
              <p>{view.summary}</p>
              <small>版本 {view.revision} · 本机加密存储</small>
            </section>
            {view.canWrite && (
              <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (draft.trim())
                      void apply(
                        editing
                          ? { action: 'edit', id: editing, text: draft }
                          : { action: 'add', kind, text: draft },
                      );
                  }}
                >
                  <select
                    aria-label="类别"
                    disabled={!!editing}
                    value={kind}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {['关注', '偏好', '笔记', '待办', '成果'].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                  <input
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => write(e.target.value)}
                    placeholder="输入个人记忆或待分析的话"
                  />
                  <button disabled={!draft.trim()}>保存</button>
                </form>
                {editing ? (
                  <button
                    onClick={() => {
                      edit('');
                      write('');
                    }}
                  >
                    取消修订
                  </button>
                ) : (
                  <>
                    {lastQuery && <button onClick={() => write(lastQuery)}>填入上次提问</button>}
                    <button
                      disabled={!draft.trim()}
                      onClick={() => apply({ action: 'suggest', text: draft })}
                    >
                      分析偏好
                    </button>
                    <p>
                      {view.modelEnabled
                        ? '分析会将输入框中的文字发送给已配置的模型。'
                        : '仅在本机按规则分析。'}
                      建议需确认才生效。
                    </p>
                    {view.mode === 'fallback' && <small>模型未返回有效结果，已改用规则。</small>}
                    {view.suggestions.map((s, index) => (
                      <article key={index}>
                        {s.kind} · {s.text}{' '}
                        <button onClick={() => apply({ action: 'accept', index })}>记住</button>
                        <button onClick={() => apply({ action: 'dismiss', index })}>忽略</button>
                      </article>
                    ))}
                  </>
                )}
              </fieldset>
            )}
            {view.items.map((i) => (
              <article key={i.id}>
                <small>
                  {i.kind} · {i.id} · v{i.version}
                </small>
                <p>{i.text}</p>
                {view.canWrite && (
                  <>
                    {i.kind === '待办' && (
                      <select
                        value={i.state}
                        disabled={busy}
                        onChange={(e) => apply({ action: 'progress', id: i.id, state: e.target.value })}
                      >
                        {['待处理', '进行中', '已完成'].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => {
                        edit(i.id);
                        choose(i.kind);
                        write(i.text);
                        dialog.current?.scrollTo(0, 0);
                      }}
                    >
                      编辑
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirm('移除该条记忆？加密历史版本仍保留。'))
                          void apply({ action: 'remove', id: i.id });
                      }}
                    >
                      移除
                    </button>
                  </>
                )}
              </article>
            ))}
            <details>
              <summary>最近操作</summary>
              {view.audit.map((a) => (
                <p key={a.revision}>
                  {a.changed_at} · {a.action} · v{a.revision}
                </p>
              ))}
            </details>
          </>
        )}
      </dialog>
    </>
  );
}
