const sections = {neuro:"神经生物学",aging:"衰老",other:"其它生物学原创研究"};
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateOK = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const shift = (d,n) => new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const bjDay = () => new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const release = day => Date.parse(day+'T09:00:00+08:00');
const visibleDay = () => Date.now()>=release(bjDay())?bjDay():shift(bjDay(),-1);
const fmt = s => s.slice(0,4)+'年'+Number(s.slice(5,7))+'月'+Number(s.slice(8))+'日';
const articleRows=(rows,issue)=>rows.map(a=>'<details><summary>'+esc(a.zh)+'</summary><div class="detail"><p class="en" lang="en">'+esc(a.title)+'</p><p class="meta">'+esc(a.journal)+' · JIF '+esc(a.jif)+'（'+esc(a.year)+'） · 首发 '+esc(a.date)+(a.date<shift(issue,-1)?' · 补录':'')+(a.groups.length>1?' · 跨领域':'')+'</p>'+[['研究问题',a.question],['研究方法',a.method],['主要发现',a.finding]].map(([k,v])=>'<p><b>'+k+'</b>'+esc(v)+'</p>').join('')+'<a class="read" href="'+esc(a.source)+'" target="_blank" rel="noopener noreferrer">阅读原文</a><a class="read small" href="'+esc(a.jifSource)+'" target="_blank" rel="noopener noreferrer">期刊指标来源</a></div></details>').join('');
const rowsFor=(issue,g)=>issue.articles.filter(a=>a.groups.includes(g)&&a.date===shift(issue.date,-1));
function edition(issue,g,old){
 const d=issue.date,pub=shift(d,-1),partial=issue.status==='partial', when=new Date(issue.updatedAt);
 const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(Math.max(+when,release(d)));
 const title=old?'往期日报':'今日日报';
 const mast='<div class="mast"><h1>'+title+'</h1><div class="date"><strong>'+fmt(d)+'</strong><span>收录 '+fmt(pub)+' 首次在线发表的原创研究</span></div></div><div class="strip"><span>'+ (partial?'已核实条目 · 持续补录':'本期已更新')+'</span><span>原创研究　|　期刊 JIF &gt; 10</span></div>';
 if(g){const list=g==='backfill'?issue.articles.filter(a=>a.date<pub):rowsFor(issue,g);return shell('本期文章',mast+'<div class="single"><a href="?date='+d+'">返回本期首页</a><h2>'+esc(sections[g]||'往日补录')+' · '+list.length+' 篇</h2>'+articleRows(list,d)+'</div>',old)}
 const column=g=>{const rows=rowsFor(issue,g);return '<section class="col" style="--accent:var(--'+(g==='neuro'?'teal':'ochre')+')"><div class="col-head"><h2>'+sections[g]+'</h2><span class="count">'+(partial?'已核实 ':'共 ')+'<b class="num">'+rows.length+'</b> 篇</span></div><img class="banner" alt="" src="./image/'+g+'.webp"><p class="label">今日精选</p>'+(rows.length?articleRows(rows.slice(0,3),d)+'<a class="more" href="?date='+d+'&amp;section='+g+'">查看全部 '+rows.length+' 篇</a>':'<p class="empty">'+(partial?'目前尚无已核实条目，检索仍待补全。':'本期未检索到符合条件的原创论文。')+'</p>')+'</section>'};
 const others=rowsFor(issue,'other'),late=issue.articles.filter(a=>a.date<pub);
 return shell(title,mast+'<div class="cols">'+column('neuro')+column('aging')+'</div><section class="other"><h2>'+sections.other+'</h2><em>Nature · Science · Cell</em>'+ (others.length?articleRows(others,d):'<p class="empty">'+(partial?'本期尚无已核实条目。':'本期未检索到符合条件的其它生物学论文。')+'</p>')+'</section>'+(late.length?'<p><a href="?date='+d+'&amp;section=backfill">往日补录 · '+late.length+' 篇</a></p>':'')+'<aside class="'+(partial?'notice':'small')+'">'+esc(issue.coverageNote)+'</aside><p class="small">本期最近更新 '+esc(when.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}))+' '+time+'（北京时间）。跨领域论文分别计入相应栏目。</p>',old);
}
function shell(title, body, archived = false) {
  document.title = title + ' · 神经与衰老日报';
  document.querySelector('main').innerHTML = body;
  const tabs = document.querySelectorAll('nav a');
  tabs.forEach((a, i) => i === Number(archived) ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
}
async function getJSON(path) {
  const result = await fetch(path, {cache:'no-store'});
  if (!result.ok) throw Error(String(result.status));
  return result.json();
}
async function loadPage() {
  const params = new URLSearchParams(location.search);
  const today = visibleDay();
  const days = (await getJSON('./dates.json')).filter(d => dateOK(d) && d <= today).sort().reverse();
  if (params.has('archive')) {
    return shell('历史归档','<div class="mast"><h1>历史归档</h1></div>' + days.map(d => '<div class="issue"><a href="?date='+d+'">'+fmt(d)+'</a><span>收录 '+fmt(shift(d,-1))+' 首发研究</span></div>').join(''),true);
  }
  const day = params.get('date') || today;
  if (!days.includes(day)) return shell('日报整理中','<div class="mast"><h1>日报整理中</h1></div><a href="?archive">阅读历史日报</a>');
  const group = params.get('section');
  const issue = await getJSON('./issues/'+day+'.json');
  if (issue.date !== day) throw Error('期号不匹配');
  edition(issue, [...Object.keys(sections),'backfill'].includes(group) ? group : null, day !== today);
}
function refresh() {
  loadPage().catch(() => shell('读取失败','<p>暂时无法读取日报。</p><a href="">重新加载</a>'));
}
refresh();
if (!location.search) {
  const next = Date.now() < release(bjDay()) ? release(bjDay()) : release(shift(bjDay(),1));
  setTimeout(() => location.reload(), next - Date.now() + 100);
}
