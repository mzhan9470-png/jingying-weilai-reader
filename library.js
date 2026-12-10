const app=document.querySelector('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const base=new URL('./',location.href),decoder=new TextDecoder('utf-8',{fatal:true});
let config=null,key=null,readerLabel='',readerId='',books=[],cleanup=()=>{},navigation=0,preview=false;
let prefs={font:20,dark:false},progress={};
try{prefs={...prefs,...JSON.parse(localStorage.getItem('reading-preferences')||'{}')};}catch{}
prefs.font=Math.round(Math.max(16,Math.min(32,Number(prefs.font)||20)));
const chapters=new Map(),metadata=new Map(),searchIndexes=new Map(),assets=new Map();
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function bytes(relative){const res=await fetch(new URL(relative,base),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)throw Object.assign(new Error('资源加载失败，请检查网络后重试。'),{status:res.status});return new Uint8Array(await res.arrayBuffer());}
async function decrypt(data,cryptoKey=key,compressed=true){const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},cryptoKey,data.slice(12));return compressed?new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():raw;}
async function record(relative){return JSON.parse(decoder.decode(await decrypt(await bytes(config.version+'/'+relative))));}
async function asset(book,name){
  const id=book+'/'+name;if(!assets.has(id))assets.set(id,(async()=>{const plain=await decrypt(await bytes(`${config.version}/${book}/a-${name}.bin`),key,false);return URL.createObjectURL(new Blob([plain],{type:({'jpg':'image/jpeg','svg':'image/svg+xml'}[name.split('.').pop()]||'image/'+name.split('.').pop())}));})().catch(e=>{assets.delete(id);throw e;}));return assets.get(id);
}
async function chapter(book,index){const id=book+'/'+index;if(!chapters.has(id)){if(chapters.size>20)chapters.delete(chapters.keys().next().value);chapters.set(id,record(`${book}/c-${index}.bin`).catch(e=>{chapters.delete(id);throw e;}));}return chapters.get(id);}
async function bookMeta(id){if(!metadata.has(id))metadata.set(id,record(id+'/meta.bin'));return metadata.get(id);}
function save(){try{localStorage.setItem('reading-preferences',JSON.stringify(prefs));if(readerId)localStorage.setItem('private-library-progress:'+readerId,JSON.stringify(progress));}catch{}}
function loadProgress(){progress={};try{progress=JSON.parse(localStorage.getItem('private-library-progress:'+readerId)||'{}');if(!progress||typeof progress!=='object'||Array.isArray(progress))progress={};}catch{}}
function toast(message){$('.toast')?.remove();const el=document.createElement('div');el.className='toast';el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),5000);}
function go(hash=''){history.pushState(null,'',base.pathname+hash);route();}
function gate(message=''){
  cleanup();cleanup=()=>{};document.body.className='';
  app.innerHTML=`<main class="login-wrap"><section class="login"><div class="eyebrow">PRIVATE LIBRARY</div><h1>一隅书房</h1><p class="intro">凭你的专属邀请码，找一本书，慢慢读。</p><form id="unlock"><label for="code">邀请码</label><input id="code" type="password" autocomplete="off" required maxlength="100" placeholder="请输入你的独立邀请码"><button class="primary" type="submit">进入书房</button><p class="message" id="message" role="alert">${esc(message)}</p></form><p class="notice gate-note">无需登录 GPT 或 GitHub。请向书库主人获取邀请码，并使用较新版本的浏览器打开。<br>阅读进度保存在此设备的浏览器中，不会上传阅读记录。邀请码可以在多台设备使用，不绑定设备。</p></section></main>`;
  $('#unlock').onsubmit=async e=>{
    e.preventDefault();const button=$('#unlock button');button.disabled=true;$('#message').textContent='正在解锁书库…';
    try{
      if(!crypto.subtle||!globalThis.DecompressionStream)throw new Error('请使用支持安全加密的新版本 Chrome、Edge、Safari 或 Firefox。');
      config=JSON.parse(decoder.decode(await bytes('config.json?current='+Date.now())));
      const code=$('#code').value.trim().toUpperCase();
      const locator=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code)));
      let wrapped;
      try{wrapped=await bytes(`${config.version}/invites/${locator}.bin`);}catch(e){if(e.status===404)throw new Error('邀请码不正确，请检查后重试。');throw e;}
      const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveKey']);
      const inviteKey=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(config.salt),iterations:config.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
      let invitation;
      try{invitation=JSON.parse(decoder.decode(await decrypt(wrapped,inviteKey)));}catch{throw new Error('邀请码校验失败，请刷新后重试。');}
      key=await crypto.subtle.importKey('raw',b64(invitation.key),{name:'AES-GCM'},false,['decrypt']);readerLabel=invitation.label;readerId=locator;loadProgress();for(const [id,p] of Object.entries(invitation.progress||{}))if(!progress[id]||(p.updated||0)>(progress[id].updated||0))progress[id]=p;save();
      const catalog=JSON.parse(decoder.decode(await decrypt(await bytes(config.catalog))));books=catalog.books;
      $('#code').value='';await route();
    }catch(e){$('#message').textContent=e.message;button.disabled=false;}
  };
}
function logout(){preview=false;cleanup();cleanup=()=>{};key=null;readerId='';progress={};books=[];chapters.clear();metadata.clear();searchIndexes.clear();for(const value of assets.values())value.then(URL.revokeObjectURL).catch(()=>{});assets.clear();history.replaceState(null,'',base.pathname);gate();}
async function shelf(token){
  document.body.className='';
  app.innerHTML=`<header class="topbar"><span class="brand">一隅书房</span><nav><span class="muted">${esc(readerLabel)}</span><button id="export-progress">导出进度</button><button id="import-progress">导入进度</button><input id="progress-file" type="file" accept="application/json,.json" class="hidden"><button id="lock">锁定书房</button></nav></header><main class="container"><section class="hero"><div><div class="eyebrow">你的阅读时光</div><h1>在这里，翻开下一页。</h1><p>书架里有 ${books.length} 本书。留一点时间，给阅读。</p></div><input class="search-books" id="book-search" aria-label="搜索书名或作者" placeholder="搜索书名或作者"></section><div class="tabs"><button class="selected" data-series="all">全部书目</button></div><section class="book-grid" id="book-grid"></section><p class="shelf-footer">各邀请码的进度分别保存在本机浏览器，不自动同步到其他设备。更换设备时，可导出后用同一个邀请码导入进度。清除浏览器数据会删除本机进度。<br>刷新或重新打开网页时，需再次输入邀请码。公开框架版不包含任何实际书籍。</p></main>`;
  $('#lock').onclick=logout;
  $('#export-progress').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:1,reader:readerId,progress},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='书房阅读进度.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $('#import-progress').onclick=()=>$('#progress-file').click();
  $('#progress-file').onchange=async e=>{
    try{const f=e.target.files[0];if(!f)return;if(f.size>1000000)throw new Error('进度文件过大。');const value=JSON.parse(await f.text());if(value.format!==1||value.reader!==readerId||!value.progress||Array.isArray(value.progress)||typeof value.progress!=='object')throw new Error('请使用相同邀请码导出的有效进度文件。');const clean={};for(const [id,p] of Object.entries(value.progress)){const b=books.find(b=>b.id===id);if(!b)continue;if(!p||!Number.isInteger(p.chapter)||p.chapter<0||p.chapter>=b.chapterCount||typeof p.scroll!=='number'||!Number.isFinite(p.scroll)||p.scroll<0||p.scroll>1)throw new Error('进度文件中的章节或位置不正确。');clean[id]={chapter:p.chapter,scroll:p.scroll,updated:Number(p.updated)||Date.now()};}for(const [id,p] of Object.entries(clean))if(!progress[id]||p.updated>=(progress[id].updated||0))progress[id]=p;save();await draw();toast('已导入此邀请码的阅读进度。');}catch(e){toast(e.message);}finally{if($('#progress-file'))$('#progress-file').value='';}
  };
  let series='all',drawNumber=0;
  async function draw(){
    const drawToken=++drawNumber,q=$('#book-search').value.trim().toLowerCase(),list=books.filter(b=>(series==='all'||(series==='douluo'?!!b.series:!b.series))&&`${b.title} ${b.author}`.toLowerCase().includes(q));
    $('#book-grid').innerHTML=list.map(b=>`<article class="book-card"><div class="cover">${b.cover?`<img data-cover="${b.id}" alt="${esc(b.title)}封面">`:`<span class="text-cover">${esc(b.title)}</span>`}</div><div class="book-info"><span class="tag">${esc(b.series||'阅读藏书')}</span><h2>${esc(b.title)}</h2><p>${esc(b.author||'原书作者')}<br>${b.chapterCount} 个原文件章节 · ${b.images} 张图片</p><p>${progress[b.id]?'第 '+(progress[b.id].chapter+1)+' 节 · 约 '+((progress[b.id].percent??((progress[b.id].chapter+progress[b.id].scroll)/b.chapterCount))*100).toFixed(1)+'%':'还未开始'}</p><button class="primary" data-book="${b.id}">${progress[b.id]?'继续阅读':'开始阅读'}</button></div></article>`).join('')||'<p class="empty">'+(books.length?'没有找到对应书目。':'书架目前为空。请由部署者自行添加有权使用的资源。')+'</p>';
    await Promise.allSettled(list.map(async b=>{if(!b.cover)return;const src=await asset(b.id,b.cover);if(token!==navigation||drawToken!==drawNumber)return;const image=document.querySelector(`[data-cover="${b.id}"]`);if(image)image.src=src;}));
  }
  $('#book-search').oninput=draw;
  $('.tabs').onclick=e=>{const b=e.target.closest('[data-series]');if(!b)return;series=b.dataset.series;document.querySelectorAll('[data-series]').forEach(x=>x.classList.toggle('selected',x===b));draw();};
  $('#book-grid').onclick=e=>{const b=e.target.closest('[data-book]');if(b)go('#book='+b.dataset.book);};await draw();
}
async function readBook(id,requested,fragment,token){
  if(!books.some(b=>b.id===id))throw new Error('没有找到这本书。');
  const book=await bookMeta(id);if(token!==navigation)return;
  let index=requested===null?(progress[id]?.chapter||0):Number(requested);if(!Number.isInteger(index)||!book.chapters[index])index=0;
  let resume=requested===null?progress[id]?.scroll||0:0,resizeObserver=null,active=true,localLoad=0;
  const weights=[0];for(const c of book.chapters)weights.push(weights.at(-1)+(c.characters||0));
  function fraction(scroll){return weights.at(-1)?(weights[index]+(weights[index+1]-weights[index])*scroll)/weights.at(-1):(index+scroll)/book.chapters.length;}
  document.body.className=prefs.dark?'dark':'';
  app.innerHTML=`<header class="reader-bar"><div class="actions"><button class="return-link" id="back">书架</button><span class="title">${esc(book.title)}</span></div><div class="reader-tools"><button id="show-toc" aria-expanded="false">目录</button><button id="font-down" aria-label="缩小字号">A−</button><span id="font-label">${prefs.font}</span><button id="font-up" aria-label="放大字号">A＋</button><button id="theme">${prefs.dark?'日间':'夜间'}</button></div></header><div class="reader-shell"><aside class="reader-sidebar" id="sidebar"><form id="text-search"><input id="search-query" placeholder="书内搜索（至少 2 字）" aria-label="搜索本书" required minlength="2" maxlength="80"><button>搜索</button></form><input id="toc-filter" placeholder="筛选章节" aria-label="筛选目录"><div class="toc-list" id="toc"></div><div id="search-results"></div></aside><main class="reader-main"><div class="chapter-heading"><p id="chapter-counter"></p><h1 id="chapter-name"></h1><p id="reading-progress-text"></p></div><p id="chapter-loading" class="notice">正在加载章节…</p><iframe id="book-frame" class="reader-frame hidden" title="原书正文" sandbox="allow-same-origin"></iframe><nav class="chapter-nav"><button id="previous">上一节</button><button id="next">下一节</button></nav><p class="reading-note">本机自动保存进度 · 不上传阅读记录</p></main></div>`;
  const frame=$('#book-frame'),sidebar=$('#sidebar');
  function saveProgress(){if(!active)return;const scroll=Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));progress[id]={chapter:index,scroll,percent:fraction(scroll),updated:Date.now()};if($('#reading-progress-text'))$('#reading-progress-text').textContent='全书约 '+(progress[id].percent*100).toFixed(1)+'% · 本节 '+Math.round(scroll*100)+'%';save();}
  let scrollTimer;
  const onScroll=()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(saveProgress,500);};window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('pagehide',saveProgress);
  cleanup=()=>{saveProgress();active=false;resizeObserver?.disconnect();clearTimeout(scrollTimer);window.removeEventListener('scroll',onScroll);window.removeEventListener('pagehide',saveProgress);};
  function toc(){const q=$('#toc-filter').value.trim();$('#toc').innerHTML=book.toc.filter(t=>!q||t.label.includes(q)).map(t=>`<button data-chapter="${t.chapter}" data-fragment="${esc(t.fragment)}" class="${t.chapter===index?'current':''}">${esc(t.label)}</button>`).join('');}
  let pendingFragment=fragment;
  function jumpFragment(value){const target=frame.contentDocument?.getElementById(value);if(target)window.scrollTo({top:frame.getBoundingClientRect().top+scrollY+target.getBoundingClientRect().top-125,behavior:'smooth'});}
  frame.onload=()=>{
    if(!active)return;const doc=frame.contentDocument;const original=doc?.querySelector('#original-book');if(!original||Number(original.dataset.chapter)!==index)return;
    frame.classList.remove('hidden');$('#chapter-loading').classList.add('hidden');
    doc.documentElement.className=`font-${prefs.font}${prefs.dark?' dark':''}`;
    resizeObserver?.disconnect();const resize=()=>{frame.style.height=Math.max(500,Math.ceil(doc.body.getBoundingClientRect().bottom)+20)+'px';};resize();resizeObserver=new ResizeObserver(resize);resizeObserver.observe(doc.body);
    doc.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const match=/^\/api\/books\/([a-z0-9-]+)\/chapters\/(\d+)(?:#(.*))?$/.exec(a.getAttribute('href')||'');if(match){e.preventDefault();const f=decodeURIComponent(match[3]||'');if(Number(match[2])===index&&f)jumpFragment(f);else open(Number(match[2]),f);}});
    if(pendingFragment){jumpFragment(pendingFragment);pendingFragment='';}else if(resume){const amount=resume;resume=0;setTimeout(()=>{if(active)window.scrollTo(0,amount*Math.max(1,document.documentElement.scrollHeight-innerHeight));},250);}
  };
  async function open(next,anchor='',first=false){
    if(!active||!book.chapters[next])return;
    if(!first&&next===index&&frame.contentDocument?.querySelector('#original-book')){if(anchor)jumpFragment(anchor);sidebar.classList.remove('open');$('#show-toc').setAttribute('aria-expanded','false');return;}
    const load=++localLoad;
    if(!first)saveProgress();index=next;pendingFragment=anchor;
    $('#chapter-counter').textContent=`${book.title} · 第 ${index+1} / ${book.chapters.length} 节`;$('#chapter-name').textContent=book.chapters[index].title;
    $('#previous').disabled=index===0;$('#next').disabled=index===book.chapters.length-1;
    history.replaceState(null,'',base.pathname+`#book=${id}&chapter=${index}${anchor?'&anchor='+encodeURIComponent(anchor):''}`);toc();sidebar.classList.remove('open');$('#show-toc').setAttribute('aria-expanded','false');
    try{
      frame.classList.add('hidden');$('#chapter-loading').classList.remove('hidden');$('#chapter-loading').textContent='正在加载章节…';
      const data=await chapter(id,index);if(!active||load!==localLoad)return;
      const safe=data.html.replace(/\bsrc="\/api\/books\/([a-z0-9-]+)\/assets\/([a-f0-9]{24}\.(?:jpg|png|gif|webp|svg))"/g,'data-book="$1" data-asset="$2"');
      const doc=new DOMParser().parseFromString('<!doctype html><html><body><article id="original-book" data-chapter="'+next+'">'+safe+'</article></body></html>','text/html');
      await Promise.all([...doc.querySelectorAll('img[data-asset]')].map(async image=>{image.src=await asset(image.dataset.book,image.dataset.asset);image.removeAttribute('loading');image.removeAttribute('data-book');image.removeAttribute('data-asset');}));
      if(!active||load!==localLoad)return;
      frame.srcdoc=`<!doctype html><html lang="zh-CN" class="font-${prefs.font}${prefs.dark?' dark':''}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src blob: data:; style-src ${base.origin}; base-uri 'none'; form-action 'none'"><title>${esc(book.chapters[index].title)}</title><link rel="stylesheet" href="${new URL('book.css',base)}"></head><body>${doc.body.innerHTML}</body></html>`;
      progress[id]={chapter:index,scroll:resume||0,percent:fraction(resume||0),updated:Date.now()};if($('#reading-progress-text'))$('#reading-progress-text').textContent='全书约 '+(progress[id].percent*100).toFixed(1)+'%';save();if(!first)window.scrollTo(0,0);
    }catch(e){if(active&&load===localLoad){toast(e.message);$('#chapter-loading').textContent='加载失败，请检查网络后重新选择本章。';}}
  }
  $('#back').onclick=()=>go();$('#toc-filter').oninput=toc;
  $('#show-toc').onclick=()=>$('#show-toc').setAttribute('aria-expanded',String(sidebar.classList.toggle('open')));
  sidebar.onclick=e=>{const b=e.target.closest('[data-chapter]');if(b)open(Number(b.dataset.chapter),b.dataset.fragment||'');};
  $('#previous').onclick=()=>open(index-1);$('#next').onclick=()=>open(index+1);
  function font(step){prefs.font=Math.max(16,Math.min(32,prefs.font+step));save();$('#font-label').textContent=prefs.font;const html=frame.contentDocument?.documentElement;if(html)html.className=`font-${prefs.font}${prefs.dark?' dark':''}`;}
  $('#font-up').onclick=()=>font(2);$('#font-down').onclick=()=>font(-2);$('#theme').onclick=()=>{prefs.dark=!prefs.dark;document.body.className=prefs.dark?'dark':'';$('#theme').textContent=prefs.dark?'日间':'夜间';font(0);};
  $('#text-search').onsubmit=async e=>{
    e.preventDefault();const q=$('#search-query').value.trim();if(q.length<2)return;$('#search-results').textContent='正在搜索，首次需下载本书搜索索引…';
    try{if(!searchIndexes.has(id)){if(searchIndexes.size>1)searchIndexes.delete(searchIndexes.keys().next().value);searchIndexes.set(id,record(id+'/search.bin').catch(e=>{searchIndexes.delete(id);throw e;}));}const texts=await searchIndexes.get(id);if(!active)return;const found=[];for(const c of texts){const at=c.text.indexOf(q);if(at>=0){found.push({chapter:c.chapter,title:book.chapters[c.chapter].title,snippet:c.text.slice(Math.max(0,at-25),at+q.length+65)});if(found.length===40)break;}}$('#search-results').innerHTML=`<p class="notice">找到 ${found.length} 条${found.length===40?'（最多显示 40 条）':''}</p>`+found.map(f=>`<button class="search-hit" data-chapter="${f.chapter}">${esc(f.title)}<small>${esc(f.snippet)}</small></button>`).join('');}
    catch(e){if(active)$('#search-results').textContent=e.message;}
  };
  await open(index,fragment,true);
}
async function route(){
  const token=++navigation;cleanup();cleanup=()=>{};
  if(!key&&!preview){gate();return;}
  try{const params=new URLSearchParams(location.hash.slice(1));if(params.has('book'))await readBook(params.get('book'),params.get('chapter'),params.get('anchor')||'',token);else await shelf(token);}
  catch(e){if(token===navigation){toast(e.message);await shelf(token);}}
}
window.addEventListener('popstate',route);
try{config=JSON.parse(decoder.decode(await bytes('config.json')));}catch{}
if(config?.mode==='framework'){
  preview=true;readerLabel='框架预览';readerId='framework-preview';loadProgress();history.replaceState(null,'',base.pathname);await shelf(++navigation);
  $('#lock').textContent='返回入口';$('#lock').onclick=()=>{preview=false;history.replaceState(null,'',base.pathname);gate('公开框架未配置邀请码或书籍。');const form=$('#unlock');form.hidden=true;const p=document.createElement('button');p.className='primary';p.textContent='预览空书架';p.onclick=()=>location.reload();form.after(p);};
}else await route();
