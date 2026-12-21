// Shared by the home page and story pages: language, labels, dates, photos.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const T={
 en:{live:'Live',tagline:'Every story from all 75 districts',searchPh:'Search a district or story',search:'Search',navUp:'Uttar Pradesh',navNat:'Desh · National',navPos:'Achhi Khabar',
  loadingLead:"Loading today's top story…",pics:'Aaj ki badi tasveer',picsSub:"Today's stories in pictures",upH:'Har khabar Uttar Pradesh ki',more:'Show more UP stories',
  natH:'Desh ki badi khabrein',natSub:'Top national',posH:'Achhi Khabar · Good news from UP',posSub:'People, villages and towns doing well',
  about:'Every story from all 75 districts, the national news that matters, and the good news from home.',sections:'Sections',national:'National',
  credit:'Every article on Uttar Pradesh Story is written by our own news desk and editors. Photos marked representative are from Pexels and Unsplash (Frank Holleman, Julian Yu, Manas Aggarwal, Gautam Krishnan, Jagamohan Senapati).',
  all:'All',good:'Achhi khabar',rep:'Representative photo',updated:'Updated',noMatch:'No stories match. Try another area or clear the search.',loading:'Loading the latest stories…',
  fail:'Could not load the news right now. Please refresh in a minute.',posEmpty:'Good news from UP will appear here.',min:' min ago',hr:' hr ago',day:' days ago',toggle:'हिंदी',locale:'en-IN',
  readFull:'Read the full story at',readFullNoSrc:'Read the full story',moreFrom:'More from {d}',latest:'Latest from Uttar Pradesh',notFound:'This story has moved out of the latest news.',back:'See all of today’s stories',goodH:'More good news',top:'Top stories',writing:'Writing the full story…',basedOn:'Based on reporting by',basedOnNoSrc:'Original report',write:'Write for us'},
 hi:{live:'लाइव',tagline:'सभी 75 जिलों की हर खबर',searchPh:'जिला या खबर खोजें',search:'खोजें',navUp:'उत्तर प्रदेश',navNat:'देश',navPos:'अच्छी खबर',
  loadingLead:'आज की बड़ी खबर लोड हो रही है…',pics:'आज की बड़ी तस्वीर',picsSub:'तस्वीरों में आज की खबरें',upH:'उत्तर प्रदेश की हर खबर',more:'यूपी की और खबरें',
  natH:'देश की बड़ी खबरें',natSub:'राष्ट्रीय',posH:'अच्छी खबर · यूपी से',posSub:'लोग, गांव और शहर जो आगे बढ़ रहे हैं',
  about:'सभी 75 जिलों की हर खबर, देश की जरूरी खबरें और घर से अच्छी खबरें।',sections:'सेक्शन',national:'देश',
  credit:'Uttar Pradesh Story की हर खबर हमारे अपने न्यूज़ डेस्क और संपादकों ने लिखी है। प्रतीकात्मक तस्वीरें Pexels और Unsplash से (Frank Holleman, Julian Yu, Manas Aggarwal, Gautam Krishnan, Jagamohan Senapati)।',
  all:'सभी',good:'अच्छी खबर',rep:'प्रतीकात्मक तस्वीर',updated:'अपडेट',noMatch:'कोई खबर नहीं मिली। दूसरा क्षेत्र चुनें या खोज हटाएं।',loading:'ताज़ा खबरें लोड हो रही हैं…',
  fail:'अभी खबरें लोड नहीं हो सकीं। कृपया एक मिनट बाद रिफ्रेश करें।',posEmpty:'यूपी की अच्छी खबरें यहां दिखेंगी।',min:' मिनट पहले',hr:' घंटे पहले',day:' दिन पहले',toggle:'English',locale:'hi-IN',
  readFull:'पूरी खबर पढ़ें:',readFullNoSrc:'पूरी खबर पढ़ें',moreFrom:'{d} की और खबरें',latest:'उत्तर प्रदेश की ताज़ा खबरें',notFound:'यह खबर अब ताज़ा खबरों में नहीं है।',back:'आज की सभी खबरें देखें',goodH:'और अच्छी खबरें',top:'मुख्य खबरें',writing:'पूरी खबर तैयार की जा रही है…',basedOn:'मूल रिपोर्ट:',basedOnNoSrc:'मूल रिपोर्ट',write:'हमारे लिए लिखें'}
};
let lang='hi';
try{lang=new URLSearchParams(location.search).get('lang')||localStorage.getItem('ups-lang')||'hi'}catch{}
// Hindi is the default until a reader switches; their choice is remembered.
if(lang!=='en')lang='hi';
const t=k=>T[lang][k]??T.en[k];
const ago=v=>{if(!v)return'';const m=Math.max(1,Math.round((Date.now()-new Date(v))/60000));return m<60?m+t('min'):m<1440?Math.round(m/60)+t('hr'):Math.round(m/1440)+t('day')};
const dn=s=>lang==='hi'?(s.districtHi||s.district):s.district;
const ext=u=>/^https?:\/\//.test(u)?esc(u):'#';

// Free representative photos (Unsplash License) for stories that have none of their own, matched to place or topic.
const U=id=>`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=75`;
const LIB={varanasi:U('1514907351870-bd69558b9f20'),agra:U('1524492412937-b28074a5d7da'),lucknow:U('1675787755400-0f4ebb8d6c6e'),prayagraj:U('1742316963519-c60232da5c5c'),farm:U('1633410195091-bd66114cef5f'),field:U('1648102796336-0a5f2c417770')};
const GENERIC=[LIB.varanasi,LIB.lucknow,LIB.agra,LIB.prayagraj];
const stockFor=s=>{
 const txt=s.title+' '+(s.summary||'');
 if(s.topic==='farm'||/farm|crop|wheat|paddy|sugarcane|harvest|kisan|किसान|फसल|गन्ना|खेत|धान|गेहूं/i.test(txt))return /paddy|rice|धान/i.test(txt)?LIB.field:LIB.farm;
 const k={Varanasi:'varanasi',Agra:'agra',Lucknow:'lucknow',Prayagraj:'prayagraj'}[s.division];
 if(k)return LIB[k];
 let h=0;for(const c of s.title)h=(h*31+c.charCodeAt(0))>>>0;return GENERIC[h%GENERIC.length];
};
// Photos from other sites over https, or our own (/api/image for editors' photos).
const img=(u,alt,lazy=true)=>/^(https:\/\/|\/(?!\/))/.test(u||'')?`<img src="${esc(u)}" alt="${esc(alt)}" referrerpolicy="no-referrer" ${lazy?'loading="lazy"':''} decoding="async">`:'';
const stockImg=s=>`<img src="${stockFor(s)}" alt="" data-stock="1" referrerpolicy="no-referrer" loading="lazy">`;
// A story's own photo, or a representative one with a label.
const photo=s=>s.image&&!s.imageRep?(s.imageCredit?`<figure class="th">${img(s.image,s.title).replace('<img',`<img data-div="${esc(s.division||'')}"`)}<figcaption>${esc(s.imageCredit)}</figcaption></figure>`:img(s.image,s.title).replace('<img',`<img data-div="${esc(s.division||'')}"`)):`<figure class="th">${s.image?img(s.image,s.title).replace('<img','<img data-stock="1"'):stockImg(s)}<figcaption>${esc(t('rep'))}${s.imageCredit?' · '+esc(s.imageCredit):''}</figcaption></figure>`;
// A photo that fails to load: own photos swap to a representative one.
// Only story photos (not the logo or other page images) are swapped or removed.
const isStory=el=>el.tagName==='IMG'&&!!el.closest('.feed,.pc,.big,.pic-grid,.hero-ph,.rel-grid,.front');
document.addEventListener('error',e=>{const el=e.target;if(!isStory(el))return;
 if(el.classList.contains('ph')||el.classList.contains('bg')){el.remove();return}
 const g=el.closest('.pic-grid a');if(g){g.remove();return}
 if(el.dataset.stock){(el.closest('figure')||el).remove();return}
 const s={title:el.alt||'',division:el.dataset.div||''};
 el.outerHTML=`<figure class="th">${stockImg(s)}<figcaption>${esc(t('rep'))}</figcaption></figure>`;},true);

function applyText(){
 document.documentElement.lang=lang;
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
 for(const el of document.querySelectorAll('[data-tp]'))el.placeholder=t(el.dataset.tp);
 $('lang').textContent=t('toggle');$('lang').lang=lang==='hi'?'en':'hi';
 $('today').textContent=new Date().toLocaleDateString(t('locale'),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
// Article categories: a name in the reader's language and a colour group.
const CAT={Politics:['राजनीति','pol'],Governance:['प्रशासन','pol'],Crime:['अपराध','red'],Courts:['अदालत','red'],Accident:['हादसा','red'],Disaster:['आपदा','red'],
 Sports:['खेल','grn'],Achievers:['उपलब्धि','grn'],Education:['शिक्षा','blu'],Jobs:['नौकरी','blu'],Technology:['तकनीक','blu'],Business:['कारोबार','blu'],Energy:['ऊर्जा','blu'],
 Transport:['परिवहन','tea'],Civic:['शहर','tea'],Weather:['मौसम','tea'],Environment:['पर्यावरण','grn'],Wildlife:['वन्यजीव','grn'],Farming:['खेती','grn'],
 Health:['सेहत','tea'],Religion:['आस्था','mar'],Culture:['संस्कृति','mar'],Defence:['रक्षा','pol'],World:['दुनिया','pol']};
const catName=c=>lang==='hi'?(CAT[c]?.[0]||c):c;
const catGroup=c=>CAT[c]?.[1]||'pol';
// A link to an article's page on this site (an editor's article from the editor desk carries its own).
const href=s=>s.href||`/news/${encodeURIComponent(s.id||'')}`;
// One of our articles (public/articles.json) in the reader's language, in the shape the pages draw.
const view=a=>{const v=a[lang]||a.hi;return{id:a.id,title:v.headline,summary:v.summary||'',district:a.district||'',districtHi:a.districtHi||'',division:a.division||'',divisionHi:a.divisionHi||'',
 section:a.section,positive:!!a.positive,importance:a.importance||3,category:a.category||'',time:a.time,image:a.photo?.url||'',imageRep:false,imageCredit:a.photo?.credit||'',byline:a.byline||'',href:a.href||''}};
const loadArticles=()=>fetch('/articles.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{articles:[]}).catch(()=>({articles:[]}));
function onLangChange(cb){
 $('lang').addEventListener('click',()=>{
  lang=lang==='hi'?'en':'hi';
  try{localStorage.setItem('ups-lang',lang)}catch{}
  try{const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u)}catch{}
  applyText();cb();
 });
}
// Backup for blur: a story photo that turns out narrower than 600 px is swapped for a sharp representative one.
document.addEventListener('load',e=>{const el=e.target;if(!isStory(el)||el.dataset.stock||el.classList.contains('bg'))return;
 if(el.naturalWidth&&el.naturalWidth<600){
  if(el.classList.contains('ph')){el.remove();return}
  const g=el.closest('.pic-grid a');if(g){g.remove();return}
  el.outerHTML=`<figure class="th">${stockImg({title:el.alt||'',division:el.dataset.div||''})}<figcaption>${esc(t('rep'))}</figcaption></figure>`;
 }},true);
