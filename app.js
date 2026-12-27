'use strict';
/* Sample digger. No accounts, no keys, no AI calls: a hand-kept library (data.js) plus free public databases. */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const flat=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\$/g,'s').replace(/&/g,'and').replace(/[^\p{L}\p{N}]+/gu,'');
const bare=s=>String(s??'').replace(/\s*[([](feat|ft|with|prod|remaster|radio|album|single|explicit|clean|bonus|\d{4})[^)\]]*[)\]]/gi,'').replace(/\s+-\s+.*(remaster|version|edit|mix|live).*$/i,'').replace(/\s+(feat|ft)\.?\s.*$/i,'').trim();
const same=(a,b)=>{const x=flat(bare(a)),y=flat(bare(b));return !!x&&x===y};
const cover=(cv,n=500)=>/^[0-9a-f]{32}$/.test(cv||'')?`https://cdn-images.dzcdn.net/images/cover/${cv}/${n}x${n}-000000-80-0-0.jpg`:"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23c9ccd6'/%3E%3Ccircle cx='50' cy='50' r='34' fill='%23101114'/%3E%3Ccircle cx='50' cy='50' r='12' fill='%23ff6d4f'/%3E%3C/svg%3E";
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>',PAUSE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';

/* ---------- free databases ---------- */
let jn=0;
function dz(path){ // Deezer only answers other sites through JSONP
  return new Promise((ok,no)=>{const n='dzcb'+(++jn),s=document.createElement('script'),end=()=>{clearTimeout(t);s.remove();window[n]=()=>{}};
    const t=setTimeout(()=>{end();no(Error('slow'))},12000);
    window[n]=d=>{end();d?.error?no(Error(d.error.message||'deezer')):ok(d)};
    s.onerror=()=>{end();no(Error('offline'))};
    s.src=`https://api.deezer.com/${path}${path.includes('?')?'&':'?'}output=jsonp&callback=${n}`;document.head.append(s)})}
const track=x=>({id:x.id,t:bare(x.title),a:(x.artist?.name||'').replace('JAŸ-Z','JAY-Z'),aid:x.artist?.id,cv:x.album?.md5_image||x.md5_image||'',alb:x.album?.id,albt:x.album?.title||''});
const find=(q,n=8)=>dz(`search?limit=${n}&q=${encodeURIComponent(q)}`).then(d=>(d.data||[]).filter(x=>x.preview).map(track));
async function json(u,tries=1){for(let i=0;;i++){try{const r=await fetch(u);if(r.ok)return await r.json();if(i>=tries)throw Error(r.status)}catch(x){if(i>=tries)throw x}await wait(1300*(i+1))}}
const wp=p=>json('https://en.wikipedia.org/w/api.php?origin=*&format=json&action=query&'+new URLSearchParams(p));

const SAMP=/sampl|interpolat|contains? (an? )?(elements?|portions?|excerpts?|re-?sung|replayed)/i;
const OUT=/\b(been|being|was|were|is|later|subsequently) (\w+ ){0,2}(sampled|interpolated) (by|in|on|for)|(sampled|samples|interpolated|interpolates) (it|the song|the track|this|"?its)\b|sampler\b|remix samples/i;
async function fromWikipedia(t,a){
  const key=flat(bare(t)),who=flat(a.split(/,|&| feat/)[0]);
  const seen=new Set(),isOwn=p=>flat(p.title.replace(/\s*\([^)]*\)$/,''))===key&&!/album\)|film\)/i.test(p.title);
  const pull=async(q,n)=>{const l=((await wp({list:'search',srlimit:5,srsearch:q})).query?.search||[]).filter(p=>!seen.has(p.pageid)).sort((x,y)=>isOwn(y)-isOwn(x)).slice(0,n);l.forEach(p=>seen.add(p.pageid));
    return Promise.all(l.map(p=>wp({prop:'extracts',explaintext:1,pageids:p.pageid}).then(d=>d.query.pages[p.pageid]).catch(()=>null)))};
  const hits=[],how=[];let page=null,year=null;
  const scan=pages=>{for(const p of pages){if(!p?.extract)continue;const text=p.extract;if(!flat(text).includes(who))continue;
    const own=isOwn(p);if(own&&!page){page=p.title;year=+(text.slice(0,700).match(/\b(19[3-9]\d|20[0-2]\d)\b/)||[])[0]||null}
    let head='';
    for(const line of text.split('\n')){const h=line.match(/^=+\s*(.*?)\s*=+$/);if(h){head=h[1];continue}
      if(/cover|legacy|remix|other version|in popular|live perf|in other|usage|sampling and|sampled in|chart|accolade|music video/i.test(head)&&!/credit/i.test(head))continue;
      for(const s of line.split(/(?<=[.!?]["”]?)(?<!\b(?:Dr|Mr|Mrs|Ms|Jr|Sr|St|vs|feat|[A-Z])\.)\s+(?=[A-Z"“])/)){
        const mine=own||flat(s).includes(key);if(!mine||/music video|the video|rolling stone|best songs|critics?\b|review/i.test(s))continue;const b=s.match(/(sampl|interpolat)\w*( of)?( the song)? ["“]([^"”]+)/i);if(own&&b&&flat(b[4])===key)continue;
        if(SAMP.test(s)&&!OUT.test(s))hits.push({s:s.trim(),page:p.title,own});
        else if(own&&how.length<2&&/\b(beat|drums?|pitched|sped|slowed|loop|chopp|instrumental|bassline)\b/i.test(s)&&/produc|built|compos|creat|made/i.test(s))how.push({s:s.trim(),page:p.title})}}}};
  scan(await pull(`${bare(t)} ${a} song`,2));
  if(!hits.length)scan(await pull(`"${bare(t)}" ${a} sample credits`,2)); // often the album's page lists it
  return{page,year,hits:hits.sort((x,y)=>y.own-x.own).slice(0,12),how}}
async function fromMusicBrainz(t,a){
  const q=`recording:"${bare(t).replace(/["\\]/g,'')}" AND artist:"${a.replace(/["\\]/g,'')}"`;
  const d=await json('https://musicbrainz.org/ws/2/recording?fmt=json&limit=12&query='+encodeURIComponent(q),2);
  const rs=(d.recordings||[]).filter(r=>same(r.title,t)&&!/live|remix|instrumental/i.test(r.disambiguation||'')).slice(0,3),out=[];let year=null;
  for(const r of(d.recordings||[]).filter(r=>same(r.title,t))){const y=+(r['first-release-date']||'').slice(0,4);if(y&&(!year||y<year))year=y}
  for(const r of rs){await wait(1100);
    const x=await json(`https://musicbrainz.org/ws/2/recording/${r.id}?fmt=json&inc=recording-rels+artist-credits`,2).catch(()=>null);
    for(const l of x?.relations||[])if(l.type==='samples material'&&l.direction==='forward'&&l.recording)out.push({t:l.recording.title,a:(l.recording['artist-credit']||[]).map(c=>c.name).join(' & '),y:+(l.recording['first-release-date']||'').slice(0,4)||null,mb:r.id});
    if(out.length)break}
  return{rels:out,year}}
async function firstYear(t,a){const d=await json('https://musicbrainz.org/ws/2/recording?fmt=json&limit=40&query='+encodeURIComponent(`recording:"${bare(t).replace(/["\\]/g,'')}" AND artist:"${a.replace(/["\\]/g,'')}"`),2);
  const y=(d.recordings||[]).filter(r=>same(r.title,t)).map(r=>+(r['first-release-date']||'').slice(0,4)).filter(y=>y>1900);return y.length?Math.min(...y):null}
// "Prison Song", written and produced by A and sung by B -> B
function creditIn(s,end){const after=s.slice(end,end+170),n="((?:the )?[A-ZÀ-Þ][\\w.'’&$-]*(?: (?:[A-ZÀ-Þ&][\\w.'’&$-]*|and the|of|the))*)",m=after.match(new RegExp('(?:performed|sung|recorded|released) by '+n))||after.match(new RegExp('^[^"“;]{0,60}?\\bby '+n));return m?m[1].replace(/ (and|of|the)$/,'').replace(/([a-z]{3})\.$/,'$1').replace(/^the /,'The '):''}

async function onDeezer(t,a,context){ // the recording whose artist is really named in the text
  const text=flat(context||a),tries=a?[`artist:"${a}" track:"${bare(t)}"`,`${bare(t)} ${a}`]:[`track:"${bare(t)}"`,bare(t)];
  let best=null;
  for(const q of tries){for(const x of await find(q,a?10:60).catch(()=>[])){
      const xt=flat(x.t),tt=flat(bare(t)),xa=flat(x.a),ta=xt===tt?3:xt.startsWith(tt)||tt.startsWith(xt)&&xt.length>4?1.6:0;
      const aa=xa.length>2&&text.includes(xa)?3:a&&(xa.includes(flat(a))||flat(a).includes(xa))?3:0;
      if(!ta||!aa||/karaoke|tribute|cover version/i.test(x.t+x.albt+x.a))continue;
      const s=ta+aa+Math.min(xa.length,14)/20-(/remix|live|sped|slowed/i.test(x.t+x.albt)?1:0);if(!best||s>best.s)best={s,x}}
    if(best?.s>=6)break}
  return best?.x||null}

async function lookup(tr,say){
  say('Reading Wikipedia and MusicBrainz');
  const [w,m]=await Promise.allSettled([fromWikipedia(tr.t,tr.a),fromMusicBrainz(tr.t,tr.a)]);
  if(w.status==='rejected'&&m.status==='rejected')throw Error('offline');
  const W=w.value||{hits:[],how:[]},M=m.value||{rels:[]},c=new Map(),key=flat(bare(tr.t));
  const add=(t,a,ctx,pts,extra)=>{const k=flat(bare(t)).replace(/ing/g,'in');if(!k||flat(bare(t))===key&&!a)return;const o=c.get(k)||{t,a:'',ctx:'',pts:0,src:new Set(),kind:''};o.a=o.a||a||'';o.ctx+=' '+ctx;o.pts+=pts;o.src.add(extra.src);o.y=o.y||extra.y||null;o.kind=o.kind||extra.kind||'';o.vocal=o.vocal||extra.vocal;o.guess=o.guess||extra.guess;c.set(k,o)};
  M.rels.forEach((r,i)=>add(r.t,r.a,r.a,5-i*.3,{src:'MusicBrainz',y:r.y,kind:'sample'}));
  W.hits.forEach((h,i)=>{for(const q of h.s.matchAll(/["“]([^"”]{2,90})["”]/g)){const t=q[1].replace(/[,.]$/,'');if(flat(bare(t))===key)continue;
    const near=h.s.slice(Math.max(0,q.index-60),q.index+q[0].length+70),all=[...new Set(h.s.match(/\b(19[3-9]\d|20[0-2]\d)\b/g))],y=near.match(/\b(19[3-9]\d|20[0-2]\d)\b/)||(all.length===1?[0,all[0]]:null);
    add(t,'',h.s,(h.own?3:3.4)-Math.min(i*.35,2)-(SAMP.test(h.s.slice(0,q.index))?0:.8),{src:'Wikipedia',y:y&&+y[1],kind:/interpolat/i.test(h.s)&&!/sampl/i.test(h.s)?'replay':'sample',guess:h.own&&SAMP.test(h.s.slice(0,q.index))?creditIn(h.s,q.index+q[0].length):'',vocal:/vocal|chorus|hook|voice/i.test(h.s)})}});
  say('Matching the record');
  const ranked=[...c.values()].sort((x,y)=>y.pts-x.pts).slice(0,5);
  const found=(await Promise.all(ranked.map(async o=>{const x=await onDeezer(o.t,o.a,o.ctx).catch(()=>null);return x||o.a||o.guess?{...o,a:o.a||o.guess,x}:null}))).filter(Boolean).filter(o=>!(o.x&&o.x.id===tr.id));
  const [top,...rest]=found;
  const lines=[...W.hits.filter(h=>top&&flat(h.s).includes(flat(bare(top.t)))||h.own).slice(0,4),...W.how].filter((h,i,l)=>l.findIndex(z=>z.s===h.s)===i);
  const r={id:tr.id,t:tr.t,a:tr.a,cv:tr.cv,y:Math.min(M.year||9999,W.year||9999)%9999||null,live:true,lines,page:W.page,
    s:top?{t:top.x?.t||top.t,a:top.x?.a||top.a,id:top.x?.id,cv:top.x?.cv,aid:top.x?.aid,alb:top.x?.alb,y:top.y}:null,
    kind:top?.kind,vocal:top?.vocal,from:top?[...top.src]:[],partial:w.status==='rejected'||m.status==='rejected',
    others:rest.map(o=>({t:o.x?.t||o.t,a:o.x?.a||o.a,id:o.x?.id,cv:o.x?.cv}))};
  if(r.s&&r.y&&r.s.y>r.y)r.s.y=null;
  if(r.s&&!r.s.y){say('Checking the year');r.s.y=await firstYear(r.s.t,r.s.a).catch(()=>null);if(r.y&&r.s.y>r.y)r.s.y=null}
  r.miss=w.status==='rejected'?'Wikipedia':m.status==='rejected'?'MusicBrainz':'';
  r.tags=await tagsFor(top?.x||tr,r.s?r.s.y:r.y,r.vocal).catch(()=>[]);
  return r}
const GEN={'Rap/Hip Hop':'soul funk','R&B':'rnb soul','Soul & Funk':'soul funk',Jazz:'jazz',Rock:'rock guitar',Alternative:'indie rock guitar',Electro:'electronic synth',Dance:'disco upbeat electronic',Pop:'pop vocal','Films/Games':'soundtrack strings',Reggae:'reggae world','Latin Music':'latin world','African Music':'world','Brazilian Music':'world','Asian Music':'world',Classical:'strings piano soundtrack',Blues:'soul guitar raw',Folk:'guitar sad',Country:'guitar warm'};
async function tagsFor(x,y,vocal){const al=x.alb?await dz('album/'+x.alb):null,g=(al?.genres?.data||[]).map(z=>GEN[z.name]||'').join(' ');return[...new Set([...g.split(' '),y?String(Math.floor(y/10)*10).slice(2)+'s':'',vocal?'vocal':''].filter(Boolean))]}

/* ---------- measuring the previews ---------- */
const KEYS=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],MIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const memo=new Map(),SURE=.08;
function tempo(x,sr){ // onset strength in three bands, then a comb over whole beats
  const H=128,bands=[[0,0,0],[0,0,0]],f=[150,1200],k=f.map(q=>1-Math.exp(-2*Math.PI*q/sr)),E=[[],[],[]];let l1=0,l2=0;
  for(let p=0;p+H<x.length;p+=H){const s=[0,0,0];for(let i=0;i<H;i++){const v=x[p+i];l1+=k[0]*(v-l1);l2+=k[1]*(v-l2);s[0]+=l1*l1;s[1]+=(l2-l1)**2;s[2]+=(v-l2)**2}s.forEach((v,i)=>E[i].push(Math.log(1e-5+v/H)))}
  const n=E[0].length,o=new Float32Array(n);for(const e of E)for(let i=2;i<n;i++)o[i]+=Math.max(0,e[i]-(e[i-1]+e[i-2])/2);
  const W=43,c=new Float32Array(n);let s=0;for(let i=0;i<n;i++){s+=o[i];if(i>=W)s-=o[i-W];c[i]=Math.max(0,o[i]-s/Math.min(i+1,W))}
  const M=Math.floor(sr/H*8.2),ac=new Float32Array(M);for(let L=1;L<M;L++){let v=0;for(let i=0;i+L<n;i++)v+=c[i]*c[i+L];ac[L]=v/(n-L)}
  const at=L=>{const i=Math.floor(L),r=L-i;return i+1<M?ac[i]*(1-r)+ac[i+1]*r:0};let b=[-1,0];
  const score=q=>{const L=60/q*sr/H;let v=0;for(let m=1;m<=8;m++)v+=Math.max(at(L*m),at(L*m-1)*.9,at(L*m+1)*.9)/(m<5?1:1.5);return v},near=q=>Math.max(...[-1.5,-1,-.5,0,.5,1,1.5].map(d=>score(q+d)));
  for(let q=60;q<=180;q+=.25){const v=score(q)*Math.exp(-.5*(Math.log2(q/105)/.8)**2);if(v>b[0])b=[v,q]}
  const top=near(b[1]),rival=Math.max(...[2/3,3/4,4/3,3/2].map(k=>near(b[1]*k))); // swing and triplets fool this, so say how sure it is
  return{bpm:b[1],sure:1-rival/top}}
function measure(id){if(!memo.has(id))memo.set(id,(async()=>{
  const d=await dz('track/'+id),buf=await(await fetch(d.preview)).arrayBuffer(),R=11025;
  const a=await new OfflineAudioContext(1,R,R).decodeAudioData(buf),x=a.getChannelData(0),sr=a.sampleRate,ch=Array(12).fill(0),N=4096;
  for(let p=0;p+N<x.length;p+=N)for(let n=0;n<36;n++){const w=2*Math.PI*130.81*2**(n/12)/sr,k=2*Math.cos(w);let s1=0,s2=0;for(let i=0;i<N;i++){const s=x[p+i]*(.5-.5*Math.cos(2*Math.PI*i/N))+k*s1-s2;s2=s1;s1=s}ch[n%12]+=Math.sqrt(Math.max(0,s1*s1+s2*s2-k*s1*s2))}
  const cor=(p,o)=>{const m=ch.reduce((a,b)=>a+b)/12,q=p.reduce((a,b)=>a+b)/12;let u=0,v=0,w=0;for(let i=0;i<12;i++){const a=ch[(i+o)%12]-m,b=p[i]-q;u+=a*b;v+=a*a;w+=b*b}return u/Math.sqrt(v*w||1)};
  let key={r:-1};for(let o=0;o<12;o++)for(const[p,n]of[[MAJ,'major'],[MIN,'minor']]){const r=cor(p,o);if(r>key.r)key={r,name:KEYS[o]+' '+n}}
  let bpm=+d.bpm;if(!(bpm>45)){const e=tempo(x,sr);bpm=e.sure>SURE?e.bpm:0}
  return{bpm:Math.round(bpm),key:key.r>.55?key.name:''}})().catch(x=>{memo.delete(id);throw x}));return memo.get(id)}
function ratio(a,b){return[b/a,b/a*2,b/a/2].sort((x,y)=>Math.abs(Math.log(x))-Math.abs(Math.log(y)))[0]}

/* ---------- words ---------- */
const RECIPE={
loop:['Find a record with two or four clean bars, ideally before the singing starts.','Trim the loop so it lands exactly on the beat, then let it repeat for a minute. If it gets annoying, pick another one.','Cut the low end below about 120 Hz and write your own bassline there.','Add firm drums, and drop them out every eight bars so the loop can breathe.'],
chop:['Put the sample on pads, one slice per beat.','Play the slices in a new order until you find a melody that was not on the record.','Shorten each slice so small gaps appear between them.','Add drums, then move one or two slices slightly late for feel.'],
chopvocal:['Pull the vocal out with a stem splitter.','Cut it into four to eight pieces, by breath or by phrase, and put them on pads.','Play them back as a rhythm, and leave at least one empty beat in every bar.','Add a long quiet reverb and keep your drums dry so the two don\'t blur.'],
speed:['Pick something slow with a strong voice or strings.','Turn off time stretching and speed it up three to six semitones, so pitch and tempo rise together.','Chop it so the best word lands on beat one.','Add deep, slow drums. The low end balances the high voice.'],
slow:['Pick something brighter and faster than the beat you want.','Turn off time stretching and drop it three to five semitones.','Listen for the part that suddenly sounds huge, and loop only that.','Keep the drums simple, because slowed records take up more room.'],
replay:['Learn the riff by ear, or find the notes online.','Play it with your own sound, and change one or two notes.','Match the feel before the sound. Record it by hand and don\'t fix every note.','Build new drums and bass. You still need permission from the songwriter to release it.'],
layer:['Pick a main record for melody and a second one only for texture or drums.','Pitch them into the same key before anything else.','Give each its own space: one low, one mid, one high.','Hold the best layer back until the hook.'],
reverse:['Find a guitar or piano part with long ringing notes.','Reverse it, then line the loudest moments up with your snare.','Mix in a little of the forwards version if it sounds too vague.','Use crisp, dry drums on top.'],
filter:['Loop four bars of something bright.','Put a low-pass filter on it and start almost closed.','Open the filter slowly over eight or sixteen bars.','Bring the kick in just before it is fully open.']};
const TIPS=['Skip to the intro or a gap in the singing, and look for two bars you can loop.','Listen for one chord that rings out. A single good chord is enough to play a whole new progression.','Try the end of the song, where the band often stretches out with no vocal.','Drag the speed slider down below. If it gets better slower, that is your sample.','Drag the speed slider up a few steps and listen to what happens to the voice.','Listen to the drums on their own. Even one good snare is worth taking.'];
const CHIPS=[['Best match',''],['Live dig','live'],['Soul','soul'],['Jazz','jazz'],['Vocals','vocal'],['Dreamy','dreamy'],['Dark','dark'],['Around the world','world'],['Soundtracks','soundtrack'],['Gospel','gospel'],['Drum breaks','drums'],['Synths','synth'],['Upbeat','upbeat']];
const links=(t,a)=>{const q=encodeURIComponent(`${t} ${a}`);return`<a href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">YouTube</a><a href="https://open.spotify.com/search/${q}" target="_blank" rel="noopener">Spotify</a><a href="https://www.discogs.com/search/?type=all&amp;q=${q}" target="_blank" rel="noopener">Vinyl</a>`};

/* ---------- saved on this device ---------- */
const SK='sampleDigger.v1';let store={crate:[],past:[],cache:{}};
try{store={...store,...JSON.parse(localStorage.getItem(SK)||'{}')}}catch{}
const save=()=>{try{localStorage.setItem(SK,JSON.stringify(store));return true}catch{return false}};
const pk=p=>flat(p.t)+'|'+flat(p.a),kept=p=>store.crate.some(c=>pk(c)===pk(p));
function toggleKeep(p){if(kept(p))store.crate=store.crate.filter(c=>pk(c)!==pk(p));else{const{t,a,y,g,grab,flip,known,id,cv}=p;store.crate.unshift({t,a,y,g,grab,flip,known,id,cv})}save();nav()}
const nav=()=>$('#navCrate').textContent='My crate'+(store.crate.length?` (${store.crate.length})`:'');

/* ---------- player ---------- */
const au=$('#au'),reg=new Map();let cur=null,unlocked=false;
const playBtn=(x,label)=>{if(!x?.id)return'';reg.set(+x.id,x);const on=cur===+x.id&&!au.paused;return`<button class="play" data-play="${+x.id}" aria-label="${on?'Pause':'Play'} ${esc(label||x.t)}">${on?PAUSE:PLAY}</button>`};
function paint(){const on=!au.paused&&!!cur;$$('[data-play]').forEach(b=>{const me=on&&+b.dataset.play===cur;b.innerHTML=me?PAUSE:PLAY;b.setAttribute('aria-label',b.getAttribute('aria-label').replace(/^\w+/,me?'Pause':'Play'))});$('#pp').innerHTML=on?PAUSE:PLAY;$('#pp').setAttribute('aria-label',on?'Pause':'Play');$('.deck')?.classList.toggle('on',on&&+$('.deck').dataset.id===cur)}
function rate(){const n=+$('#speed').value;au.preservesPitch=au.mozPreservesPitch=au.webkitPreservesPitch=false;au.playbackRate=2**(n/12);$('#sl').textContent=n?`Speed: pitch ${n>0?'up':'down'} ${Math.abs(n)}`:'Speed: normal'}
async function play(id){
  if(cur===id&&au.src){if(au.paused)au.play().catch(()=>{});else au.pause();return}
  if(!unlocked){au.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';au.play().catch(()=>{});unlocked=true}else au.pause();
  cur=id;const x=reg.get(id);$('#player').hidden=false;$('#pi').src=cover(x.cv,120);$('#pt').textContent=x.t;$('#pa').textContent='Loading…';$('#prog').style.width=0;paint();
  try{const d=await dz('track/'+id);if(cur!==id)return;if(!d.preview)throw 0;au.src=d.preview;rate();await au.play();$('#pa').textContent=x.a}
  catch(e){if(cur===id&&e?.name!=='AbortError'){$('#pa').textContent="This preview won't play. Try the YouTube link.";cur=null;paint()}}}
au.ontimeupdate=()=>$('#prog').style.width=(au.currentTime/(au.duration||30)*100)+'%';
au.onplay=au.onpause=au.onended=paint;
$('#speed').oninput=rate;$('#pp').onclick=()=>cur?play(cur):0;
$('#px').onclick=()=>{au.pause();cur=null;$('#player').hidden=true;paint()};

/* ---------- colour from the cover ---------- */
let tk=0;
function tint(cv){const n=++tk,set=(h,s,l)=>{document.documentElement.style.setProperty('--tint',`hsl(${h} ${s}% ${l}%)`)};
  if(!cv){set(229,75,46);return}
  const im=new Image;im.crossOrigin='anonymous';im.onload=()=>{if(n!==tk)return;try{
    const c=document.createElement('canvas');c.width=c.height=24;const g=c.getContext('2d');g.drawImage(im,0,0,24,24);const d=g.getImageData(0,0,24,24).data,b={};
    for(let i=0;i<d.length;i+=4){const[r,gg,bb]=[d[i]/255,d[i+1]/255,d[i+2]/255],M=Math.max(r,gg,bb),m=Math.min(r,gg,bb),D=M-m,l=(M+m)/2;if(D<.09||l<.07||l>.95)continue;let h=M===r?((gg-bb)/D+6)%6:M===gg?(bb-r)/D+2:(r-gg)/D+4;h*=60;const s=D/(1-Math.abs(2*l-1)),k=Math.floor(h/30),o=b[k]=b[k]||{w:0,x:0,y:0,s:0};o.w+=s;o.x+=Math.cos(h*Math.PI/180)*s;o.y+=Math.sin(h*Math.PI/180)*s;o.s+=s*s}
    const t=Object.values(b).sort((x,y)=>y.w-x.w)[0];if(!t||t.w<8){set(230,8,17);return}
    const h=Math.round((Math.atan2(t.y,t.x)*180/Math.PI+360)%360);set(h,Math.round(Math.min(72,Math.max(38,t.s/t.w*100))),h>40&&h<200?22:h<20||h>335?29:31)}catch{}};
  im.src=cover(cv,120)}

/* ---------- views ---------- */
const form=ph=>`<form class="find" role="search"><div><input id="q" type="search" aria-label="Song and artist" placeholder="${ph}" autocomplete="off" maxlength="120"><button class="fill">Dig</button></div><div id="sug" hidden></div></form><div id="msg" role="status"></div>`;
const lib=id=>LIB.find(x=>x.id===+id),libMatch=x=>LIB.find(l=>l.id===x.id||same(l.t,x.t)&&(flat(x.a).includes(flat(l.a).slice(0,8))||flat(l.a).includes(flat(x.a))));
let view=0,now=null,shown=[],chip='';

function home(){tint(LIB[0].s.cv);const f=LIB[Math.floor(Date.now()/864e5)%LIB.length],s=f.s.id?f.s:f;tint(s.cv);
  $('#stage').innerHTML=`<div class="stage"><div><h1>Hear where the beat came from</h1><p>Type a song. Hear the record it sampled, see how it was flipped, then dig up something to sample yourself.</p>${form('Song and artist')}</div>
  <div class="deck" data-id="${s.id||''}"><div class="plat"><div class="vinyl"><img src="${cover(s.cv,250)}" alt=""></div><div class="gleam"></div></div><div class="arm"><i></i></div>${playBtn(s,`${s.t} by ${s.a}`)}</div></div>`;
  const w=l=>`<div class="wall">${l.map(x=>`<button data-go="${x.id}"><img loading="lazy" src="${cover(x.cv,250)}" alt="">${esc(x.t)}<span>${esc(x.a)}</span></button>`).join('')}</div>`;
  $('#main').innerHTML=`${store.past.length?`<section class="band in" style="padding-bottom:0"><h2>Your last digs</h2>${w(store.past.slice(0,7))}</section>`:''}<section class="band in"><h2>Start with one of these</h2>${w(LIB.filter(x=>x.id))}</section>`;bindForm()}

function render(r){now=r;const s=r.s,verb=r.kind==='replay'||r.rec==='replay'?'replays':'samples';tint(s?.cv||r.cv);document.title=`${r.t} | Sample digger`;
  const side=(x,tag)=>`<article><p class="tag">${tag}</p><div class="art"><img src="${cover(x.cv)}" alt="">${playBtn(x,`${x.t} by ${x.a}`)}</div><h3>${esc(x.t)}</h3><p>${esc([x.a,x.y].filter(Boolean).join(', '))}</p></article>`;
  const sure=r.live&&s&&r.from.length<2?`Listed by ${r.from[0]} only, so listen to both before you trust it.`:'';
  $('#stage').innerHTML=`<div class="res resgrid"><div>
    <h1>${s?`${esc(r.t)} ${verb} ${esc(s.t)}`:`No sample found for ${esc(r.t)}`}</h1>
    <p class="lead">${s?(r.live?esc(sure||'Listed by both Wikipedia and MusicBrainz.'):`${esc(r.el)}${r.p?`. Produced by ${esc(r.p)}.`:'.'}`):`${r.miss?`${r.miss==='Wikipedia'?'MusicBrainz':'Wikipedia'} doesn't list one, and ${r.miss} didn't answer, so try again in a minute.`:'Neither Wikipedia nor MusicBrainz lists one.'} It may be all original, but new and lesser-known songs are often missing.`}</p>
    <div class="row links" style="margin-top:14px">${s?`${links(s.t,s.a)}`:''}<a href="https://www.whosampled.com/search/?q=${encodeURIComponent(r.t+' '+r.a)}" target="_blank" rel="noopener">Check WhoSampled</a></div>
    ${form('Try another song')}</div>
    <div class="versus" ${s?'':'style="grid-template-columns:minmax(0,420px)"'}>${s?side(s,'The original'):''}${side(r,s?'The new song':'Your song')}</div></div>`;
  const flip=r.live?r.lines.map(l=>`<li><p>${esc(l.s)}</p><p class="small dim"><a href="https://en.wikipedia.org/wiki/${encodeURIComponent(l.page.replace(/ /g,'_'))}" target="_blank" rel="noopener">Wikipedia: ${esc(l.page)}</a></p></li>`):r.flip.map(f=>`<li><h3>${esc(f.h)}</h3><p>${esc(f.d)}</p></li>`);
  const rec=r.rec||(r.kind==='replay'?'replay':r.vocal?'chopvocal':'loop');
  $('#main').innerHTML=`<section class="band"><div class="in two"><div><h2>${r.live&&!s?'About the beat':'What the producer did'}</h2><ol class="list" id="flip">${flip.join('')||`<li><p>${s?'Nobody has written up the details, so use your ears: play both covers above and compare the speed, the pitch and which part was kept.':'Nothing written up yet. Play the song above and listen for a part that repeats exactly.'}</p></li>`}</ol>
    ${s?.id&&r.id?`<h2 style="margin-top:36px">Side by side</h2><div class="meas" id="meas"><p class="dim">Measuring both previews…</p></div>`:''}
    ${r.wiki?`<p class="small dim" style="margin-top:20px"><a href="https://en.wikipedia.org/wiki/${encodeURIComponent(r.wiki.replace(/ /g,'_'))}" target="_blank" rel="noopener">Sample credit confirmed on Wikipedia</a></p>`:''}
    ${r.others?.length?`<h3 style="margin-top:24px">Also in this song</h3><ul>${r.others.map(o=>`<li class="row" style="margin-top:10px">${playBtn(o)}<span><b>${esc(o.t)}</b><br>${esc(o.a)}</span></li>`).join('')}</ul>`:''}</div>
    <div><h2>Try the same trick</h2><ol class="do" id="recipe">${RECIPE[rec].map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div></div></section>
  <section class="band why" id="why" ${r.why?'':'hidden'}><div class="in"><h2>Why it sounds good</h2><ul>${(r.why||[]).map(f=>`<li><h3>${esc(f.h)}</h3><p>${esc(f.d)}</p></li>`).join('')}</ul></div></section>
  <section class="band"><div class="in"><h2>Sample one of these next</h2><div class="row chips" role="group" aria-label="Filter">${CHIPS.map(c=>`<button data-chip="${c[1]}" aria-pressed="${c[1]===''}">${c[0]}</button>`).join('')}</div><div class="picks" id="picks"></div><button class="fill" id="more">Find 6 more</button> <span id="moreMsg" role="status"></span></div></section>`;
  bindForm();shown=[];chip='';dig(true);if(s?.id&&r.id)compare(r,view)}

async function compare(r,v){const box=$('#meas');try{
  const[a,b]=await Promise.all([measure(r.s.id),measure(r.id)]);if(v!==view)return;
  const known=a.bpm&&b.bpm&&Math.abs(Math.log2(ratio(a.bpm,b.bpm)))<.45,k=known?ratio(a.bpm,b.bpm):1,st=12*Math.log2(k),pct=Math.round(Math.abs(k-1)*100),nb=Math.round(a.bpm*k),mx=Math.max(a.bpm,nb);
  const bar=(n,x)=>`<div class="bar"><span>${esc(n)}</span><div><i style="--w:${x/mx*100}%"></i></div><b>${x} BPM</b></div>`;
  box.innerHTML=`${known?`<div>${bar(r.s.t,a.bpm)}${bar(r.t,nb)}</div>`:''}<p>${!known?"The tempo of these two is too hard to read from the previews, so compare them by ear. Drag the speed slider while the original plays until the two feel the same.":pct<3?'Both run at about the same speed, so the record may not have been sped up or slowed down.':`The new song runs about ${pct}% ${k>1?'faster':'slower'}. Playing the record at that speed would push its pitch ${k>1?'up':'down'} about ${Math.abs(st).toFixed(1)} semitones.`}${a.key&&b.key?` The original sounds like ${a.key}, the new one like ${b.key}.`:''}</p>${pct>=3&&Math.abs(st)<=7.4?`<div><button data-try="${Math.round(st)}" ${Math.round(st)?'':'hidden'}>Play the original at that speed</button></div>`:''}`;
  if(r.live){const w=[],gap=(r.y||0)-(r.s.y||9999);
    if(gap>=12)w.push(['A sound from another time',`About ${gap} years sit between the two. Old recordings have a room, a band and a texture that new sounds don't.`]);
    if(pct>=3)w.push(k>1?['More energy','Faster playback makes voices brighter and more urgent.']:['More weight','Slower playback makes everything sound bigger and heavier.']);else if(known)w.push(['The groove was already right','Keeping the original speed keeps the feel the players had.']);
    if(/minor/.test(b.key))w.push(['A darker mood','Minor keys pull a song towards sad or tense, which gives a vocal something to push against.']);else if(b.key)w.push(['A bright base','Major keys feel open, and firm drums stop that from getting too sweet.']);
    if(r.vocal)w.push(['A voice as an instrument','A borrowed vocal gives the beat a human hook before the new singer even starts.']);
    $('#why ul').innerHTML=w.slice(0,4).map(x=>`<li><h3>${x[0]}</h3><p>${x[1]}</p></li>`).join('');$('#why h2').textContent='Why it probably works';$('#why').hidden=false;
    if(r.kind!=='replay'&&!r.vocal&&pct>=6)$('#recipe').innerHTML=RECIPE[k>1?'speed':'slow'].map(x=>`<li>${esc(x)}</li>`).join('')}
 }catch{if(v===view&&box)box.innerHTML='<p class="dim">Couldn\'t measure these two. Play both and compare by ear.</p>'}}

const card=(p,i,w)=>`<article class="pick"><div class="art"><img loading="lazy" src="${cover(p.cv)}" alt="">${playBtn(p,`${p.t} by ${p.a}`)}</div><div><h3>${esc(p.t)}</h3><p>${esc([p.a,p.y].filter(Boolean).join(', '))}</p><dl>${[['Grab',p.grab],['Flip it',p.flip],['Already used in',p.known]].filter(x=>x[1]).map(x=>`<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl><div class="row">${links(p.t,p.a)}</div><button class="keep" data-keep="${i}" data-w="${w}" aria-pressed="${kept(p)}">${w==='crate'?'Remove':kept(p)?'In your crate':'Save to crate'}</button></div></article>`;
async function live(n){ // records by artists Deezer connects with the sampled one
  const b=now.s?.id?now.s:now;let aid=b.aid;if(!aid)aid=b.aid=(await dz('track/'+b.id)).artist.id;
  const rel=((await dz(`artist/${aid}/related?limit=30`)).data||[]).map(a=>({a,o:Math.random()})).sort((x,y)=>x.o-y.o).slice(0,n+3).map(x=>x.a);
  const got=await Promise.all(rel.map(a=>dz(`artist/${a.id}/top?limit=20`).then(d=>{const l=(d.data||[]).filter(x=>x.preview).map(track).filter(x=>!shown.some(z=>pk(z)===pk(x)));return l[Math.floor(Math.random()*l.length)]}).catch(()=>null)));
  return got.filter(Boolean).slice(0,n).map((x,i)=>({...x,grab:TIPS[(shown.length+i)%TIPS.length],flip:'',why:''}))}
let dn=0;
async function dig(first){
  const v=view,d=++dn,used=new Set([...shown.map(pk),now.s?pk(now.s):'',pk(now)]),tags=now.tags||[];
  if(first)$('#picks').innerHTML='';
  const pool=CRATE.filter(p=>!used.has(pk(p))&&(!chip||chip!=='live'&&p.tags.includes(chip))).map(p=>({p,o:p.tags.filter(t=>tags.includes(t)).length+Math.random()*.9})).sort((x,y)=>y.o-x.o).map(x=>x.p);
  let out=chip==='live'?[]:pool.slice(0,chip?6:first?6:3);
  $('#more').disabled=true;$('#moreMsg').textContent=out.length>=6?'':'Digging…';
  if(out.length<6&&(chip==='live'||!chip))out=[...out,...await live(6-out.length).catch(()=>[])];
  if(v!==view||d!==dn)return;
  const at=shown.length;shown.push(...out);$('#picks').insertAdjacentHTML('beforeend',out.map((p,i)=>card(p,at+i,'pick')).join(''));
  $('#more').disabled=false;$('#moreMsg').textContent=out.length?'':chip==='live'?"Couldn't reach Deezer. Try again.":"That's all of these. Try Live dig for more."}

function crate(){tint('');document.title='My crate | Sample digger';
  $('#stage').innerHTML=`<div class="res" style="padding-block:clamp(24px,4vw,56px)"><h1>My crate</h1><p class="lead">${store.crate.length?'Everything you saved on this device.':'Empty for now. Save a record while you dig and it lands here.'}</p></div>`;
  $('#main').innerHTML=`<section class="in ${store.crate.length?'band':''}"><div class="picks" style="margin-top:0">${store.crate.map((p,i)=>card(p,i,'crate')).join('')}</div></section>
  <section class="band in" style="padding-top:0"><h2>Move it to another device</h2><p style="margin:14px 0">Copy your code here, then paste it on your phone or computer. It adds to what's already there.</p><textarea id="code" aria-label="Crate code" placeholder="Paste a code here"></textarea><div class="row" style="margin-top:12px"><button id="copy">Copy my code</button><button class="fill" id="load">Add from code</button><span id="codeMsg" role="status"></span></div></section>`;
  $('#copy').onclick=async()=>{const c=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(store.crate))));$('#code').value=c;try{await navigator.clipboard.writeText(c);$('#codeMsg').textContent='Copied.'}catch{$('#code').select();$('#codeMsg').textContent='Select the code and copy it.'}};
  $('#load').onclick=()=>{try{const l=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($('#code').value.trim()),c=>c.charCodeAt(0))));if(!Array.isArray(l))throw 0;const add=l.filter(p=>p&&typeof p.t==='string'&&typeof p.a==='string'&&!kept(p)).map(p=>({...p,id:+p.id||undefined}));store.crate=[...add,...store.crate];save();nav();crate();$('#codeMsg').textContent=`Added ${add.length}.`}catch{$('#codeMsg').textContent="That code doesn't look right. Copy the whole thing and try again."}}}

async function song(id){const v=view,L=lib(id);
  if(L){remember(L);render(L);return}
  const c=store.cache[id];if(c){remember(c);render(c);return}
  tint('');$('#stage').innerHTML=`<div class="stage"><div><h1 id="lt">Digging…</h1><p id="ls">Finding the song</p>${form('Try another song')}</div><div class="deck on"><div class="plat"><div class="vinyl"><img id="li" src="${cover('')}" alt=""></div><div class="gleam"></div></div><div class="arm"><i></i></div></div></div>`;$('#main').innerHTML='';bindForm();
  try{const x=track(await dz('track/'+id));if(v!==view)return;
    const m=libMatch(x);if(m){remember(m);render(m);return}
    $('#lt').textContent=x.t;$('#li').src=cover(x.cv,250);tint(x.cv);
    const r=await lookup(x,s=>{if(v===view)$('#ls').textContent=s+'…'});if(v!==view)return;
    if(!r.partial){store.cache[id]=r;const k=Object.keys(store.cache);if(k.length>40)delete store.cache[k.find(z=>+z!==+id)];save()}
    remember(r);render(r)}
  catch{if(v===view){$('.deck').classList.remove('on');$('#lt').textContent="Couldn't look that up";$('#ls').innerHTML='The music databases didn\'t answer. Check your connection, then <a href="">try again</a>.';$('#ls a').onclick=e=>{e.preventDefault();route()}}}}
function remember(r){store.past=[{id:r.id,t:r.t,a:r.a,cv:r.cv},...store.past.filter(p=>p.id!==r.id)].slice(0,24);save()}

/* ---------- search box ---------- */
function bindForm(){const f=$('form.find'),q=$('#q'),box=$('#sug');let n=0,t,items=[],sel=-1;
  const go=x=>{box.hidden=true;const m=libMatch(x);location.hash='s-'+(m?.id||x.id)};
  const show=()=>{box.hidden=!items.length;box.innerHTML=items.map((x,i)=>`<button type="button" data-i="${i}" tabindex="-1" aria-selected="${i===sel}"><img src="${cover(x.cv,56)}" alt=""><div>${esc(x.t)}<span>${esc(x.a)}</span></div></button>`).join('')};
  const get=async s=>{const l=LIB.filter(x=>x.id&&flat(x.t+x.a).includes(flat(s))),d=await find(s.replace(/\s+by\s+/i,' '),10),o=[];for(const x of[...l,...d])if(!o.some(z=>same(z.t,x.t)&&flat(z.a)===flat(x.a)))o.push(x);return o.slice(0,6)};
  q.oninput=()=>{clearTimeout(t);const k=++n,s=q.value.trim();$('#msg').textContent='';if(s.length<2){items=[];show();return}t=setTimeout(async()=>{try{const r=await get(s);if(k===n){items=r;sel=-1;show()}}catch{}},280)};
  q.onkeydown=e=>{if(e.key==='Escape'){box.hidden=true}else if(/Arrow(Up|Down)/.test(e.key)&&items.length){e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;show()}};
  q.onblur=()=>setTimeout(()=>box.hidden=true,200);q.onfocus=()=>{if(items.length)show()};
  box.onpointerdown=e=>e.preventDefault();box.onclick=e=>{const b=e.target.closest('[data-i]');if(b)go(items[b.dataset.i])};
  f.onsubmit=async e=>{e.preventDefault();const s=q.value.trim();if(!s)return;if(sel>=0){go(items[sel]);return}clearTimeout(t);const k=++n;$('#msg').textContent='Searching…';
    try{const r=await get(s);if(k!==n)return;if(r[0])go(r[0]);else $('#msg').textContent='No song by that name. Check the spelling or add the artist.'}catch{$('#msg').textContent="Couldn't reach Deezer. Check your connection and try again."}}}

/* ---------- wiring ---------- */
document.addEventListener('click',e=>{const g=s=>e.target.closest(s);let b;
  if(b=g('[data-play]'))play(+b.dataset.play);
  else if(b=g('[data-go]'))location.hash='s-'+b.dataset.go;
  else if(b=g('[data-try]')){$('#speed').value=b.dataset.try;if(cur===+now.s.id&&!au.paused)rate();else play(+now.s.id)}
  else if(b=g('[data-chip]')){chip=b.dataset.chip;$$('[data-chip]').forEach(x=>x.setAttribute('aria-pressed',x===b));shown=[];dig(true)}
  else if(g('#more'))dig();
  else if(b=g('[data-keep]')){const w=b.dataset.w,p=(w==='crate'?store.crate:shown)[b.dataset.keep];toggleKeep(p);if(w==='crate')crate();else{b.setAttribute('aria-pressed',kept(p));b.textContent=kept(p)?'In your crate':'Save to crate'}}});
function route(){view++;const h=location.hash.slice(1),m=h.match(/^s-(\d+)$/);document.title='Sample digger';
  $('#navCrate').toggleAttribute('data-on',h==='crate');if(m)song(+m[1]);else if(h==='crate')crate();else home();scrollTo(0,0);paint()}
addEventListener('hashchange',route);nav();route();
