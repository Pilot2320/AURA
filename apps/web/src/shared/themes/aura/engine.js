import { createMythicPainter } from './mythic-scenes.js';
import { createAmbientPainter } from './ambient-scenes.js';
import { createDragonWarp } from './warp.js';
import { themes as baseThemes } from './catalog.js';
import { winterTheme } from '../winter/winter-theme.js';
const themes = [winterTheme, ...baseThemes];
const themeById = new Map(themes.map(theme => [theme.id, theme]));
export { themes, themeById };
const root = () => document.documentElement;
const accentKeys = ['accent','accent-hi','accent-lo','accent-rgb','accent-text','accent-contrast'];
let mounted = null;
/** A local allowlist; catalogue data never becomes executable CSS, JS or a remote asset. */
export function resolveTheme(item) {
  if (item?.category !== 'theme') return null;
  return themes.find(t => t.rendererKey === item.definition?.renderer_key && t.shopRarity === item.rarity) ?? null;
}
/** One persistent global scene. Never mutates routing, guild scenes, content or saved appearance. */
export function applyTheme(id, { motion = 'auto', quality = 'auto', glass = 'auto', onWinterTrain, onWinterPause } = {}) {
  if (id !== null && !themeById.has(id)) throw new RangeError(`Unknown AURA theme: ${id}`);
  mounted?.dispose(); mounted = null;
  if (id === null) return null;
  const t = themeById.get(id), html = root();
  html.dataset.auraTheme = t.id;
  html.dataset.auraRarity = t.rarity;
  html.dataset.auraGlass = glass === 'auto' ? (t.defaultGlass ?? 'on') : (glass === 'on' ? 'on' : 'off');
  accentKeys.forEach(k => html.style.setProperty(`--aura-${k}`, t.tokens[`--${k}`]));
  const el = document.createElement('div'); el.className='aura-theme-scene';
  el.setAttribute('aria-hidden','true'); el.setAttribute('inert','');
  const art=document.createElement('div');art.className='aura-theme-scene__art';el.append(art);
  const shade=document.createElement('div');shade.className='aura-theme-scene__shade';
  document.body.prepend(el);
  let animator=null, active=true;
  if (id === winterTheme.id) {
    const track = document.createElement('div');
    track.className = 'aura-winter-track';
    art.append(track);
    void import('../winter/winter-scene.js').then(({ mountWinterScene }) => {
      if (active) animator = mountWinterScene(el, shade, track, { motion, quality, onWinterTrain, onWinterPause });
    }).catch(() => { /* The illustrated background is available if animation cannot load. */ });
  } else if(t.animated) {
    const canvas=document.createElement('canvas');canvas.className='aura-theme-scene__motion';el.append(canvas);
    animator=animateScene(canvas,t,{motion,quality});
  }
  el.append(shade);
  const instance={theme:t,dispose(){
    active=false; animator?.(); el.remove();
    if(mounted === instance){
      delete html.dataset.auraTheme;delete html.dataset.auraRarity;delete html.dataset.auraGlass;
      accentKeys.forEach(k=>html.style.removeProperty(`--aura-${k}`));mounted=null;
    }
  }};
  mounted=instance;
  return instance;
}
function animateScene(canvas,theme,options) {
  const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return()=>{};
  const html=root(), media=matchMedia('(prefers-reduced-motion: reduce)'), compact=matchMedia('(max-width: 820px)');
  let raf=0,last=0,time=0,w=1,h=1,disposed=false,dragonWarp=null;
  const dragon = theme.id === 'ink-dragon' ? new Image() : null;
  if (dragon) { dragon.decoding='async'; dragon.src=new URL('./assets/ink-dragon-minimal.png',import.meta.url).href; dragon.addEventListener('load',()=>{if(!disposed){dragonWarp=createDragonWarp(dragon,compact.matches);draw(still()?0:time);}},{once:true}); }
  const ambient=createAmbientPainter(ctx,theme) ?? createMythicPainter(ctx,theme);
  const a=theme.tokens['--accent'], b=theme.tokens['--theme-secondary'];
  const count=options.quality==='low'?34:options.quality==='high'?100:compact.matches?34:76;
  const dots=Array.from({length:count},(_,i)=>({x:((i*317+17)%997)/997,y:((i*173+71)%991)/991,s:1+(i%4)*.65,p:i*2.399}));
  const still=()=>options.motion==='off'||html.dataset.motion==='reduced'||html.dataset.sceneMotion==='off'||(options.motion!=='on'&&html.dataset.motion!=='full'&&media.matches);
  const paused=()=>document.hidden||html.hasAttribute('data-overlay')||html.dataset.auraPaused==='true';
  function resize(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,compact.matches?1.25:1.5);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);draw(time);}
  function line(points,color,width=1,alpha=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
  function orb(x,y,r,color,alpha=.7){ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  function ribbon(t,idx,color){const pts=[];for(let x=-40;x<w+40;x+=16){const xx=x/w;pts.push([x,h*(.22+idx*.042+Math.sin(xx*5+t*.18+idx*.4)*.08+Math.sin(xx*10-t*.08)*.04)]);}line(pts,color,22+idx*3,.08);line(pts,color,2,.25);}
  function draw(t){
    ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='source-over';
    const id=theme.id;
    if(ambient){ambient(t,w,h);return;}
    if(id==='edo') {
      dots.forEach((d,i)=>{
        if(i%5===0){let x=d.x*w+Math.sin(t*.18+d.p)*18,y=(d.y*h-t*(8+d.s)+h*10)%h;ctx.save();ctx.translate(x,y);ctx.globalAlpha=.45;ctx.fillStyle='#f4c68f';ctx.shadowColor='#ef9c66';ctx.shadowBlur=12;ctx.beginPath();ctx.roundRect(-6,-9,12,18,4);ctx.fill();ctx.shadowBlur=0;line([[-6,-6],[6,-6]],'#835d43',1,.5);ctx.restore();}
        else {const x=(d.x*w+t*(15+d.s*3))%(w+40)-20,y=(d.y*h+t*(15+d.s*4))%(h+30)-15;ctx.save();ctx.translate(x,y);ctx.rotate(t*.45+d.p);ctx.globalAlpha=.5;ctx.fillStyle=i%2?'#efbcba':'#d97797';ctx.beginPath();ctx.ellipse(0,0,2+d.s,1+d.s*.5,0,0,Math.PI*2);ctx.fill();ctx.restore();}
      });
      for(let k=0;k<3;k++){ctx.globalAlpha=.025;ctx.fillStyle='#f4cbb8';ctx.beginPath();ctx.ellipse((k*w*.55+t*(5+k))%(w*1.6)-w*.25,h*(.65+k*.12),w*.4,h*.045,0,0,Math.PI*2);ctx.fill();}
      for(let k=0;k<7;k++)line(Array.from({length:32},(_,i)=>[i*w/31,h*(.84+k*.02)+Math.sin(i*.6+t*.7+k)*2]),a,1,.08);
    } else if(id==='ink-dragon') drawDragon(t);
    ctx.globalAlpha=1;
  }
  function drawDragon(t){
    if(dragon?.complete && dragon.naturalWidth){
      // A slow 60-second right-to-left passage, followed by 35 seconds off screen.
      // Begin slightly into the first pass so the first visitor sees the dragon enter.
      const passage=60, rest=35, phase=(t+12)%(passage+rest);
      if(phase>=passage)return;
      const dw=Math.min(w*.78,h*1.4),dh=dw*dragon.naturalHeight/dragon.naturalWidth;
      const progress=still()?.5:phase/passage, margin=40;
      const x=w+margin-progress*(w+dw+margin*2);
      const y=h*.13+Math.sin(progress*Math.PI*2)*h*.045;
      ctx.save();ctx.translate(x+dw*.5,y+dh*.5);ctx.rotate(Math.sin(t*.14)*.025-.025);
      ctx.globalAlpha=.86;
      const warped=dragonWarp?.render(t);
      if(warped)ctx.drawImage(warped,-dw*.5,-dh*.65,dw,dh*1.3);
      else {ctx.filter='grayscale(1)';ctx.drawImage(dragon,-dw*.5,-dh*.5,dw,dh);}
      ctx.restore();
    }
    for(let k=0;k<4;k++){ctx.globalAlpha=.035;ctx.fillStyle='#d8dfe3';ctx.beginPath();ctx.ellipse((k*w*.4+t*(4+k))%(w*1.6)-w*.2,h*(.62+k*.1),w*.32,h*.03,0,0,Math.PI*2);ctx.fill();}
  }
  function tick(now){raf=0;if(disposed||paused()||still())return;if(now-last>=1000/(compact.matches?24:30)){time+=Math.min((now-last)/1000,.08);last=now;draw(time);}raf=requestAnimationFrame(tick);}
  function sync(){cancelAnimationFrame(raf);raf=0;if(disposed)return;if(still())draw(0);else if(!paused()){last=performance.now();raf=requestAnimationFrame(tick);}}
  const observer=new MutationObserver(sync);observer.observe(html,{attributes:true,attributeFilter:['data-motion','data-scene-motion','data-overlay','data-aura-paused']});
  addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);compact.addEventListener('change',sync);resize();sync();
  return()=>{disposed=true;dragonWarp?.dispose();cancelAnimationFrame(raf);observer.disconnect();removeEventListener('resize',resize);document.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync);compact.removeEventListener('change',sync);};
}
