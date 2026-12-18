// @vitest-environment jsdom
import { createElement } from 'react';
import { it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../../web/src/App.js';
import { createDemoWorkbenchServices } from '../../web/src/services/workbench-services.js';
it('个人工作台默认收起企业面板，支持手动展开', async () => {
  const user = userEvent.setup();
  try {
    render(
      createElement(App, {
        services: createDemoWorkbenchServices(),
        personalMenu: createElement('span', {}, '我的记忆'),
      }),
    );
    expect(screen.getByRole('heading', { name: '今天想从哪项工作开始？' })).toBeTruthy();
    expect(screen.getByPlaceholderText('查企业、提问题，或告诉我你想记住什么…')).toBeTruthy();
    expect(screen.queryByLabelText('企业记忆面板')).toBeNull();
    await user.click(screen.getByRole('button', { name: '展开记忆面板' }));
    expect(screen.getByLabelText('企业记忆面板')).toBeTruthy();
  } finally {
    cleanup();
  }
});

it('新员工首问出现确认按钮，确认后画像更新且无需 LLM', async () => {
  const { PersonalDemo } = await import('../../web/src/PersonalDemo.js');
  const user = userEvent.setup();
  try {
    sessionStorage.setItem('personal-demo-account', 'user_disclosure_cold_005');
    render(createElement(PersonalDemo));
    const box = await screen.findByLabelText('提问、查询企业或添加记忆');
    await user.type(box, '帮我分析泽瑞生物的现金流，用表格展示{Enter}');
    const focus = await screen.findByRole('button', { name: /＋ 现金流/ }, { timeout: 5000 });
    expect(screen.getByText(/4.85/)).toBeTruthy();
    await user.click(focus);
    await user.click(screen.getByRole('button', { name: /＋ 表格/ }));
    expect(screen.getByText(/已记住「表格」/)).toBeTruthy();
  } finally {
    sessionStorage.clear();
    cleanup();
  }
});

it('我的记忆单页可新增、编辑并移除，无分类和工作事项入口', async () => {
  const { PersonalDemo } = await import('../../web/src/PersonalDemo.js');
  const user = userEvent.setup();
  const show = HTMLDialogElement.prototype.showModal;
  const confirm = window.confirm;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.confirm = () => true;
  try {
    sessionStorage.setItem('personal-demo-account', 'user_disclosure_cold_005');
    render(createElement(PersonalDemo));
    await user.click(await screen.findByRole('button', {name:/我的记忆/}));
    const label = '上市公司信披监管 · 新员工';
    expect(screen.getByRole('option', {name:label, selected:true})).toBeTruthy();
    expect(screen.getByRole('heading',{name:label})).toBeTruthy();
    expect(screen.getByRole('heading',{name:'偏好记忆'})).toBeTruthy();
    expect(screen.queryByLabelText('添加类型')).toBeNull();
    expect(screen.queryByText(/工作事项|操作记录|演示指南/)).toBeNull();
    await user.type(screen.getByLabelText('长期记忆内容'),'审阅先看原文');
    await user.click(screen.getByText('添加记忆'));
    await user.click(screen.getByText('编辑'));
    await user.type(screen.getByLabelText('编辑内容'),'及页码');
    await user.click(screen.getByText('保存'));
    expect(screen.getByText('审阅先看原文及页码')).toBeTruthy();
    await user.click(screen.getByText('移除'));
    expect(screen.queryByText('审阅先看原文及页码')).toBeNull();
  } finally {
    HTMLDialogElement.prototype.showModal = show;
    window.confirm = confirm;
    sessionStorage.clear();
    cleanup();
  }
});
