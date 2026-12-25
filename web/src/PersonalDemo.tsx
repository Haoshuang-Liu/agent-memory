import {demoAccounts} from '../../src/user/demo-accounts.js';
import {UserFiles} from './UserFiles.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { publicPages } from './services/public-library.js';
import { suggest, acceptSuggestion } from '../../src/user/preferences.js';
import { initialMemory, memories, memorySummary, rememberText, isMemoryRequest, splitLegacyPreferences } from './services/long-term.js';
import App from './App.js';
import raw from '../../user_data/userdata.json?raw';
import {
  change,
  observe,
  template,
  type Person,
} from '../../src/user/memory.js';
import { defaultWorkbenchServices as base } from './services/workbench-services.js';
import type { WorkbenchServices } from './services/memory-client.js';
import { personalTurn } from './services/personal-demo.js';
import { historyFor, appendTurn, type PersonalBook } from './services/personal-history.js';
import { smartStatus, smartTurn, generateSummary, memoryTurn } from './services/smart-client.js';
import { store,loadDeferred } from './services/personal-store.js';
import './styles/personal.css';

const people: Person[] = demoAccounts(JSON.parse(raw).users).filter(p =>
  ['demo_finance','user_audit_fin_001','user_legal_compliance_003','user_trade_monitor_004'].includes(p.user_id));
function accountLabel(person: Person) {
  if(person.user_id.startsWith('audit_peer_'))return person.user_id.endsWith('0')?'财务审核 · 同条线同事':'综合复核 · 同部门同事';
  const suffix = person.conversation_history.length ? '演示用户' : '新员工';
  return template(person).role + ' · ' + suffix;
}
export function PersonalDemo() {
  const [person, set] = useState(() => {
    try {
      return (
        people.find((p) => p.user_id === sessionStorage.getItem('personal-demo-account')) ?? people[0]!
      );
    } catch {
      return people[0]!;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem('personal-demo-account', person.user_id);
    } catch {
      /* Storage unavailable. */
    }
  }, [person]);
  const [model, configure] = useState<string | null>(null);
  const [support, enable] = useState(false);
  useEffect(() => {
    if (!publicPages.length) return;
    const check = () =>
      smartStatus()
        .then((info) => {
          configure(info.model);
          enable(info.preferences);
        })
        .catch(() => configure(null));
    void check();
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);
  return (
    <Account
      key={person.user_id}
      person={person}
      select={set}
      model={model}
      support={support}
    />
  );
}
function Account({
  person,
  select,
  model,
  support,
}: {
  person: Person;
  select: (p: Person) => void;
  model: string | null;
  support: boolean;
}) {
  const enabled = !!model;
  const [pendingSummary, building] = useState(false);
  const [summaryNotice, report] = useState('');

  const [book, setBook] = useState<PersonalBook>();
  const [warning, warn] = useState(false);
  const id = (publicPages.length ? 'disclosures-v1-' : '') + person.user_id;
  useEffect(() => {
    let live = true;
    const load = (value: PersonalBook = initialMemory(person)) => {
      splitLegacyPreferences(value);
      value.chats = historyFor(person, value);
      setBook(value);
    };
    store(id)
      .then((value) => {
        if (live) {
          const current = value ?? initialMemory(person);
          load(current);
          if(import.meta.env.MODE==='demo' && !(value as PersonalBook)?.chats)
            void store(id,structuredClone(current)).catch(()=>warn(true));
        }
      })
      .catch(() => {
        if (live) {
          warn(true);
          if(import.meta.env.MODE!=='demo')load();
        }
      });
    return () => {
      live = false;
    };
  }, [id, person]);
  const supportRef = useRef(support);
  supportRef.current = support;
  const [revision, refresh] = useState(0);
  const services = useMemo(() => {
    const commit = () => {
      if (!book) return;
      refresh((v) => v + 1);
      void store(id, structuredClone(book)).catch(() => warn(true));
    };
    const adapter: WorkbenchServices = {
      ...base,
      getInitialSnapshot: () => ({ ...base.getInitialSnapshot!(), presetSessions: book?.chats ?? [] }),
      agent: {
        ...base.agent,
        createPresetSessions: async () => ({ status: 'OK', data: book?.chats ?? [] }),
        runAgentTurn: async (req, signal) => {
          if (!book || signal?.aborted) return base.agent.runAgentTurn(req, signal);
          const before = book.log.length;
          const remember = (turn: import('./services/chat-types.js').TurnExecutionResult) => {
            if (signal?.aborted) return;
            if (!publicPages.length && !person.conversation_history.length) {
              const candidates = suggest(req.text, book).filter(
                (s) => !book.dismissed?.includes(s.text),
              );
              book.suggestions = candidates;
              setFeedback('');
            }
            if (req.personalSessionId) appendTurn(book, req.personalSessionId, turn, req.personalTitle);
            if (req.personalSessionId || book.log.length !== before) commit();
          };
          if (publicPages.length && !req.attachment && isMemoryRequest(req.text)) {
            const staged = structuredClone(book);
            const snapshot = JSON.stringify(book);
            const cancelled = (message:string) => ({
              status:'ERROR' as const, error:{code:'INTERNAL_ERROR' as const, message, retryable:true},
            });
            try {
              const turn = await memoryTurn(person, staged, req, supportRef.current, signal);
              if (signal?.aborted || JSON.stringify(book) !== snapshot)
                return cancelled('记忆已变化或请求已取消，本次未保存。');
              staged.suggestions = [];
              if (req.personalSessionId) appendTurn(staged,req.personalSessionId,turn,req.personalTitle);
              await store(id,staged);
              Object.assign(book,staged);
              setFeedback('');
              refresh(v => v + 1);
              return {status:'OK',data:turn};
            } catch {
              return cancelled('无法确认或保存本次记忆修改，原记忆保留。请重试或在「我的记忆」里编辑。');
            }
          }
          if (publicPages.length) {
            try {
              const ai = await smartTurn(person, book, req, signal);
              if (ai && !signal?.aborted) {
                if (req.personalSessionId)
                  appendTurn(book, req.personalSessionId, ai, req.personalTitle);
                setFeedback('');
                commit();
                return { status: 'OK', data: ai };
              }
            } catch {
              return {status:'ERROR',error:{code:'INTERNAL_ERROR',message:'未能生成有依据的 DeepSeek 回答。请检查服务连接，或补充企业、时间和问题后重试。',retryable:true}};
            }
          }
          if (signal?.aborted)
            return {
              status: 'ERROR',
              error: { code: 'INTERNAL_ERROR', message: '已取消', retryable: true },
            };
          const turn = personalTurn(person, book, req);
          if (
            turn &&
            /^(我的用户摘要|我的画像|用户摘要|你对我了解多少)[？?]?$/.test(req.text.trim()) &&
            book.aiSummary?.text
          )
            turn.assistant_message.text = 'DeepSeek · 已保存的用户摘要\n' + book.aiSummary.text;
          if (!turn) {
            const result = await base.agent.runAgentTurn(req, signal);
            if (!signal?.aborted && result.data) {
              if (
                person.conversation_history.length > 0 &&
                result.status === 'OK' &&
                result.data.assistant_message.answer_kind === 'long_term_memory'
              )
                observe(book, req.text);
              remember(result.data);
            }
            return result;
          }
          remember(turn);
          return { status: 'OK', data: turn };
        },
      },
    };
    return { adapter, commit };
  }, [book, id, person]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [jump, setJump] = useState<{ id: string }>();
  const [editing, edit] = useState('');
  const [draft, write] = useState('');
  const [feedback, setFeedback] = useState('');
  if (!book && warning) return <p role="alert">本机工作区未能载入，请确认 5187 服务已启动后刷新。原记录未被覆盖。</p>;
  if (!book) return <p>正在载入个人工作区…</p>;
  const role = template(person),
    info = person.basic_info;
  const profile = memories(book);
  const save = services.commit;

  const hint = book.suggestions?.length ? (
    <div className="preference-hint">
      <strong>下次也这样处理吗？</strong> 选择想保留的内容。
      <div>
        {book.suggestions.map((s) => (
          <button
            key={s.text}
            onClick={() => {
              acceptSuggestion(book, s);
              book.suggestions = book.suggestions?.filter((x) => x !== s) ?? [];
              setFeedback('已记住「' + s.text + '」，可在我的记忆中修改。');
              save();
            }}
          >
            ＋ {s.text}
          </button>
        ))}
        <button
          onClick={() => {
            book.dismissed = [...(book.dismissed ?? []), ...(book.suggestions ?? []).map((s) => s.text)];
            book.suggestions = [];
            setFeedback('其余建议未写入画像。');
            save();
          }}
        >
          不再推荐这些
        </button>
      </div>
    </div>
  ) : feedback ? (
    <div className="preference-hint" role="status">
      {feedback}
      <button onClick={() => setFeedback('')}>知道了</button>
    </div>
  ) : !person.conversation_history.length &&
    !book.chats?.length &&
    !profile.length &&
    !book.dismissed?.length ? (
    <div className="preference-hint">
      <strong>初次使用 · {role.role}</strong> 当前仅使用岗位默认项，个人偏好由你确认。
      <div>
        <button
          onClick={() => {
            book.suggestions = suggest('信息披露 关联交易 表格', book)
              .filter((s) => !book.dismissed?.includes(s.text))
              .map((s) => ({ ...s, source: '新员工引导 · 自选偏好' }));
            save();
          }}
        >
          选择关注方向与展示方式
        </button>
      </div>
    </div>
  ) : null;
  const menu = (
    <div className="personal">
      <select
        aria-label="切换演示用户"
        disabled={pendingSummary}
        value={person.user_id}
        onChange={(e) => select(people.find((p) => p.user_id === e.target.value)!)}
      >
        {people.map((p) => (
          <option key={p.user_id} value={p.user_id}>
            {accountLabel(p)}
          </option>
        ))}
      </select>
      <button className="personal-open" onClick={() => dialog.current?.showModal()}>
        我的记忆 <span>{profile.length} 条 ›</span>
      </button>
      {publicPages.length > 0 && <small>公开披露 · 4 家企业 / 45 份文档</small>}
      {publicPages.length > 0 && (
        <div className="smart-mode">
          <small>{enabled ? '● DeepSeek' : 'DeepSeek 未连接'}</small>
          <small>提问、近期问题、长期记忆、记忆修改请求、最多两组历史提问与回答摘要及命中原文会发给模型。仅用演示数据。</small>
        </div>
      )}
      {warning && <small role="alert">本机数据读取或保存失败，请复制未保存内容后刷新，避免多个窗口同时编辑</small>}
    </div>
  );
  return (
    <>
      <App
        personalHint={hint}
        jumpToChat={jump}
        services={services.adapter}
        personalMenu={menu}
        personalRole={role.role}
        lastChat={book.lastChat}
        loadChat={async chatId=>loadDeferred(id,book.chats!.find(c=>c.id===chatId)!)}
        selectChat={(chatId) => {
          book.lastChat = chatId;
          save();
        }}
      />
      <dialog
        className="personal personal-sheet"
        ref={dialog}
        aria-label="我的记忆"
        onClose={() => edit('')}
        data-revision={revision}
      >
        <header>
          <strong>我的记忆</strong>
          <button onClick={() => dialog.current?.close()}>关闭 ×</button>
        </header>
        <section>
          <small>
            用户画像　/　{info.department}
          </small>
          <h2>{person.conversation_history.length ? info.position : accountLabel(person)}</h2>
          <div>
            {info.education}　{info.certification.join(' · ')}
          </div>
          <div className="personal-summary">
            <strong>用户摘要</strong>
            <p aria-live="polite">
              {book.aiSummary?.text || memorySummary(person, book)}
            </p>
            {enabled && support && (
              <>
                <button
                  disabled={pendingSummary}
                  onClick={async () => {
                    building(true);
                    report('');
                    try {
                      const result = await generateSummary(person, book);
                      const text = result.summary?.trim();
                      if (!text) throw new Error('Empty summary');
                      const previous=book.aiSummary;
                      book.aiSummary = { text };
                      try { await store(id,structuredClone(book)); }
                      catch(error){
                        if(previous)book.aiSummary=previous;
                        else delete book.aiSummary;
                        throw error;
                      }
                      refresh(v=>v+1);
                      report('摘要已更新。');
                    } catch {
                      report('智能摘要暂不可用，保留现有摘要。');
                    } finally {
                      building(false);
                    }
                  }}
                >
                  {pendingSummary ? '正在整理…' : '用 DeepSeek 生成摘要'}
                </button>
                <div>
                  <small>{summaryNotice}</small>
                </div>
              </>
            )}
            <small>{book.aiSummary?.text
              ? 'DeepSeek 摘要 · 再次生成时更新'
              : '根据基础资料、历史提问与长期记忆整理'}</small>
          </div>
          <small>岗位关注方向</small>
          <div>{role.topics.map(t => <b key={t}>{t}</b>)}</div>
        </section>
         {import.meta.env.MODE==='demo' && <UserFiles key={person.user_id} user={person.user_id}/>}
        <h3>偏好记忆</h3>
        <form onSubmit={e => {
          e.preventDefault();
          const form = e.currentTarget;
          const text = String(new FormData(form).get('value')).trim();
          if (!rememberText(book, text, '手动添加 · ' + text)) return;
          save();
          form.reset();
        }}>
          <input name="value" required maxLength={150} aria-label="长期记忆内容"
            placeholder="例如，审核收入时先核对回款" />
          <button>添加记忆</button>
        </form>
        {!profile.length && <p>暂无长期记忆。也可以在对话里说「记住……」。</p>}
        {profile.map(i => (
          <article key={i.id}>
            {editing === i.id ? (
              <>
                <textarea
                  aria-label="编辑内容" maxLength={150}
                  value={draft}
                  onChange={(e) => write(e.target.value)}
                />
                <button
                  disabled={!draft.trim()}
                  onClick={() => {
                    if (!rememberText(book, draft, i.source, i)) return;
                    save();
                    edit('');
                  }}
                >
                  保存
                </button>
                <button onClick={() => edit('')}>取消</button>
              </>
            ) : (
              <>
                <p>{i.text}</p>
                <button
                  onClick={() => {
                    edit(i.id);
                    write(i.text);
                  }}
                >
                  编辑
                </button>
                <button
                  onClick={() => {
                    if (confirm('从当前记忆中移除？本地保留失效记录。')) {
                      change(book, i, { removed: true });
                      save();
                    }
                  }}
                >
                  移除
                </button>
                <details>
                  <summary>查看来源</summary>
                  <p>{i.source}</p>
                  {book.chats
                    ?.filter((chat) => i.source.split('\n')[0]?.endsWith(' ' + chat.id))
                    .map((chat) => (
                      <button
                        key={chat.id}
                        onClick={() => {
                          dialog.current?.close();
                          setJump({ id: chat.id });
                        }}
                      >
                        回到原对话 · {chat.title}
                      </button>
                    ))}
                </details>
              </>
            )}
          </article>
        ))}
        <footer>真实披露 · 模拟对话 · 未加密，请勿录入真实资料</footer>
      </dialog>
    </>
  );
}

