// An article page (/news/<id>): the text is in the page in both languages; this adds the photo,
// the language switch, related articles and the latest list from /articles.json.
{
const a=JSON.parse($('art').textContent);
let list=[];
const card=s=>`<a class="pc" href="${href(s)}">${photo(s)}<div><span class="tag">${esc(dn(s)||t('national'))}</span></div><h3>${esc(s.title)}</h3><div class="meta">${esc(ago(s.time))}</div></a>`;
function draw(){
 const s=view(a);
 document.title=s.title+' · Uttar Pradesh Story';
 // The article's own photo with its credit, or a representative one matched to its place and topic.
 if($('ph'))$('ph').outerHTML=`<figure class="hero-ph${s.image?'':' th'}" id="ph">${s.image?img(s.image,s.title,false):stockImg(s).replace(' loading="lazy"','')}<figcaption>${s.image?esc(s.imageCredit):esc(t('rep'))}</figcaption></figure>`;
 const all=list.map(view).filter(x=>x.id!==a.id);
 const up=all.filter(x=>x.section==='up');
 const same=s.division?up.filter(x=>x.division===s.division):[];
 const rel=[...same,...(s.positive?up.filter(x=>x.positive):[]),...(s.section==='national'?all.filter(x=>x.section==='national'):[]),...up]
  .filter((x,i,arr)=>arr.findIndex(y=>y.id===x.id)===i).slice(0,6);
 $('relh').textContent=same.length?t('moreFrom').replace('{d}',lang==='hi'?(s.divisionHi||s.division):s.division):t('top');
 $('rel').innerHTML=rel.map(card).join('');
 $('relband').hidden=!rel.length;
 const used=new Set(rel.map(x=>x.id));
 const latest=up.filter(x=>!used.has(x.id)).slice(0,10);
 $('latest').innerHTML=latest.map(x=>`<li><a class="ph" href="${href(x)}"><div class="d">${esc(dn(x))}<small>${esc(ago(x.time))}</small></div><div><h3>${esc(x.title)}</h3></div>${photo(x)}</a></li>`).join('');
 $('latestband').hidden=!latest.length;
 const tk=up.slice(0,8).map(x=>`${dn(x)}: ${x.title}`).join('   ·   ');
 $('tick').textContent=tk?tk+'   ·   '+tk:'';
}
onLangChange(draw);
$('sf').addEventListener('submit',e=>{e.preventDefault();const q=$('q').value.trim();location.href='/?lang='+lang+(q?'&q='+encodeURIComponent(q):'')+'#up';});
applyText();draw();
loadArticles().then(j=>{list=j.articles||[];draw()});
}
