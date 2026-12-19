/*
 * Agnisys hero: logo mark animation
 * Usage: <section class="mh" data-mark-hero data-intensity="0.4" data-speed="1.3" data-mode="once"><canvas aria-hidden="true"></canvas>...</section>
 *   data-intensity : 0.4 (final)  brightness of trails, glow and mark
 *   data-speed     : 1.3 (final)  playback speed multiplier
 *   data-mode      : "once" (final) or "loop"
 * Respects prefers-reduced-motion (shows the finished mark, no motion).
 * Pauses when the hero is off screen. Exposes root.replay() for QA.
 */
(function(){
function initMarkHero(root){

const RAW=[[[44.5,70.25],[44.0,106.875],[79.625,96.0],[79.5,69.875]],[[42.125,21.875],[31.125,57.375],[64.625,66.0],[71.25,38.25]],[[97.75,44.0],[74.5,53.125],[91.875,77.25],[115.875,63.375]]];
const CX=73.5,CY=64.4,MH=85,SH=RAW.map(p=>p.map(([x,y])=>[(x-CX)/MH,(y-CY)/MH]));
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,hero=root,cv=root.querySelector('canvas'),ctx=cv.getContext('2d');
const TONE=['255,150,88','233,112,41','214,92,36'];
let W=0,H=0,T=0,last=performance.now(),loop=false,comets=[],mx=0,my=0,tx=0,ty=0,running=true,vis=true;
const CFG=hero.dataset,I=()=>+(CFG.intensity||1),SP=()=>+(CFG.speed||1),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const eio=t=>(t=clamp(t),t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2),eo=t=>(t=clamp(t),1-Math.pow(1-t,3));
function geom(){const s=Math.min(H*.88,W*.66);return{s,x:W/2,y:H*.52}}
function mk(){comets=[];let n=0;SH.forEach((q,i)=>q.forEach((c,k)=>{const a=Math.random()*6.283,r=1.3+Math.random()*1.1;
 comets.push({i,k,tx:c[0],ty:c[1],sx:Math.cos(a)*r,sy:Math.sin(a)*r*.7,z0:7+Math.random()*3,c1:[(Math.random()-.5)*2.4,(Math.random()-.5)*1.8,4+Math.random()*2],
  c2:[c[0]*1.6+(Math.random()-.5)*.8,c[1]*1.6+(Math.random()-.5)*.6,1.2+Math.random()],d:(n++%4)*.22+i*.12+Math.random()*.15,dur:2.5+Math.random()*.5})}))}
function bez(p0,p1,p2,p3,u){const v=1-u;return v*v*v*p0+3*v*v*u*p1+3*v*u*u*p2+u*u*u*p3}
function pos(c,u){const x=bez(c.sx,c.c1[0],c.c2[0],c.tx,u),y=bez(c.sy,c.c1[1],c.c2[1],c.ty,u),z=bez(c.z0,c.c1[2],c.c2[2],0,u),f=1/(1+z*.55);return[x*f,y*f,f]}
function size(){const d=Math.min(2,devicePixelRatio||1);W=hero.clientWidth;H=hero.clientHeight;cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0)}
function shard(i,g,sc=1){ctx.beginPath();SH[i].forEach(([px,py],k)=>{const X=g.x+px*g.s*sc,Y=g.y+py*g.s*sc;k?ctx.lineTo(X,Y):ctx.moveTo(X,Y)});ctx.closePath()}
function perim(i,g){let L=0;const q=SH[i];for(let k=0;k<4;k++){const a=q[k],b=q[(k+1)%4];L+=Math.hypot((b[0]-a[0])*g.s,(b[1]-a[1])*g.s)}return L}
function draw(){const k=I(),g=geom(),t=T,LP=14,tt=loop?t%LP:Math.min(t,60),out=loop&&tt>LP-1.6?1-(tt-(LP-1.6))/1.6:1;
 g.x-=mx*10;g.y-=my*7;ctx.clearRect(0,0,W,H);
 // depth haze around the vanishing point
 const hz=ctx.createRadialGradient(g.x,g.y,0,g.x,g.y,g.s*.9);hz.addColorStop(0,`rgba(233,112,41,${.05*k*out})`);hz.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=hz;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
 for(const c of comets){const u=(tt-c.d)/c.dur;if(u<=0)continue;const head=eio(u),N=30,span=.4;
  if(u<1.25){for(let j=N;j>0;j--){const u1=clamp(head-span*(j/N)),u0=clamp(head-span*((j-1)/N));if(u0<=0)continue;const[a,b,fa]=pos(c,u1),[e,f2,fb]=pos(c,u0),w=(1-j/N);
    const fade=u>1?clamp(1-(u-1)/.25):1,al=Math.pow(w,1.5)*.6*Math.sqrt(fb)*k*fade*out;ctx.strokeStyle=`rgba(${TONE[c.i]},${al})`;ctx.lineWidth=(.7+w*2.4)*(.35+fb*.9);
    ctx.beginPath();ctx.moveTo(g.x+a*g.s,g.y+b*g.s);ctx.lineTo(g.x+e*g.s,g.y+f2*g.s);ctx.stroke()}
   if(u<1){const[hx,hy,hf]=pos(c,head),r=(4+hf*8),hg=ctx.createRadialGradient(g.x+hx*g.s,g.y+hy*g.s,0,g.x+hx*g.s,g.y+hy*g.s,r);
    hg.addColorStop(0,`rgba(255,226,200,${(.35+.5*hf)*k*out})`);hg.addColorStop(1,`rgba(${TONE[c.i]},0)`);ctx.fillStyle=hg;ctx.beginPath();ctx.arc(g.x+hx*g.s,g.y+hy*g.s,r,0,6.283);ctx.fill()}}
  const fl=clamp(1-Math.abs(u-1.02)/.18);if(fl>0){const X=g.x+c.tx*g.s,Y=g.y+c.ty*g.s,r=g.s*.06,fg=ctx.createRadialGradient(X,Y,0,X,Y,r);fg.addColorStop(0,`rgba(255,214,180,${.5*fl*k*out})`);fg.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=fg;ctx.fillRect(X-r,Y-r,2*r,2*r)}}
 ctx.restore();
 // form: edges draw in from the first-landed corner, then fill
 for(let i=0;i<3;i++){const land=Math.min(...comets.filter(c=>c.i===i).map(c=>c.d+c.dur)),ed=eo((tt-land+.1)/1.3),fi=eo((tt-land-.5)/1.4);if(ed<=0)continue;
  const settle=1+.025*(1-eo((tt-land)/2.2)),rest=tt>land+2?(1-Math.cos((tt-land-2)*2*Math.PI/7))/2:0;
  shard(i,g,settle);if(fi>0){ctx.save();ctx.shadowColor=`rgba(${TONE[i]},${(.35+.15*rest)*fi*k*out})`;ctx.shadowBlur=26*(1.6-fi)+10;ctx.fillStyle=`rgba(${TONE[i]},${(.055+.025*rest)*fi*k*out})`;ctx.fill();ctx.restore()}
  const L=perim(i,g)*settle;ctx.save();ctx.setLineDash([L*ed,L]);ctx.strokeStyle=`rgba(${TONE[i]},${(.26+.08*(1-fi))*k*out})`;ctx.lineWidth=1.3;ctx.shadowColor=`rgba(${TONE[i]},.6)`;ctx.shadowBlur=6;ctx.stroke();ctx.restore();
  const sh=(tt-land-4)%9;if(tt>land+4&&sh<2.2){shard(i,g,settle);ctx.save();const p=sh/2.2;ctx.setLineDash([L*.08,L*2]);ctx.lineDashOffset=-L*p;ctx.strokeStyle=`rgba(255,215,185,${.45*Math.sin(p*Math.PI)*k*out})`;ctx.lineWidth=1.6;ctx.shadowColor='rgba(233,112,41,.9)';ctx.shadowBlur=10;ctx.stroke();ctx.restore()}}
}
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(vis){if(!still)T+=dt*SP();mx+=(tx-mx)*.04;my+=(ty-my)*.04;draw()}requestAnimationFrame(frame)}
function replay(){mk();T=still?20:0}
hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();tx=(e.clientX-r.left)/W-.5;ty=(e.clientY-r.top)/H-.5});
loop=CFG.mode==='loop';
new IntersectionObserver(es=>{vis=es[0].isIntersecting}).observe(hero);
addEventListener('resize',size);size();replay();requestAnimationFrame(frame);
root.replay=replay;
}
document.querySelectorAll('[data-mark-hero]').forEach(initMarkHero);
})();
