(()=>{
const $=s=>document.querySelector(s),R=Math.random,clamp=(v,a,b)=>v<a?a:v>b?b:v,DT=1/60;
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const S=Object.assign({name:'Player',vol:.7,fps:60,fx:1,cam:0,joy:110},store.get('pd_set',{}));
const P=Object.assign({xp:0,m:0,w:0,l:0,d:0,g:0,a:0},store.get('pd_prof',{}));
const TC=['#ff4d5e','#4da3ff'],NAMES=['Rex','Nova','Kai','Mia','Zed','Lola','Ivo','Rin'],KR=60;
const ARENAS={
classic:{n:'Classic',w:840,h:400,gh:130,k:'grass',bg:'#5d9150',bg2:'#549048',line:'#eaf2e4',out:'#2f5226'},
indoor:{n:'Indoor',w:620,h:300,gh:110,k:'wood',bg:'#c39358',bg2:'#b88a50',line:'#fbefd9',out:'#3a2a1a'},
pro:{n:'Pro stadium',w:1100,h:520,gh:160,k:'grass',bg:'#3f7d44',bg2:'#397540',line:'#e6f1e6',out:'#12261a'},
neon:{n:'Neon',w:900,h:420,gh:140,k:'neon',bg:'#0a1030',bg2:'#10194a',line:'#2df2ff',out:'#050818'}};
const DIFF=[{n:'Beginner',rt:34,la:0,er:.4,ps:0,ds:.3,al:.5},{n:'Easy',rt:24,la:.25,er:.27,ps:.05,ds:.5,al:.65},{n:'Normal',rt:15,la:.55,er:.16,ps:.1,ds:.7,al:.78},{n:'Hard',rt:8,la:.8,er:.08,ps:.15,ds:.85,al:.88},{n:'Expert',rt:4,la:1,er:.035,ps:.2,ds:.95,al:.93},{n:'World Class',rt:1,la:1.15,er:.012,ps:.25,ds:1,al:.96}];
let G=null,cw=0,ch=0,dpr=1;const cv=$('#cv'),ctx=cv.getContext('2d');
/* audio */
let ac;function au(){try{if(!ac)ac=new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}}
function tone(f,d,ty,v,f2,dl){if(!ac||S.vol<=0)return;const t=ac.currentTime+(dl||0),o=ac.createOscillator(),g=ac.createGain();o.type=ty;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2||f),t+d);g.gain.setValueAtTime(Math.max(.001,v*S.vol),t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d+.02)}
const SND={kick:()=>tone(260,.12,'triangle',.4,70),hit:v=>tone(160+v*20,.08,'sine',Math.min(.35,.06*v),60),wall:v=>tone(420,.05,'square',Math.min(.1,.03*v),200),goal:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.3,'triangle',.25,f,i*.1)),whistle:()=>tone(1800,.4,'sine',.2,1650),tick:()=>tone(660,.08,'sine',.2),ui:()=>tone(520,.06,'sine',.15,720)};
/* world */
function mk(x,y,r,im,d,b,team,kind){return{x,y,px:x,py:y,vx:0,vy:0,r,im,d,b,team,kind,fl:0,kReady:true,in:{x:0,y:0,k:0}}}
function segs(A){const W=A.w,H=A.h,a=H/2-A.gh/2,b=H/2+A.gh/2,D=30;return[[0,0,W,0],[0,H,W,H],[0,0,0,a],[0,b,0,H],[W,0,W,a],[W,b,W,H],[0,a,-D,a],[-D,a,-D,b],[-D,b,0,b],[W,a,W+D,a],[W+D,a,W+D,b],[W+D,b,W,b]]}
function start(cfg){const A=ARENAS[cfg.arena],n=cfg.n,H=A.h,y1=H/2-A.gh/2,y2=H/2+A.gh/2;
G={cfg,a:A,pl:[],discs:[],score:[0,0],time:cfg.dur*60,fr:0,pt:[],trail:[],seg:segs(A),run:true,paused:false,hg:0,ha:0,cx:A.w/2,cy:H/2,flash:0,cnt:[n,cfg.practice?0:n],ko:0,last:null,prev:null,kicked:false,first:true,st:'cd',t:180,sf:0};
G.ball=mk(A.w/2,H/2,10,1,.99,.8,-1,'ball');G.discs.push(G.ball);
for(const x of[0,A.w])for(const y of[y1,y2])G.discs.push(mk(x,y,5,0,1,.9,-1,'post'));
for(let t=0;t<2;t++)for(let i=0;i<G.cnt[t];i++){const p=mk(0,0,15,.5,.96,.6,t,'p'),nn=G.cnt[t];p.idx=i;p.id=t*4+i;p.f=nn===1?.38:.38-.3*i/(nn-1);p.keeper=nn>1&&i===nn-1;p.name=t===0&&i===0?S.name:NAMES[p.id];p.df=DIFF[cfg.diff];p.g=0;p.a=0;p.ai=!(t===0&&i===0);G.pl.push(p);G.discs.push(p)}
reset(true);msg('');['#pause','#res'].forEach(s=>$(s).classList.remove('on'));$('#pb').style.display='';const rb=$('[data-go=rematch]');rb.style.display='';rb.textContent='Rematch';show('game');resize();last=0;acc=0}
function reset(first){const g=G,A=g.a,b=g.ball;b.x=b.px=A.w/2;b.y=b.py=A.h/2;b.vx=b.vy=0;g.trail=[];
for(const p of g.pl){const n=g.cnt[p.team],i=p.idx,x=p.team?A.w*(1-p.f):A.w*p.f,y=A.h/2+((i===0||(n>1&&i===n-1))?0:(i%2?1:-1)*A.h*.2);p.x=p.px=x;p.y=p.py=y;p.vx=p.vy=0;p.tx=undefined;p.kReady=true;p.fl=0}
g.kicked=false;g.last=g.prev=null;g.first=first;g.st='cd';g.t=first?180:70}
function touch(p){if(G.last!==p){G.prev=G.last;G.last=p}}
function burst(x,y,n,c,sp){if(!S.fx)n=Math.ceil(n/3);for(let i=0;i<n&&G.pt.length<260;i++){const a=R()*6.28,s=R()*sp+.5;G.pt.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:25+R()*25,c})}}
function dd(a,b){let dx=b.x-a.x,dy=b.y-a.y,D=dx*dx+dy*dy;const rr=a.r+b.r;if(D>=rr*rr||D===0)return;D=Math.sqrt(D);const nx=dx/D,ny=dy/D,s=a.im+b.im;if(!s)return;
const o=rr-D;a.x-=nx*o*a.im/s;a.y-=ny*o*a.im/s;b.x+=nx*o*b.im/s;b.y+=ny*o*b.im/s;
if(a.kind==='ball'&&b.kind==='p')touch(b);else if(b.kind==='ball'&&a.kind==='p')touch(a);
const vn=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(vn<0){const j=-(1+a.b*b.b)*vn/s;a.vx-=j*a.im*nx;a.vy-=j*a.im*ny;b.vx+=j*b.im*nx;b.vy+=j*b.im*ny;
if(-vn>1&&G.fr-G.sf>5){G.sf=G.fr;SND.hit(-vn);if(-vn>2.5)burst((a.x+b.x)/2,(a.y+b.y)/2,4,'#fff',2)}}}
function dw(d,s){const ex=s[2]-s[0],ey=s[3]-s[1];let t=((d.x-s[0])*ex+(d.y-s[1])*ey)/(ex*ex+ey*ey);t=clamp(t,0,1);
const dx=d.x-(s[0]+ex*t),dy=d.y-(s[1]+ey*t),D=Math.hypot(dx,dy);if(D>=d.r||D===0)return;const nx=dx/D,ny=dy/D,o=d.r-D;d.x+=nx*o;d.y+=ny*o;
const vn=d.vx*nx+d.vy*ny;if(vn<0){const e=1+(d.kind==='ball'?.65:.1);d.vx-=e*vn*nx;d.vy-=e*vn*ny;if(d.kind==='ball'&&-vn>1.5&&G.fr-G.sf>3){G.sf=G.fr;SND.wall(-vn)}}}
function step(){const g=G,A=g.a,b=g.ball;
for(const d of g.discs){d.px=d.x;d.py=d.y}
for(const p of g.pl){if(p.ai)ai(p);let ix=p.in.x,iy=p.in.y;const l=Math.hypot(ix,iy);if(l>1){ix/=l;iy/=l}
const a=p.in.k?.07:.1;p.vx+=ix*a;p.vy+=iy*a;
if(!p.in.k)p.kReady=true;else if(p.kReady&&g.st!=='cd'){const dx=b.x-p.x,dy=b.y-p.y,D=Math.hypot(dx,dy);if(D>0&&D<p.r+b.r+4){b.vx+=dx/D*5;b.vy+=dy/D*5;p.kReady=false;p.fl=8;g.kicked=true;touch(p);burst(b.x,b.y,6,'#fff',2.5);SND.kick()}}
if(p.fl>0)p.fl--}
for(const d of g.discs){d.x+=d.vx;d.y+=d.vy;d.vx*=d.d;d.vy*=d.d}
const sp=Math.hypot(b.vx,b.vy);if(sp>14){b.vx*=14/sp;b.vy*=14/sp}
for(let i=0;i<g.discs.length;i++)for(let j=i+1;j<g.discs.length;j++)dd(g.discs[i],g.discs[j]);
for(const d of g.discs)if(d.kind!=='post')for(const s of g.seg)dw(d,s);
if(g.st==='cd'){b.x=A.w/2;b.y=A.h/2;b.vx=b.vy=0}
if(!g.kicked&&!g.cfg.practice){const h=A.w/2;for(const p of g.pl){if(p.team===0){if(p.x>h-p.r)p.x=h-p.r}else if(p.x<h+p.r)p.x=h+p.r;
if(p.team!==g.ko){const dx=p.x-h,dy=p.y-A.h/2,D=Math.hypot(dx,dy),m=KR+p.r;if(D<m){const nx=D?dx/D:(p.team?1:-1),ny=D?dy/D:0;p.x=h+nx*m;p.y=A.h/2+ny*m}}}}
if(g.st!=='cd'&&!g.kicked&&Math.hypot(b.vx,b.vy)>.3)g.kicked=true;
if(g.st==='play'&&b.y>A.h/2-A.gh/2&&b.y<A.h/2+A.gh/2){if(b.x<-b.r)goal(1);else if(b.x>A.w+b.r)goal(0)}}
function goal(t){const g=G,s=g.last,og=s&&s.team!==t;g.score[t]++;g.st='goal';g.t=110;g.ko=g.cfg.practice?0:1-t;g.flash=24;
if(s&&!og){s.g++;if(g.prev&&g.prev.team===t&&g.prev!==s)g.prev.a++;if(s===g.pl[0])g.hg++;if(g.prev===g.pl[0]&&g.prev.team===t&&s!==g.prev)g.ha++;if(g.cfg.practice&&s===g.pl[0]){P.g++;store.set('pd_prof',P)}}
msg('GOAL!\n'+(s?s.name+(og?' (own goal)':''):''));SND.goal();burst(g.ball.x,g.ball.y,70,TC[t],6)}
function finish(){const g=G;g.st='end';const[a,b]=g.score,r=a>b?'w':a<b?'l':'d',xp={w:100,d:40,l:25}[r]+g.hg*10+g.ha*5;
P.m++;P[r]++;P.g+=g.hg;P.a+=g.ha;P.xp+=xp;store.set('pd_prof',P);msg('');SND.whistle();if(r==='w')SND.goal();
$('#rt').textContent=r==='w'?'You win!':r==='l'?'Defeat':'Draw';$('#rs').textContent=a+' - '+b+'   +'+xp+' XP';$('#res').classList.add('on')}
/* input */
const keys={};let jid=null,jv={x:0,y:0},tk=0;
addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys[e.code]=1;if(!e.repeat&&(e.code==='Escape'||e.code==='KeyP'))pauseT();au()});
addEventListener('keyup',e=>{keys[e.code]=0});
document.addEventListener('pointerdown',au);
const joy=$('#joy'),knob=$('#knob'),kb=$('#kb');
function jmove(e){const r=joy.getBoundingClientRect(),R2=r.width/2;let dx=(e.clientX-r.left-R2)/R2,dy=(e.clientY-r.top-R2)/R2;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
jv.x=Math.abs(dx)<.12?0:dx;jv.y=Math.abs(dy)<.12?0:dy;knob.style.transform='translate('+dx*R2*.55+'px,'+dy*R2*.55+'px)'}
joy.addEventListener('pointerdown',e=>{jid=e.pointerId;joy.setPointerCapture(e.pointerId);jmove(e);e.preventDefault()});
joy.addEventListener('pointermove',e=>{if(e.pointerId===jid)jmove(e)});
const jend=e=>{if(e.pointerId===jid){jid=null;jv.x=jv.y=0;knob.style.transform=''}};joy.addEventListener('pointerup',jend);joy.addEventListener('pointercancel',jend);
kb.addEventListener('pointerdown',e=>{tk=1;kb.classList.add('on');e.preventDefault()});
const kend=()=>{tk=0;kb.classList.remove('on')};['pointerup','pointercancel','pointerleave'].forEach(t=>kb.addEventListener(t,kend));
for(const el of document.querySelectorAll('#ctl,#cv'))el.addEventListener('contextmenu',e=>e.preventDefault());
function getInput(){let x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),y=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);if(jid!==null){x=jv.x;y=jv.y}return{x,y,k:(keys.Space||keys.KeyX||tk)?1:0}}
function readInput(){Object.assign(G.pl[0].in,getInput())}
/* AI */
function ai(p){const g=G,d=p.df;if(p.tx===undefined||g.fr%d.rt===p.id%d.rt)decide(p,d);
const dx=p.tx-p.x,dy=p.ty-p.y,D=Math.hypot(dx,dy)||1,sp=Math.min(2.4,D*.1);p.in.x=(dx/D*sp-p.vx)*4;p.in.y=(dy/D*sp-p.vy)*4;
let k=0;if(p.chase&&g.st!=='goal'){const b=g.ball,bd=Math.hypot(b.x-p.x,b.y-p.y);if(bd<p.r+b.r+4&&p.kReady&&((b.x-p.x)*p.ux+(b.y-p.y)*p.uy)/bd>d.al)k=1}p.in.k=k}
function decide(p,d){const g=G,A=g.a,b=g.ball,W=A.w,H=A.h,gy=H/2,gh=A.gh,t=p.team,dir=t?-1:1,own=t?W:0,opp=t?0:W;
const tm=g.pl.filter(q=>q.team===t),ops=g.pl.filter(q=>q.team!==t);
const dist=Math.hypot(b.x-p.x,b.y-p.y),lt=dist/2.4*d.la,bx=clamp(b.x+b.vx*lt,12,W-12),by=clamp(b.y+b.vy*lt,12,H-12);
let ch=null,bd=1e9;for(const q of tm){if(q.keeper&&Math.abs(b.x-own)>W*.3)continue;const e=Math.hypot(b.x-q.x,b.y-q.y)-(q===p?12:0);if(e<bd){bd=e;ch=q}}
p.chase=ch===p&&(g.kicked||t===g.ko)&&!(d.n==='Beginner'&&R()<.15);
if(p.chase){const kp=ops.find(q=>q.keeper)||ops[0];let ax=opp,ay=gy+((kp&&kp.y>gy)?-1:1)*(gh/2-16);
if(Math.abs(b.x-own)<W*.22){ax=own+dir*W*.5;ay=b.y<gy?0:H}
else if(Math.abs(b.x-opp)>W*.45){const mate=tm.filter(q=>q!==p&&Math.abs(q.x-opp)<Math.abs(b.x-opp)-80).sort((u,v)=>Math.abs(u.x-opp)-Math.abs(v.x-opp))[0],press=ops.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<70);
if(mate&&press&&R()<d.ps*3){ax=mate.x+mate.vx*20;ay=mate.y+mate.vy*20}else ay=gy+(b.y-gy)*.5}
const ang=Math.atan2(ay-b.y,ax-b.x)+(R()-.5)*2*d.er;p.ux=Math.cos(ang);p.uy=Math.sin(ang);
const vx=p.x-bx,vy=p.y-by,s=-(vx*p.ux+vy*p.uy),pp=-vx*p.uy+vy*p.ux;
if(s>8&&Math.abs(pp)<s*.8+10){p.tx=bx-p.ux*6;p.ty=by-p.uy*6}else{const sd=pp>=0?1:-1;p.tx=bx-p.ux*48-p.uy*sd*48;p.ty=by-p.uy*48+p.ux*sd*48}}
else if(p.keeper){p.tx=own+dir*(22+d.ds*8);p.ty=clamp(gy+(by-gy)*(.4+.35*d.ds),gy-gh/2+12,gy+gh/2-12)}
else{p.tx=own+dir*clamp(p.f*W+(b.x-W/2)*dir*.4*d.ds,24,W*.7);p.ty=gy+(by-gy)*.5*d.ds+(p.idx?(p.idx%2?1:-1)*H*.18:0)}
p.tx=clamp(p.tx,16,W-16);p.ty=clamp(p.ty,16,H-16)}
/* ---- online mode: the server runs the match, this just draws what it sends ---- */
function startOnline(m){const A=ARENAS[m.arena],H=A.h,y1=H/2-A.gh/2,y2=H/2+A.gh/2;
G={cfg:{arena:m.arena,n:4,dur:m.dur,diff:2},online:1,a:A,pl:[],discs:[],score:[0,0],time:m.dur*60,fr:0,pt:[],trail:[],seg:segs(A),run:true,paused:false,hg:0,ha:0,cx:A.w/2,cy:H/2,flash:0,cnt:[0,0],ko:0,last:null,prev:null,kicked:false,first:true,st:'cd',t:180,sf:0,snapAt:0,srv:[]};
G.ball=mk(A.w/2,H/2,10,1,.99,.8,-1,'ball');G.discs.push(G.ball);
for(const x of[0,A.w])for(const y of[y1,y2])G.discs.push(mk(x,y,5,0,1,.9,-1,'post'));
for(const q of m.players){const p=mk(A.w/2,H/2,15,.5,.96,.6,q.team,'p');p.idx=q.idx;p.id=q.id;p.name=q.name;p.g=0;p.a=0;G.srv.push(p);G.discs.push(p)}
G.pl=G.srv.filter(p=>p.id===m.me).concat(G.srv.filter(p=>p.id!==m.me));
msg('');['#pause','#res'].forEach(s=>$(s).classList.remove('on'));$('#pb').style.display='none';show('game');resize();last=0;acc=0}
function applySnap(s,now){const g=G;if(!g||!g.online||!g.run)return;
const set=(d,x,y)=>{d.px=d.x;d.py=d.y;d.x=x;d.y=y};
set(g.ball,s.b[0],s.b[1]);
s.p.forEach((a,i)=>{const d=g.srv[i];if(!d||d.gone)return;if(a[3]){d.gone=1;g.pl=g.pl.filter(q=>q!==d);g.discs=g.discs.filter(q=>q!==d);return}set(d,a[0],a[1]);d.fl=a[2]});
g.score=s.sc;g.time=s.tm;g.ko=s.ko;g.kicked=!!s.kk;g.st=s.st;g.snapAt=now;
g.trail.push(g.ball.x,g.ball.y);if(g.trail.length>16)g.trail.splice(0,2);
msg(s.st==='cd'?(s.f?String(Math.ceil(s.c/60)):'KICKOFF'):s.st==='goal'?s.gm:'');
for(const e of s.ev){if(e==='k'){SND.kick();burst(g.ball.x,g.ball.y,6,'#fff',2.5)}else if(e==='w')SND.whistle();else if(e[0]==='g'){SND.goal();g.flash=24;burst(g.ball.x,g.ball.y,70,TC[+e[1]],6)}}}
function vis(){const g=G;for(const q of g.pt){q.x+=q.vx;q.y+=q.vy;q.vx*=.95;q.vy*=.95;q.l--}g.pt=g.pt.filter(q=>q.l>0);if(g.flash>0)g.flash--;hud()}
function onlineEnd(rt,rs,isHost){if(!G||!G.online)return;G.st='end';msg('');$('#rt').textContent=rt;$('#rs').textContent=rs;const b=$('[data-go=rematch]');b.style.display=isHost?'':'none';b.textContent='Back to lobby';$('#res').classList.add('on')}
/* loop */
let last=0,acc=0,lastDraw=0;
function tick(){const g=G;g.fr++;readInput();step();
for(const q of g.pt){q.x+=q.vx;q.y+=q.vy;q.vx*=.95;q.vy*=.95;q.l--}g.pt=g.pt.filter(q=>q.l>0);if(g.flash>0)g.flash--;
g.trail.push(g.ball.x,g.ball.y);if(g.trail.length>16)g.trail.splice(0,2);
if(g.st==='cd'){g.t--;msg(g.first?String(Math.ceil(g.t/60)):'KICKOFF');if(g.first&&g.t>0&&g.t%60===0)SND.tick();if(g.t<=0){g.st='play';msg('');SND.whistle()}}
else if(g.st==='goal'){if(--g.t<=0)reset(false)}
else if(g.st==='play'&&!g.cfg.practice){g.time-=DT;if(g.time<=0){g.time=0;finish()}}
hud()}
function loop(t){requestAnimationFrame(loop);if(!G||!G.run){last=t;return}
acc+=Math.min(.1,(t-(last||t))/1000);last=t;while(acc>=DT){if(G.online)vis();else if(!G.paused&&G.st!=='end')tick();acc-=DT}
if(!S.fps||t-lastDraw>=1000/S.fps-2){lastDraw=t;draw(G.online?Math.min(1,(t-G.snapAt)/34):acc/DT)}}
function sv(el,v){v=String(v);if(el._v!==v){el._v=v;el.textContent=v}}
function hud(){const g=G,t=Math.ceil(g.time);sv($('#s0'),g.score[0]);sv($('#s1'),g.score[1]);sv($('#clk'),g.cfg.practice?'free':Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));sv($('#ko'),!g.kicked&&g.st==='play'&&!g.cfg.practice?(g.ko?'BLUE':'RED')+' KICKS OFF':'')}
function msg(t){const m=$('#msg');if(m._t===t)return;m._t=t;m.textContent='';if(t){const s=document.createElement('span');s.textContent=t;m.appendChild(s)}}
/* render */
function resize(){const r=cv.getBoundingClientRect();if(!r.width)return;dpr=Math.min(2,window.devicePixelRatio||1);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr)}
addEventListener('resize',resize);addEventListener('orientationchange',()=>setTimeout(resize,200));
function draw(al){const g=G,A=g.a,c=ctx,W=A.w,H=A.h,y1=H/2-A.gh/2,y2=H/2+A.gh/2;
c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=A.out;c.fillRect(0,0,cw,ch);
const z=Math.min(cw/(W+100),(ch-64)/(H+30))*(S.cam?1.7:1),I=d=>[d.px+(d.x-d.px)*al,d.py+(d.y-d.py)*al],[bx,by]=I(g.ball);let cx=W/2,cy=H/2;
if(S.cam){g.cx+=(bx-g.cx)*.1;g.cy+=(by-g.cy)*.1;const hx=cw/2/z,hy=(ch-64)/2/z;cx=hx>(W+100)/2?W/2:clamp(g.cx,hx-50,W+50-hx);cy=hy>(H+30)/2?H/2:clamp(g.cy,hy-15,H+15-hy)}
c.translate(cw/2,ch/2+28);c.scale(z,z);c.translate(-cx,-cy);
const neon=A.k==='neon',L=(a,b,d,e)=>{c.moveTo(a,b);c.lineTo(d,e)};
c.fillStyle=A.bg;c.fillRect(0,0,W,H);
if(A.k==='grass'){c.fillStyle=A.bg2;for(let i=0;i<12;i+=2)c.fillRect(i*W/12,0,W/12,H)}
else{c.strokeStyle=A.bg2;c.lineWidth=neon?1:2;c.beginPath();if(neon){for(let x=0;x<=W;x+=45)L(x,0,x,H);for(let y=0;y<=H;y+=45)L(0,y,W,y)}else for(let y=0;y<=H;y+=H/10)L(0,y,W,y);c.stroke()}
for(const sd of[-30,W]){c.fillStyle='rgba(0,0,0,.25)';c.fillRect(sd,y1,30,A.gh);c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=1;c.beginPath();for(let x=sd;x<=sd+30;x+=7)L(x,y1,x,y2);for(let y=y1;y<=y2;y+=7)L(sd,y,sd+30,y);c.stroke()}
c.strokeStyle=A.line;c.lineWidth=3;if(neon&&S.fx){c.shadowColor=A.line;c.shadowBlur=14}
c.beginPath();L(W/2,0,W/2,H);c.stroke();c.beginPath();c.arc(W/2,H/2,KR+10,0,7);c.stroke();
c.strokeRect(0,y1-35,110,A.gh+70);c.strokeRect(W-110,y1-35,110,A.gh+70);
c.lineWidth=5;c.strokeStyle=neon?'#ff3df2':'#fff';if(neon&&S.fx)c.shadowColor='#ff3df2';c.beginPath();for(const s of g.seg)L(s[0],s[1],s[2],s[3]);c.stroke();c.shadowBlur=0;
if(!g.kicked&&g.st!=='end'&&!g.cfg.practice){c.setLineDash([8,8]);c.strokeStyle=TC[g.ko];c.lineWidth=3;c.beginPath();c.arc(W/2,H/2,KR,0,7);c.stroke();c.setLineDash([])}
for(const d of g.discs)if(d.kind==='post'){c.fillStyle=d.x<1?TC[0]:TC[1];c.beginPath();c.arc(d.x,d.y,d.r,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke()}
if(S.fx)for(let i=0;i<g.trail.length;i+=2){c.fillStyle='rgba(255,255,255,'+i/g.trail.length*.18+')';c.beginPath();c.arc(g.trail[i],g.trail[i+1],g.ball.r*(.4+i/g.trail.length*.5),0,7);c.fill()}
for(const p of g.pl){const[x,y]=I(p);c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.arc(x+2,y+3,p.r,0,7);c.fill();
c.fillStyle=TC[p.team];c.beginPath();c.arc(x,y,p.r,0,7);c.fill();c.lineWidth=p.fl>0?4.5:2.5;c.strokeStyle=p.fl>0?'#ffe45c':'#fff';c.stroke();
if(p===g.pl[0]){c.setLineDash([4,4]);c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=1.5;c.beginPath();c.arc(x,y,p.r+5,0,7);c.stroke();c.setLineDash([])}
c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='bold 13px system-ui';c.fillText(p.idx+1,x,y+1);
c.font='bold '+Math.round(Math.max(10,10/z))+'px system-ui';c.fillStyle='rgba(255,255,255,.9)';c.shadowColor='#000';c.shadowBlur=4;c.fillText(p.name,x,y-p.r-8);c.shadowBlur=0}
c.fillStyle='rgba(0,0,0,.28)';c.beginPath();c.arc(bx+2,by+3,10,0,7);c.fill();
if(neon&&S.fx){c.shadowColor='#fff';c.shadowBlur=14}c.fillStyle='#fff';c.beginPath();c.arc(bx,by,10,0,7);c.fill();c.shadowBlur=0;c.strokeStyle='#223';c.lineWidth=1.5;c.stroke();c.fillStyle='#223';c.beginPath();c.arc(bx,by,4.2,0,7);c.fill();
for(const q of g.pt){c.globalAlpha=Math.min(1,q.l/20);c.fillStyle=q.c;c.fillRect(q.x-2,q.y-2,4,4)}c.globalAlpha=1;
if(g.flash>0){c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='rgba(255,255,255,'+g.flash/55+')';c.fillRect(0,0,cw,ch)}}
/* ui */
function show(id){document.querySelectorAll('.scr').forEach(e=>e.classList.toggle('on',e.id===id));document.body.dataset.s=id;if(id==='stats')renderStats();if(id==='game')resize()}
function pauseT(){if(!G||G.online||!G.run||G.st==='end'||document.body.dataset.s!=='game')return;G.paused=!G.paused;$('#pause').classList.toggle('on',G.paused)}
function renderStats(){const lv=Math.floor(Math.sqrt(P.xp/100))+1,lo=(lv-1)*(lv-1)*100,hi=lv*lv*100;
$('#stv').innerHTML='<div class="big">Level '+lv+'</div><div class="bar"><i style="width:'+(P.xp-lo)/(hi-lo)*100+'%"></i></div><p class="sub">'+(P.xp-lo)+' of '+(hi-lo)+' XP to level '+(lv+1)+'</p><div class="grid">'+[['Matches',P.m],['Wins',P.w],['Losses',P.l],['Draws',P.d],['Goals',P.g],['Assists',P.a],['Win rate',P.m?Math.round(P.w/P.m*100)+'%':'none yet']].map(a=>'<div><b>'+a[1]+'</b><span>'+a[0]+'</span></div>').join('')+'</div>'}
function go(id){switch(id){
case'quick':start({n:2,diff:2,arena:Object.keys(ARENAS)[Math.floor(R()*4)],dur:3});break;
case'play':start({n:+$('#n').value,diff:+$('#df').value,arena:$('#ar').value,dur:+$('#du').value});break;
case'practice':start({n:1,practice:1,diff:2,arena:'classic',dur:0});break;
case'rematch':if(G.online){PDNET.lobby();break}start(G.cfg);break;case'pause':pauseT();break;
case'quit':if(G&&G.online)PDNET.leave();if(G)G.run=false;show('menu');break;default:show(id)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;au();SND.ui();go(b.dataset.go)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G&&!G.paused)pauseT()});
$('#df').innerHTML=DIFF.map((d,i)=>'<option value="'+i+'"'+(i===2?' selected':'')+'>'+d.n+'</option>').join('');
$('#ar').innerHTML=Object.keys(ARENAS).map(k=>'<option value="'+k+'">'+ARENAS[k].n+'</option>').join('');
function applyS(){joy.style.width=joy.style.height=S.joy+'px'}
for(const el of document.querySelectorAll('[data-k]')){const k=el.dataset.k;el.value=S[k];el.addEventListener('input',()=>{S[k]=el.type==='text'?(el.value.slice(0,12)||'Player'):+el.value;store.set('pd_set',S);applyS()})}
window.PD={ARENAS,S,show,startOnline,applySnap,onlineEnd,getInput,stop:()=>{if(G)G.run=false}};
applyS();requestAnimationFrame(loop);
})();
