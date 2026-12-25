// @vitest-environment jsdom
import { createElement } from 'react';
import { it, expect, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { readPublicPages } from '../../src/user/source-db.js';
import { installPublicLibrary } from '../../web/src/services/public-library.js';
import { PersonalDemo } from '../../web/src/PersonalDemo.js';
const file = 'data/screened/sources.sqlite';
it.skipIf(!existsSync(file))(
  '智能工作台展示引用、切换用户并保持 DeepSeek',
  async () => {
    installPublicLibrary(readPublicPages(file));
    const user = userEvent.setup();
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url);
        const response = url.endsWith('session')
          ? { token: 'fixture' }
          : url.endsWith('status')
            ? { model: 'deepseek-flash', preferences: true }
            : {
                answer: '运输费用核查 [C1]', followUp: '运输费用列报应核查哪些原始凭证？',
                refs: [
                  { index: 1, id: 'C001_doc_007', page: 1, title: '审议结果', excerpt: '运输费用' },
                ],
                suggestions: [],
              };
        return { ok: true, status: 200, json: async () => response };
      }),
    );
    try {
      render(createElement(PersonalDemo));
      await screen.findByText('● DeepSeek');
      const box = await screen.findByLabelText('提问、查询企业或添加记忆');
      await user.type(box, '旭阳新材审议结果是什么？{Enter}');
      expect(await screen.findByText(/运输费用核查/, {}, { timeout: 4500 })).toBeTruthy();
      const prompt = screen.getByPlaceholderText('运输费用列报应核查哪些原始凭证？') as HTMLTextAreaElement;
      expect(prompt.value).toBe('');
      await user.click(prompt);
      await user.tab();
      expect(prompt.value).toBe('运输费用列报应核查哪些原始凭证？');
      expect(screen.queryByText(/切换离线/)).toBeNull();
      await user.selectOptions(screen.getByLabelText('切换演示用户'), 'user_legal_compliance_003');
      expect(await screen.findByText('● DeepSeek')).toBeTruthy();
      expect(screen.queryByText(/运输费用核查/)).toBeNull();
      expect(screen.queryByDisplayValue('运输费用列报应核查哪些原始凭证？')).toBeNull();
      expect(sessionStorage.getItem('personal-demo-mode')).toBeNull();
      expect(calls.filter((url) => url.endsWith('answer'))).toHaveLength(1);
    } finally {
      cleanup();
      vi.unstubAllGlobals();
      sessionStorage.clear();
    }
  },
  12000,
);

it.skipIf(!existsSync(file))('新提问和刷新保留摘要，再次生成覆盖，失败不覆盖', async () => {
  installPublicLibrary(readPublicPages(file));
  const storage = await import('../../web/src/services/personal-store.js');
  const books = new Map<string, import('../../src/user/memory.js').Book>();
  vi.spyOn(storage, 'store').mockImplementation(async (id, value) => {
    if (value) books.set(id, structuredClone(value));
    return structuredClone(books.get(id));
  });
  const user = userEvent.setup();
  const dialog = HTMLDialogElement.prototype;
  const {showModal, close} = dialog;
  dialog.showModal = function () { this.open = true; };
  dialog.close = function () { this.open = false; };
  let count = 0;
  vi.stubGlobal('fetch', async (url:string, init:RequestInit) => {
    const {kind} = JSON.parse(String(init.body));
    const data = url.endsWith('session') ? {token:'fixture'}
      : url.endsWith('status') ? {model:'deepseek-flash',preferences:true}
      : kind === 'profile' ? {summary:['第一版审核摘要','第二版审核摘要',''][count++]}
      : {answer:'模拟业务回复',refs:[],suggestions:[]};
    return {ok:true,status:200,json:async()=>data};
  });
  const open = async () => {
    await user.click(await screen.findByRole('button',{name:/我的记忆/}));
    return screen.findByText('用 DeepSeek 生成摘要');
  };
  try {
    render(createElement(PersonalDemo));
    await user.click(await open());
    await screen.findByText('第一版审核摘要');
    await user.click(screen.getByText('关闭 ×'));
    await user.type(screen.getByLabelText('提问、查询企业或添加记忆'),'解释应收账款周转率{Enter}');
    await screen.findByText(/模拟业务回复/,{}, {timeout:4500});
    cleanup();
    render(createElement(PersonalDemo));
    const button = await open();
    expect(screen.getByText('第一版审核摘要')).toBeTruthy();
    expect(count).toBe(1);
    await user.click(button);
    await screen.findByText('第二版审核摘要');
    await user.click(button);
    await screen.findByText(/智能摘要暂不可用/);
    expect(screen.getByText('第二版审核摘要')).toBeTruthy();
  } finally {
    cleanup();
    dialog.showModal = showModal;
    dialog.close = close;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  }
},12000);

it.skipIf(!existsSync(file))('真实工作台先持久化再确认，写入失败不会宣称移除成功',async()=>{
  installPublicLibrary(readPublicPages(file));
  const storage = await import('../../web/src/services/personal-store.js');
  let saved: import('../../web/src/services/personal-history.js').PersonalBook | undefined;
  let fail = false;
  vi.spyOn(storage,'store').mockImplementation(async (_,value)=>{
    if(value && fail) throw Error('quota');
    if(value) saved=structuredClone(value);
    return structuredClone(saved);
  });
  vi.stubGlobal('fetch',async (url:string)=>({ok:true,status:200,json:async()=>
    url.endsWith('session') ? {token:'fixture'} : {model:'deepseek-flash',preferences:true}}));
  const user=userEvent.setup();
  try {
    sessionStorage.setItem('personal-demo-account','demo_finance');
    render(createElement(PersonalDemo));
    await screen.findByText('● DeepSeek');
    const box=await screen.findByLabelText('提问、查询企业或添加记忆');
    await user.type(box,'以后回答默认用表格并详细回答{Enter}');
    await screen.findByText(/已记住：以后回答/,{}, {timeout:4500});
    expect(saved?.items.filter(i=>!i.removed)).toHaveLength(2);
    fail=true;
    await user.type(screen.getByLabelText('提问、查询企业或添加记忆'),'移除详细回答{Enter}');
    await screen.findAllByText(/无法确认或保存本次记忆修改/,{}, {timeout:4500});
    expect(saved?.items.filter(i=>!i.removed)).toHaveLength(2);
    expect(screen.queryByText(/已移除「默认详细回答/)).toBeNull();
  } finally {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  }
},12000);
