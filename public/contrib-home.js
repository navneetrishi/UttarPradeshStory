// The "Readers' stories" band on the home page: approved contributor stories, shown in both editions as written.
{
const band=$('aapki');
let list=[];
function draw(){
 band.hidden=!list.length;
 $('aapkigrid').innerHTML=list.slice(0,8).map(s=>`<a class="pc" href="${rHref(s)}">${s.photos?`<img src="${rImg(s,0)}" alt="" loading="lazy">`:''}<div><span class="tag">${esc(rPlace(s))}</span></div><h3 lang="${s.lang}">${esc(s.title)}</h3><div class="meta">${esc(t('rBy'))} ${esc(s.name)} · ${esc(ago(s.time))}</div></a>`).join('');
}
fetch('/api/stories').then(r=>r.ok?r.json():{}).then(j=>{list=j.stories||[];draw()}).catch(()=>{});
$('lang').addEventListener('click',draw);
}
