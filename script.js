// ═══ STATE ═══
const CONTENT_API_ENDPOINT='/api/content';
let adminPasswordCache='';
let adminBusyMessage='';
let contentStatus={
  mode:'loading',
  writable:false,
  sharedConfigured:false,
  warning:'',
};
const S={
  hero:{tn:'YUKTI',tag:'युक्‍तिः प्रगतेः मार्गः',h1:'TEAM',h2:'YUKTI',desc:'We build bold, functional, and beautiful solutions. This is our official hackathon showcase — crafted with passion, late nights, and endless coffee.'},
  proj:{title:'What We Built',desc:'A cutting-edge solution designed to solve real problems with elegant technology. Built in 48 hours, powered by passion.'},
  feat:[
    {icon:'ic-zap',title:'Lightning Fast',text:'Optimized for performance from the ground up. Every millisecond matters.',link:'#'},
    {icon:'ic-shield',title:'Secure by Design',text:'Security-first architecture ensures your data stays safe and private.',link:'#'},
    {icon:'ic-layers',title:'Beautiful UX',text:'Crafted with obsessive attention to detail — every pixel intentional.',link:'#'},
    {icon:'ic-globe',title:'Fully Scalable',text:'Cloud-native and ready to scale from zero to millions of users.',link:'#'},
  ],
  ach:[
    {icon:'ic-trophy',title:'Best Overall Project',event:'HackFest 2025',desc:'Awarded first place among 120+ teams for innovation and execution.',ribbon:'1st Place'},
    {icon:'ic-star',title:'Best UI/UX Design',event:'HackFest 2025',desc:'Recognized for outstanding user experience and visual design.',ribbon:'Winner'},
    {icon:'ic-award',title:'Most Innovative Idea',event:'HackFest 2025',desc:'Selected as the most creative and impactful solution of the hackathon.',ribbon:'Special Award'},
  ],
  team:[
    {name:'Krishna Prasad Khamrai',role:'Team Lead & Backend Dev',bio:'Designs scalable backend systems while leading the team with clear vision and execution strategy. Ensures seamless integration, performance optimization, and efficient project delivery.',skills:['Node.js','C','C++','Python'],img:null,gh:'#',li:'#'},
    {name:'Dibbyan Ghosh',role:'Frontend Dev & Hardware',bio:'Builds intuitive, responsive user interfaces and bridges the gap between software and hardware components. Focuses on user experience while ensuring smooth device-level interactions.',skills:['HTML','CSS','JS'],img:null,gh:'#',li:'#'},
    {name:'Arunabha Mishra',role:'Database & Security',bio:'Manages structured data systems with a strong focus on security, integrity, and performance. Implements robust protection mechanisms to safeguard sensitive information.',skills:['Python','MongoDB','AWS'],img:null,gh:'#',li:'#'},
    {name:'Sanchita Maity',role:'R&D & External',bio:'Handles research insights while managing external communication and collaborations. Crafts impactful presentations and delivers clear, confident speeches to represent the team.',skills:['Research','Prototyping'],img:null,gh:'#',li:'#'},
    {name:'Nayan Mondal',role:'R&D & Hardware',bio:'Explores innovative solutions by combining research with practical hardware implementation. Drives experimentation to develop efficient and cutting-edge system designs.',skills:['Research','Prototyping'],img:null,gh:'#',li:'#'},
  ],
  links:{gh:'#',demo:'#',dp:'#'},
  tech:['C','C++','Node.js','Python','MongoDB','HTML','CSS','JS','AWS','REST API'],
};

// Tech icons map
const techIcons={
  'C':'ic-code','C++':'ic-code','Node.js':'ic-cpu','Python':'ic-code','MongoDB':'ic-layers',
  'HTML':'ic-code','CSS':'ic-layers','JS':'ic-code','AWS':'ic-globe','Docker':'ic-cpu','REST API':'ic-link',
};
const MAX_TEAM_IMAGE_DIMENSION=640;
const MAX_TEAM_IMAGE_DATA_URL_LENGTH=350000;

function buildSerializableState(){
  return {
    hero:S.hero,
    proj:S.proj,
    feat:S.feat,
    ach:S.ach,
    team:S.team,
    links:S.links,
    tech:S.tech,
  };
}

function applyState(snapshot){
  if(!snapshot||typeof snapshot!=='object')return;
  if(snapshot.hero)Object.assign(S.hero,snapshot.hero);
  if(snapshot.proj)Object.assign(S.proj,snapshot.proj);
  if(Array.isArray(snapshot.feat))S.feat=snapshot.feat;
  if(Array.isArray(snapshot.ach))S.ach=snapshot.ach;
  if(Array.isArray(snapshot.team))S.team=snapshot.team;
  if(snapshot.links)Object.assign(S.links,snapshot.links);
  if(Array.isArray(snapshot.tech))S.tech=snapshot.tech;
}

function applyContentStatus(payload){
  contentStatus={
    mode:payload?.mode||contentStatus.mode,
    writable:Boolean(payload?.writable),
    sharedConfigured:Boolean(payload?.sharedConfigured),
    warning:payload?.warning||'',
  };
  renderAdminStatus();
}

function getAdminStatusMessage(){
  if(contentStatus.writable&&contentStatus.sharedConfigured){
    return {
      tone:'ok',
      text:contentStatus.mode==='kv'
        ? 'Shared saving is live. Admin edits publish for everyone through shared storage.'
        : 'Shared saving is active for this deployment. Admin edits publish from the server data file.',
    };
  }
  if(contentStatus.warning){
    return {tone:'warn',text:contentStatus.warning};
  }
  return {
    tone:'info',
    text:'Checking shared content status...',
  };
}

function setAdminSaveAvailability(canSave){
  document.querySelectorAll('[data-admin-save]').forEach(btn=>{
    const disabled=!canSave||Boolean(adminBusyMessage);
    btn.disabled=disabled;
    btn.title=!canSave?'Shared saving is not configured for this deployment yet.':(adminBusyMessage||'');
  });
}

function renderAdminStatus(){
  const el=document.getElementById('adminStatus');
  if(!el)return;
  if(adminBusyMessage){
    el.className='admin-status info';
    el.textContent=adminBusyMessage;
    setAdminSaveAvailability(contentStatus.writable);
    return;
  }
  const status=getAdminStatusMessage();
  el.className=`admin-status ${status.tone}`;
  el.textContent=status.text;
  setAdminSaveAvailability(contentStatus.writable);
}

function setAdminBusy(message=''){
  adminBusyMessage=message;
  renderAdminStatus();
}

async function loadSharedState(){
  try{
    const res=await fetch(`${CONTENT_API_ENDPOINT}?ts=${Date.now()}`,{cache:'no-store'});
    if(!res.ok)throw new Error(`Shared content load failed (${res.status})`);
    const payload=await res.json();
    applyState(payload.content);
    applyContentStatus(payload);
    rPage();
  }catch(err){
    console.warn('Unable to load shared site content.', err);
    contentStatus={
      mode:'offline',
      writable:false,
      sharedConfigured:false,
      warning:'The shared content API is not reachable right now, so global admin saves are unavailable.',
    };
    renderAdminStatus();
  }
}

async function syncStateToServer(){
  try{
    const res=await fetch(CONTENT_API_ENDPOINT,{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'x-admin-password':adminPasswordCache,
      },
      body:JSON.stringify({content:buildSerializableState()}),
    });
    const payload=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(payload.error||`Shared save failed (${res.status})`);
    applyContentStatus(payload);
    await loadSharedState();
    return {ok:true,mode:payload.mode||'shared'};
  }catch(err){
    console.warn('Unable to save shared site content.', err);
    return {ok:false,error:err.message};
  }
}

function toastPersistResult(result,successMessage){
  toast(result.ok?successMessage:(result.error||'Shared save failed.'));
}

async function runAdminSave(applyChanges,successMessage){
  setAdminBusy('Saving shared content...');
  try{
    applyChanges();
    const result=await syncStateToServer();
    if(!result.ok){
      await loadSharedState();
    }
    toastPersistResult(result,successMessage);
  }finally{
    setAdminBusy('');
  }
}

async function verifyAdminPassword(password){
  const res=await fetch(CONTENT_API_ENDPOINT,{
    method:'POST',
    headers:{
      'Content-Type':'application/json',
      'x-admin-password':password,
    },
    body:JSON.stringify({action:'verify'}),
  });
  const payload=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(payload.error||`Admin verification failed (${res.status})`);
  applyContentStatus(payload);
  return true;
}

function normalizeUrl(value){
  const trimmed=(value||'').trim();
  if(!trimmed||trimmed==='#')return '#';
  if(/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed))return trimmed;
  return `https://${trimmed}`;
}

function readFileAsDataUrl(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('Unable to process image file.'));
    img.src=src;
  });
}

async function optimizeTeamImage(file){
  if(!file.type.startsWith('image/')){
    throw new Error('Please choose an image file.');
  }
  if(file.type==='image/svg+xml'){
    return readFileAsDataUrl(file);
  }

  const objectUrl=URL.createObjectURL(file);
  try{
    const img=await loadImageElement(objectUrl);
    let width=img.naturalWidth||img.width;
    let height=img.naturalHeight||img.height;
    const scale=Math.min(1,MAX_TEAM_IMAGE_DIMENSION/Math.max(width,height));
    width=Math.max(1,Math.round(width*scale));
    height=Math.max(1,Math.round(height*scale));

    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Unable to prepare image.');

    let quality=0.82;
    let outputWidth=width;
    let outputHeight=height;
    let dataUrl='';

    do{
      canvas.width=outputWidth;
      canvas.height=outputHeight;
      ctx.clearRect(0,0,outputWidth,outputHeight);
      ctx.drawImage(img,0,0,outputWidth,outputHeight);
      dataUrl=canvas.toDataURL('image/webp',quality);

      if(dataUrl.length<=MAX_TEAM_IMAGE_DATA_URL_LENGTH)break;

      if(quality>0.5){
        quality=Math.max(0.5,quality-0.08);
      }else{
        outputWidth=Math.max(160,Math.round(outputWidth*0.85));
        outputHeight=Math.max(160,Math.round(outputHeight*0.85));
      }
    }while(dataUrl.length>MAX_TEAM_IMAGE_DATA_URL_LENGTH&&(outputWidth>160||quality>0.5));

    if(dataUrl.length>MAX_TEAM_IMAGE_DATA_URL_LENGTH){
      throw new Error('Image is too large. Please choose a smaller photo.');
    }

    return dataUrl;
  }finally{
    URL.revokeObjectURL(objectUrl);
  }
}

// ═══ CURSOR (dot only) ═══


// ═══ PARTICLES ═══
const cv=document.getElementById('particles'),c=cv.getContext('2d');
let W,H,pts=[];
function rz(){W=cv.width=innerWidth;H=cv.height=innerHeight;}rz();window.addEventListener('resize',rz);
for(let i=0;i<70;i++)pts.push({x:Math.random()*1920,y:Math.random()*1080,vx:(Math.random()-.5)*0.25,vy:(Math.random()-.5)*0.25,r:Math.random()*1.2+0.4,o:Math.random()*0.3+0.08});
(function dp(){
  c.clearRect(0,0,W,H);
  pts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;c.beginPath();c.arc(p.x,p.y,p.r,0,Math.PI*2);c.fillStyle=`rgba(74,222,128,${p.o})`;c.fill();});
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const d=Math.hypot(pts[i].x-pts[j].x,pts[i].y-pts[j].y);if(d<110){c.beginPath();c.moveTo(pts[i].x,pts[i].y);c.lineTo(pts[j].x,pts[j].y);c.strokeStyle=`rgba(74,222,128,${0.04*(1-d/110)})`;c.lineWidth=0.5;c.stroke();}}
  requestAnimationFrame(dp);
})();

// ═══ INTRO ═══
const stats=['Initializing...','Loading assets...','Compiling team data...','Rendering showcase...','All systems go'];
let si=0;const istat=document.getElementById('istat');
const iv=setInterval(()=>{if(++si<stats.length)istat.textContent=stats[si];else clearInterval(iv);},480);
setTimeout(()=>{
  const intro=document.getElementById('intro');
  intro.classList.add('exit');
  setTimeout(()=>{intro.style.display='none';document.getElementById('main').classList.add('visible');startCounters();},880);
},2900);

// ═══ COUNTERS ═══
function startCounters(){
  document.querySelectorAll('[data-count]').forEach(el=>{
    const t=parseInt(el.dataset.count);let n=0;const s=Math.max(1,Math.floor(t/50));
    const iv=setInterval(()=>{n=Math.min(n+s,t);el.textContent=n;if(n>=t)clearInterval(iv);},30);
  });
}

// ═══ SCROLL REVEAL ═══
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)e.target.classList.add('in-view');}),{threshold:0.08});
function obs(){document.querySelectorAll('.reveal,.feature-card,.ach-card,.team-card,.tc,.lcard').forEach(el=>{io.observe(el);const idx=Array.from(el.parentElement?.children||[]).indexOf(el);el.style.transitionDelay=(idx*0.08)+'s';});}

// ═══ FEATURE GLOW ═══
document.addEventListener('mousemove',e=>{document.querySelectorAll('.feature-card').forEach(fc=>{const r=fc.getBoundingClientRect();fc.style.setProperty('--mx',((e.clientX-r.left)/r.width*100)+'%');fc.style.setProperty('--my',((e.clientY-r.top)/r.height*100)+'%');});});

// ═══ RENDER ═══
function svgIcon(id,size=18){return `<svg width="${size}" height="${size}"><use href="#${id}"/></svg>`;}

function rFeat(){
  document.getElementById('featuresGrid').innerHTML=S.feat.map((f,i)=>{
    const link=normalizeUrl(f.link);
    const cardInner=`
      <div class="ficon">${svgIcon(f.icon,20)}</div>
      <div class="ft">${f.title}</div>
      <div class="fx">${f.text}</div>
      <div class="fcta">${svgIcon('ic-rocket',12)} ${link!=='#'?'Open Demo':'Demo Link Pending'}</div>
    `;
    return link!=='#'
      ? `<a class="feature-card feature-link" style="transition-delay:${i*0.1}s" href="${link}" target="_blank" rel="noopener">${cardInner}</a>`
      : `<div class="feature-card" style="transition-delay:${i*0.1}s">${cardInner}</div>`;
  }).join('');obs();
}
function rAch(){
  document.getElementById('achGrid').innerHTML=S.ach.map((a,i)=>`
    <div class="ach-card" style="transition-delay:${i*0.1}s">
      ${a.ribbon?`<div class="ach-ribbon">${a.ribbon}</div>`:''}
      <div class="ach-badge">${svgIcon(a.icon,22)}</div>
      <div class="ach-title">${a.title}</div>
      <div class="ach-event">${a.event}</div>
      <div class="ach-desc">${a.desc}</div>
    </div>`).join('');obs();
}
function rTeam(){
  document.getElementById('teamGrid').innerHTML=S.team.map((m,i)=>`
    <div class="team-card" style="transition-delay:${i*0.1}s" onclick="openPopup(${i})">
      <div class="tim-wrap">${m.img?`<img class="tim" src="${m.img}" alt="${m.name}"/>`:`<div class="tip">${m.name[0]}</div>`}</div>
      <div class="tn">${m.name}</div><div class="tr2">${m.role}</div><div class="tb">${m.bio}</div>
      <div class="thint">${svgIcon('ic-zap',10)} <span>Unlock</span></div>
    </div>`).join('');obs();
}
function rTech(){
  document.getElementById('techList').innerHTML=S.tech.map((t,i)=>`
    <div class="tc" style="transition-delay:${i*0.05}s">
      ${svgIcon(techIcons[t]||'ic-code',13)} ${t}
    </div>`).join('');obs();
}
function rPage(){
  document.querySelector('.nav-logo-text').textContent=S.hero.tn;
  document.getElementById('heroTagText').textContent=S.hero.tag;
  document.getElementById('heroTitle1').textContent=S.hero.h1;
  document.getElementById('heroTitle2').textContent=S.hero.h2;
  document.getElementById('heroDesc').textContent=S.hero.desc;
  document.getElementById('projectTitle').textContent=S.proj.title;
  document.getElementById('projectDesc').textContent=S.proj.desc;
  document.getElementById('githubLink').href=S.links.gh;
  document.getElementById('demoLink').href=S.links.demo;
  document.getElementById('devpostLink').href=S.links.dp;
  rFeat();rAch();rTeam();rTech();
}
rPage();
renderAdminStatus();
loadSharedState();

// ═══ POPUP ═══
function openPopup(i){
  const m=S.team[i];
  document.getElementById('pimgw').innerHTML=m.img?`<img class="pimg" src="${m.img}"/>`:`<div class="pimgp">${m.name[0]}</div>`;
  document.getElementById('pname').textContent=m.name;
  document.getElementById('prole').textContent=m.role;
  document.getElementById('pbio').textContent=m.bio;
  document.getElementById('pskills').innerHTML=(m.skills||[]).map(s=>`<span class="psk">${s}</span>`).join('');
  // Fun "thinks he knows" quip using first skill or role
  const quip=m.skills&&m.skills.length?`Thinks he knows ${m.skills[0]}`:`Passionate ${m.role}`;
  const pq=document.getElementById('pquip');
  pq.innerHTML=`<svg width="10" height="10"><use href="#ic-zap"/></svg> ${quip}`;
  document.getElementById('psoc').innerHTML=`
    ${m.gh&&m.gh!='#'?`<a href="${m.gh}" class="psocl" target="_blank">${svgIcon('ic-github',14)} GitHub</a>`:''}
    ${m.li&&m.li!='#'?`<a href="${m.li}" class="psocl" target="_blank">${svgIcon('ic-linkedin',14)} LinkedIn</a>`:''}
  `;
  document.getElementById('mmodal').classList.add('open');
  document.body.style.overflow='hidden';
}
function closePopup(){document.getElementById('mmodal').classList.remove('open');document.body.style.overflow='';}
document.getElementById('mmodal').addEventListener('click',e=>{if(e.target===e.currentTarget)closePopup();});

// ═══ MOBILE NAV ═══
function toggleMNav(btn){
  const nl=document.querySelector('.nav-links');
  const op=nl.style.display==='flex';
  nl.style.cssText=op?'':`display:flex;flex-direction:column;position:fixed;top:62px;left:0;right:0;background:rgba(4,6,10,0.97);padding:2rem;gap:1.5rem;border-bottom:1px solid var(--border);z-index:99;`;
  const sp=btn.querySelectorAll('span');
  sp[0].style.transform=op?'':'rotate(45deg) translate(5px,5px)';
  sp[1].style.opacity=op?'':'0';
  sp[2].style.transform=op?'':'rotate(-45deg) translate(5px,-5px)';
}

// ═══ HIDDEN ADMIN ═══
let adminUnlocked=false;
let kseq=[];
document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='a'){e.preventDefault();openAdmin();return;}
  kseq.push(e.key.toLowerCase());kseq=kseq.slice(-5);
  if(kseq.join('')==='admin')openAdmin();
});
let fc2=0;
document.querySelector('footer').addEventListener('click',()=>{fc2++;if(fc2===3){fc2=0;openAdmin();}setTimeout(()=>fc2=0,1200);});

async function reqAdminAccess(){
  const entered=window.prompt('Enter admin password');
  if(entered===null)return false;
  const password=entered.trim();
  if(!password){
    alert('Password is required');
    return false;
  }
  try{
    await verifyAdminPassword(password);
    adminUnlocked=true;
    adminPasswordCache=password;
    return true;
  }catch(err){
    alert(err.message||'Incorrect password');
    return false;
  }
}
async function openAdmin(){
  if(!adminUnlocked&&!(await reqAdminAccess()))return;
  document.getElementById('aov').classList.add('open');loadAV();
}
function closeAdmin(){
  adminUnlocked=false;
  adminPasswordCache='';
  document.getElementById('aov').classList.remove('open');
}
document.getElementById('aov').addEventListener('click',e=>{if(e.target===e.currentTarget)closeAdmin();});

function swTab(n){
  const ns=['hero','feat','ach','team','links','tech'];
  document.querySelectorAll('.atab').forEach((t,i)=>t.classList.toggle('active',ns[i]===n));
  document.querySelectorAll('.asec').forEach(s=>s.classList.remove('active'));
  document.getElementById('tab-'+n).classList.add('active');
}
function loadAV(){
  document.getElementById('a-tn').value=S.hero.tn;document.getElementById('a-tag').value=S.hero.tag;
  document.getElementById('a-h1').value=S.hero.h1;document.getElementById('a-h2').value=S.hero.h2;
  document.getElementById('a-desc').value=S.hero.desc;document.getElementById('a-pt').value=S.proj.title;
  document.getElementById('a-pd').value=S.proj.desc;document.getElementById('a-gh').value=S.links.gh;
  document.getElementById('a-demo').value=S.links.demo;document.getElementById('a-dp').value=S.links.dp;
  document.getElementById('a-tech').value=S.tech.join(', ');
  rAF();rAA();rAT();
}
async function saveHero(){await runAdminSave(()=>{S.hero.tn=document.getElementById('a-tn').value||'YUKTI';S.hero.tag=document.getElementById('a-tag').value;S.hero.h1=document.getElementById('a-h1').value;S.hero.h2=document.getElementById('a-h2').value;S.hero.desc=document.getElementById('a-desc').value;rPage();},'Hero updated for everyone!');}
async function saveFeat(){await runAdminSave(()=>{S.proj.title=document.getElementById('a-pt').value;S.proj.desc=document.getElementById('a-pd').value;S.feat=S.feat.map(f=>({...f,link:normalizeUrl(f.link)}));rPage();rAF();},'Projects updated for everyone!');}
async function saveAch(){await runAdminSave(()=>{rAch();},'Journey updated for everyone!');}
async function saveTeam(){await runAdminSave(()=>{rTeam();},'Team updated for everyone!');}
async function saveLinks(){await runAdminSave(()=>{S.links.gh=normalizeUrl(document.getElementById('a-gh').value);S.links.demo=normalizeUrl(document.getElementById('a-demo').value);S.links.dp=normalizeUrl(document.getElementById('a-dp').value);rPage();},'Links updated for everyone!');}
async function saveTech(){await runAdminSave(()=>{S.tech=document.getElementById('a-tech').value.split(',').map(t=>t.trim()).filter(Boolean);rTech();},'Stack updated for everyone!');}

function rAF(){document.getElementById('featList').innerHTML=S.feat.map((f,i)=>`<div class="ali"><div style="flex:1;"><div class="alin">${f.title}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;margin-top:0.7rem;"><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${f.title}" placeholder="Title" onchange="S.feat[${i}].title=this.value"/><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${f.icon}" placeholder="icon id" onchange="S.feat[${i}].icon=this.value"/><textarea style="grid-column:1/-1;background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;resize:vertical;" rows="2" onchange="S.feat[${i}].text=this.value">${f.text}</textarea><input style="grid-column:1/-1;background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${f.link||''}" placeholder="Demo URL" onchange="S.feat[${i}].link=this.value"/></div></div><button class="abtn danger" onclick="delFeat(${i})" style="padding:0.35rem 0.7rem;align-self:flex-start;">✕</button></div>`).join('');}
function addFeat(){S.feat.push({icon:'ic-zap',title:'New Project',text:'Describe this project.',link:'#'});rAF();}
function delFeat(i){S.feat.splice(i,1);rAF();}

function rAA(){document.getElementById('achList').innerHTML=S.ach.map((a,i)=>`<div class="ali" style="flex-direction:column;align-items:flex-start;"><div style="display:flex;justify-content:space-between;width:100%;margin-bottom:0.7rem;"><div class="alin">${a.title}</div><button class="abtn danger" onclick="delAch(${i})" style="padding:0.35rem 0.7rem;">✕</button></div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.4rem;width:100%;margin-bottom:0.4rem;"><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${a.title}" placeholder="Title" onchange="S.ach[${i}].title=this.value"/><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${a.icon}" placeholder="icon id" onchange="S.ach[${i}].icon=this.value"/><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${a.ribbon||''}" placeholder="Ribbon" onchange="S.ach[${i}].ribbon=this.value"/></div><input style="width:100%;background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;margin-bottom:0.4rem;" value="${a.event}" placeholder="Event" onchange="S.ach[${i}].event=this.value"/><textarea style="width:100%;background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;resize:vertical;" rows="2" onchange="S.ach[${i}].desc=this.value">${a.desc}</textarea></div>`).join('');}
function addAch(){S.ach.push({icon:'ic-medal',title:'New Achievement',event:'Event Name',desc:'Description.',ribbon:'Award'});rAA();}
function delAch(i){S.ach.splice(i,1);rAA();}

function rAT(){document.getElementById('teamList').innerHTML=S.team.map((m,i)=>`<div class="ali" style="flex-direction:column;align-items:flex-start;"><div style="display:flex;justify-content:space-between;width:100%;margin-bottom:0.7rem;"><div class="alin">${m.name}</div><button class="abtn danger" onclick="delMember(${i})" style="padding:0.35rem 0.7rem;">✕</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;width:100%;margin-bottom:0.4rem;"><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${m.name}" placeholder="Name" onchange="S.team[${i}].name=this.value"/><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${m.role}" placeholder="Role" onchange="S.team[${i}].role=this.value"/></div><textarea style="width:100%;background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;resize:vertical;margin-bottom:0.4rem;" rows="2" onchange="S.team[${i}].bio=this.value">${m.bio}</textarea><input style="width:100%;background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;margin-bottom:0.4rem;" value="${(m.skills||[]).join(', ')}" placeholder="Skills" onchange="S.team[${i}].skills=this.value.split(',').map(s=>s.trim()).filter(Boolean)"/><div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;width:100%;margin-bottom:0.6rem;"><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${m.gh||''}" placeholder="GitHub URL" onchange="S.team[${i}].gh=this.value"/><input style="background:var(--card);border:1px solid var(--border);border-radius:4px;color:var(--text);padding:0.35rem 0.6rem;font-family:'Space Mono',monospace;font-size:0.72rem;" value="${m.li||''}" placeholder="LinkedIn URL" onchange="S.team[${i}].li=this.value"/></div><div style="display:flex;align-items:center;gap:1rem;">${m.img?`<img src="${m.img}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid var(--border);"/>`:`<div style="width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,#0f2218,#091820);border:1px solid rgba(74,222,128,0.2);display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-weight:800;font-size:1.1rem;color:var(--accent);">${m.name[0]}</div>`}<label style="cursor:pointer;"><span class="abtn sec" style="font-size:0.7rem;padding:0.35rem 0.8rem;">Upload Photo</span><input type="file" accept="image/*" style="display:none;" onchange="handleImg(event,${i})"/></label></div></div>`).join('');}
async function handleImg(e,idx){
  const f=e.target.files[0];
  if(!f)return;
  try{
    S.team[idx].img=await optimizeTeamImage(f);
    rAT();
    toast('Photo ready. Click Save to publish.');
  }catch(err){
    console.warn('Unable to prepare team photo.', err);
    toast(err.message||'Unable to upload photo.');
  }finally{
    e.target.value='';
  }
}
function addMember(){S.team.push({name:'New Member',role:'Developer',bio:'Passionate builder.',skills:[],img:null,gh:'#',li:'#'});rAT();}
function delMember(i){S.team.splice(i,1);rAT();}

function toast(msg){
  const t=document.createElement('div');t.innerHTML=`<svg width="13" height="13" style="flex-shrink:0"><use href="#ic-zap"/></svg> ${msg}`;
  Object.assign(t.style,{position:'fixed',bottom:'2rem',left:'50%',transform:'translateX(-50%) translateY(20px)',background:'var(--accent)',color:'#020407',padding:'0.65rem 1.4rem',borderRadius:'100px',fontFamily:'Space Mono,monospace',fontSize:'0.77rem',fontWeight:'700',zIndex:'9999',opacity:'0',transition:'all 0.3s',boxShadow:'0 4px 20px rgba(74,222,128,0.3)',display:'flex',alignItems:'center',gap:'0.5rem'});
  document.body.appendChild(t);
  setTimeout(()=>{t.style.opacity='1';t.style.transform='translateX(-50%) translateY(0)';},10);
  setTimeout(()=>{t.style.opacity='0';setTimeout(()=>t.remove(),300);},2200);
}

obs();
