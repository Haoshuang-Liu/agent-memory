// Keep the original text and source order. PDF visual line wraps are weak boundaries.
const limit = 480;
const overlap = 60;
const number = '[一二三四五六七八九十百千万〇零两0-9]+';
const heading = new RegExp('(?=^[ \\t]*(?:#{1,6}[ \\t]+|问题[ \\t]*'+number+'|第'+number+'[章节条]|'+number+'、))','m');
const boundaries = [
  heading,
  /\n[ \t]*\n+|(?=^[ \t]*[（(][一二三四五六七八九十0-9]+[）)])/m,
  /[。！？!?]+[”’」』）】]*|[.](?=\s|$)/,
  /[；;]|\n/,
  /[，,](?!\d)|、/,
];

function split(text, level) {
  if (text.length <= limit) return [text];
  if (level === boundaries.length) {
    const parts = [];
    for (let i=0; i<text.length;) {
      let end=Math.min(text.length,i+limit);
      if (/[\uD800-\uDBFF]/.test(text[end-1]) && end<text.length) end--;
      parts.push(text.slice(i,end));
      if (end===text.length) break;
      i=end-overlap;
      if (/[\uDC00-\uDFFF]/.test(text[i])) i++;
    }
    return parts;
  }
  const rule=boundaries[level];
  const parts=[];
  let start=0, pending='';
  function append(unit) {
    if (!unit) return;
    if (pending.length+unit.length>limit) {
      if (pending) parts.push(pending);
      pending='';
    }
    if (unit.length>limit) parts.push(...split(unit,level+1));
    else pending+=unit;
  }
  for (const m of text.matchAll(new RegExp(rule.source,rule.flags+'g'))) {
    const end=m.index+m[0].length;
    append(text.slice(start,end));
    start=end;
  }
  append(text.slice(start));
  if (pending) parts.push(pending);
  return parts;
}

export function documentChunks(content) {
  const parts=[];
  for (const part of split(content.trim(),0)) {
    if (!part.trim()) continue;
    const previous=parts.at(-1);
    // Keep a short heading with its first paragraph, and fold small tails back.
    if (previous && previous.length+part.length<=limit &&
        (previous.length<80 || part.length<80) && !heading.test(part.trimStart().split('\n',1)[0])) {
      parts[parts.length-1]+=part;
    } else parts.push(part);
  }
  // Only carry a complete short sentence across a continuation, never across headings.
  return parts.map((part,i)=>{
    if (!i || heading.test(part.trimStart().split('\n',1)[0]) || part.length>=limit) return part;
    const tail=parts[i-1].match(/(?:^|[。！？\n])([^。！？\n]{1,58}[。！？]\s*)$/u)?.[1];
    return tail && tail.length<=overlap && tail.length+part.length<=limit ? tail+part : part;
  });
}
