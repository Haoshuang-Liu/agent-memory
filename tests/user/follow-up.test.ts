// @vitest-environment jsdom
import {createElement} from 'react';
import {expect,it,vi,afterEach} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import {ChatWorkspace} from '../../web/src/components/ChatWorkspace.js';
import {nextQuestion} from '../../src/user/personal-ranking.js';
afterEach(cleanup);
const options={question:'客户集中度如何？',answer:'应关注客户回款及关联交易。',recent:[],past:[],long:'',topics:[],allowed:()=>true,
  candidates:['客户回款怎么查？','关联交易怎么查？']};
it('uses interests to select a relevant next step',()=>{
  for(const topic of ['客户回款','关联交易'])
    expect(nextQuestion({...options,long:topic})).toBe(topic+'怎么查？');
});
it('filters repeats, unsafe commands and out-of-scope candidates',()=>{
  expect(nextQuestion({...options,candidates:[options.question,'以后记住客户回款？','其他企业客户回款怎么查？'],allowed:q=>!q.includes('其他企业')})).toBeUndefined();
  expect(nextQuestion({...options,candidates:[null,'国庆哪天放假？',23]})).toBeUndefined();
});
const send=vi.fn();
const question='客户回款怎么查？';
function view(id='s',followUp=question){
  return createElement(ChatWorkspace,{
    session:{id,title:'会话',updated_at:'',mentioned_company_ids:[],messages:[{id,role:'assistant',text:'回答',timestamp:'',followUp}]},
    personal:true,companies:[],panelOpen:false,pdfUploading:false,notice:'',attachmentsSupported:false,
    onClearNotice:vi.fn(),onOpenMobileNav:vi.fn(),onTogglePanel:vi.fn(),onSendMessage:send,
    onUploadFileFromChat:vi.fn(async()=>{}),onCancelPdfUpload:vi.fn(),onOpenMemoryRecord:vi.fn(),
    onOpenMemoryVersion:vi.fn(),onFocusCaptureEvent:vi.fn()
  });
}
it('Tab accepts, Enter submits once, composition does not send',()=>{
  render(view());
  const box=screen.getByRole('textbox') as HTMLTextAreaElement;
  fireEvent.keyDown(box,{key:'Tab',shiftKey:true});
  expect(box.value).toBe('');
  fireEvent.keyDown(box,{key:'Tab'});
  expect(box.value).toBe(question);
  fireEvent.keyDown(box,{key:'Enter',isComposing:true});
  expect(send).not.toHaveBeenCalled();
  fireEvent.keyDown(box,{key:'Enter'});
  expect(send).toHaveBeenCalledExactlyOnceWith(question);
});
it('Escape and manual input hide recommendations, changing session clears accepted text',()=>{
  const ui=render(view());
  const box=screen.getByRole('textbox') as HTMLTextAreaElement;
  fireEvent.keyDown(box,{key:'Escape'});
  expect(box.placeholder).not.toBe(question);
  ui.rerender(view('s2'));
  fireEvent.change(box,{target:{value:'自填'}});
  expect(box.placeholder).not.toBe(question);
  ui.rerender(view('s3'));
  fireEvent.click(screen.getByRole('button',{name:/采纳追问/}));
  expect(box.value).toBe(question);
  ui.rerender(view('s4',''));
  expect(box.value).toBe('');
  expect(box.placeholder).not.toBe(question);
});
