/* Shared local player; all choreography and audio are authored per individual skin. */
(() => {
  const NS='http://www.w3.org/2000/svg';
  let soundEnabled=true;
  const label={jump:'Прыгнуть',land:'Приземление',pet:'Погладить'};
  function el(tag,attrs={},parent){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);if(parent)parent.appendChild(n);return n;}
  function interp(frames,t){
    if(t<=0)return frames[0].slice(1);
    for(let i=1;i<frames.length;i++)if(t<=frames[i][0]){
      const a=frames[i-1],b=frames[i];let u=(t-a[0])/(b[0]-a[0]);u=u*u*(3-2*u);
      return a.slice(1).map((v,k)=>v+(b[k+1]-v)*u);
    }
    return frames.at(-1).slice(1);
  }
  function fxShape(motif,color,size,parent){
    const g=el('g',{},parent),s=size;
    const common={fill:color,stroke:'none'};
    if(['bubble','water','pearl','orbit'].includes(motif)){
      el('circle',{cx:0,cy:0,r:s,fill:'none',stroke:color,'stroke-width':.48},g);
      el('rect',{x:-s*.55,y:-s*.6,width:.65,height:.65,fill:color},g);
      if(motif==='orbit')el('ellipse',{cx:0,cy:0,rx:s*1.6,ry:s*.45,fill:'none',stroke:color,'stroke-width':.3},g);
    }else if(['crystal','stone'].includes(motif))el('path',{d:`M0 ${-s*1.5}L${s} 0 0 ${s*1.5} ${-s} 0Z`,...common},g);
    else if(motif==='bolt')el('path',{d:`M0 ${-s*2}L${-s} 0H0L${-s*.4} ${s*2} ${s*1.2} ${-s*.3}H${s*.2}Z`,...common},g);
    else if(['leaf','petal'].includes(motif)){
      el('path',{d:`M${-s} ${s}Q${-s*1.5} ${-s*1.4} ${s} ${-s}Q${s*1.4} ${s*1.3} ${-s} ${s}`, ...common},g);
      el('path',{d:`M${-s*.6} ${s*.6}L${s*.6} ${-s*.6}`,fill:'none',stroke:'currentColor','stroke-width':.2,opacity:.3},g);
    }else if(motif==='gear'){
      el('circle',{cx:0,cy:0,r:s*.8,fill:'none',stroke:color,'stroke-width':.6},g);
      for(let i=0;i<6;i++)el('rect',{x:-.35,y:-s*1.2,width:.7,height:s*.6,fill:color,transform:`rotate(${i*60})`},g);
    }else if(['code','neon'].includes(motif)){
      el('path',{d:`M${-s} ${-s}H0V${s}H${s}`,fill:'none',stroke:color,'stroke-width':.65},g);
      el('rect',{x:s*.5,y:-s,width:.7,height:.7,fill:color},g);
    }else if(['silk','ribbon','wind','aurora'].includes(motif)){
      el('path',{d:`M${-s*2} ${s}Q${-s} ${-s*1.6} 0 0T${s*2} ${-s}`,fill:'none',stroke:color,'stroke-width':.65},g);
    }else if(motif==='note'){
      el('ellipse',{cx:-s*.6,cy:s*.4,rx:s*.65,ry:s*.4,...common},g);el('path',{d:`M0 ${s*.4}V${-s*1.6}L${s} ${-s}`,fill:'none',stroke:color,'stroke-width':.55},g);
    }else if(motif==='letter'){
      el('rect',{x:-s*1.3,y:-s*.7,width:s*2.6,height:s*1.4,...common},g);
      el('path',{d:`M${-s} ${-s*.5}L0 ${s*.3} ${s} ${-s*.5}`,fill:'none',stroke:'currentColor','stroke-width':.2,opacity:.4},g);
    }else if(motif==='tire'){
      el('path',{d:`M${-s} 0L${s} ${-s*.3}M${-s} ${s*.8}L${s} ${s*.5}`,fill:'none',stroke:color,'stroke-width':.6},g);
    }else if(['ember','brass','canvas','smoke','flour','clue','flash','profession','storybook','star'].includes(motif)){
      if(['ember','canvas','smoke','flour'].includes(motif))el('rect',{x:-s*.6,y:-s*.6,width:s*1.2,height:s*1.2,...common,opacity:.7},g);
      else el('path',{d:`M0 ${-s*1.4}L${s*.4} ${-s*.4} ${s*1.4} 0 ${s*.4} ${s*.4} 0 ${s*1.4} ${-s*.4} ${s*.4} ${-s*1.4} 0 ${-s*.4} ${-s*.4}Z`,...common},g);
    }else el('rect',{x:-s/2,y:-s/2,width:s,height:s,...common},g);
    return g;
  }
  class Player {
    constructor(root,data,base){
      this.root=root;this.base=base;this.data=data;this.raf=0;this.active=null;this.voices=[];this.runId=0;
      root.innerHTML='<div class="pet-player"><svg viewBox="0 0 160 130" class="pet-stage" role="img" aria-label="Питомец с анимациями прыжка, приземления и поглаживания"></svg><div class="pet-actions"><button type="button" class="action-primary" data-action="jump">Прыгнуть</button><button type="button" data-action="land">Приземление</button><button type="button" data-action="pet">Погладить</button><label class="sound-toggle"><input type="checkbox" checked> Звук</label></div><div class="pet-status" aria-live="polite">Проведи по голове или выбери действие</div></div>';
      this.svg=root.querySelector('svg');this.status=root.querySelector('.pet-status');this.sound=root.querySelector('input');this.sound.checked=soundEnabled;this.buttons=[...root.querySelectorAll('[data-action]')];
      this.buildRig();this.paint('jump',0);this.reset();
      for(const b of this.buttons)b.addEventListener('click',()=>this.play(b.dataset.action));
      this.sound.addEventListener('change',()=>{soundEnabled=this.sound.checked;if(!this.sound.checked)this.stopAudio();});
      let pointer=null;
      const point=e=>{const r=this.svg.getBoundingClientRect();return {x:(e.clientX-r.left)*160/r.width,y:(e.clientY-r.top)*130/r.height};};
      this.svg.addEventListener('pointerdown',e=>{const p=point(e);if(p.x>58&&p.x<103&&p.y>42&&p.y<86){pointer={id:e.pointerId,x:p.x};this.svg.setPointerCapture(e.pointerId);}});
      this.svg.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;const p=point(e);if(Math.abs(p.x-pointer.x)>4){if(this.active!=='pet')this.play('pet');pointer.x=p.x;}});
      this.svg.addEventListener('pointerup',()=>{if(pointer&&this.active!=='pet')this.play('pet');pointer=null;});
      this.svg.addEventListener('pointercancel',()=>{pointer=null;});
    }
    buildRig(){
      const r=this.data.rig;this.svg.innerHTML='';
      el('ellipse',{cx:80,cy:106,rx:47,ry:11,class:'stage-floor'},this.svg);
      this.shadow=el('ellipse',{cx:80,cy:105,rx:17,ry:3,class:'stage-shadow'},this.svg);
      this.rings=[0,1].map(()=>el('ellipse',{cx:80,cy:105,rx:10,ry:2,fill:'none',stroke:r.colors[0],'stroke-width':.6,opacity:0},this.svg));
      this.mover=el('g',{},this.svg);
      const norm=el('g',{transform:`translate(80 104) scale(${r.displayScale}) translate(${-r.anchor[0]} ${-r.anchor[1]})`,'shape-rendering':'crispEdges'},this.mover);
      const pivot=el('g',{transform:`translate(${r.anchor.join(' ')})`},norm);this.squash=el('g',{},pivot);
      const whole=el('g',{transform:`translate(${-r.anchor[0]} ${-r.anchor[1]})`},this.squash);
      this.tail=el('g',{},whole);this.tail.innerHTML=r.layers.tail;
      this.leftWing=el('g',{},whole);this.leftWing.innerHTML=r.layers.leftWing;
      this.rightWing=el('g',{},whole);this.rightWing.innerHTML=r.layers.rightWing;
      el('g',{},whole).innerHTML=r.layers.body;
      this.head=el('g',{},whole);el('g',{},this.head).innerHTML=r.layers.head;
      this.leftEar=el('g',{},this.head);this.leftEar.innerHTML=r.layers.leftEar;
      this.rightEar=el('g',{},this.head);this.rightEar.innerHTML=r.layers.rightEar;
      this.eyes=el('g',{visibility:'hidden'},this.head);this.eyes.innerHTML=r.closedEyes;
      this.fx=el('g',{'aria-hidden':'true'},this.svg);this.fxNodes=[];
      this.svg.dataset.skin=this.data.skin.id;
    }
    stopAudio(){for(const a of this.voices){a.pause();a.currentTime=0;}this.voices=[];for(const t of this.audioTimers||[])clearTimeout(t);this.audioTimers=[];}
    cue(action,delay,token){
      if(!this.sound.checked)return;
      const path=this.base+this.data.skin.skin.replace(/skin\.svg$/,'')+'audio/'+action+'.wav';
      const audio=new Audio(path);audio.preload='auto';audio.volume=.58;this.voices.push(audio);
      const begin=()=>{if(token!==this.runId||!this.sound.checked)return;audio.play().then(()=>{this.root.dataset.audio='playing';}).catch(()=>{this.root.dataset.audio='unavailable';this.status.textContent='Анимация играет · для звука открой каталог в браузере';});};
      if(delay>0)this.audioTimers.push(setTimeout(begin,delay*1000));else begin();
    }
    reset(){
      this.mover.removeAttribute('transform');this.squash.removeAttribute('transform');
      for(const n of [this.head,this.leftEar,this.rightEar,this.tail,this.leftWing,this.rightWing])n.removeAttribute('transform');
      this.eyes.setAttribute('visibility','hidden');for(const n of this.rings)n.setAttribute('opacity',0);
      for(const n of this.fxNodes)n.setAttribute('opacity',0);this.shadow.setAttribute('rx',17);this.shadow.setAttribute('opacity',.16);
      this.root.dataset.phase='idle';this.buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
    }
    paint(action,t){
      const m=this.data.motion.actions[action],r=this.data.rig;
      const [x,y,sx,sy,roll,head,earL,earR,tail,wing]=interp(m.keyframes,t);
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const damp=reduced?.28:1;
      this.mover.setAttribute('transform',`translate(${x*damp} ${y*damp}) rotate(${roll*damp} 80 104)`);
      this.squash.setAttribute('transform',`scale(${1+(sx-1)*damp} ${1+(sy-1)*damp})`);
      const rotate=(n,a,p)=>n.setAttribute('transform',`rotate(${a*damp} ${p[0]} ${p[1]})`);
      rotate(this.head,head,r.headPivot);rotate(this.leftEar,earL,r.earPivots[0]);rotate(this.rightEar,earR,r.earPivots[1]);
      rotate(this.tail,tail,r.tailPivot);rotate(this.leftWing,wing,r.wingPivots[0]);rotate(this.rightWing,-wing,r.wingPivots[1]);
      this.eyes.setAttribute('visibility',m.closedEyes&&t>.12&&t<m.duration-.17?'visible':'hidden');
      this.shadow.setAttribute('rx',Math.max(7,17+y*.16));this.shadow.setAttribute('opacity',Math.max(.05,.16+y*.002));
      for(let i=0;i<this.rings.length;i++){
        const u=(t-m.impact-i*.09)/.65,show=m.rings&&u>=0&&u<1;
        this.rings[i].setAttribute('opacity',show?(1-u)*.6:0);this.rings[i].setAttribute('rx',8+Math.max(0,u)*34);this.rings[i].setAttribute('ry',1.5+Math.max(0,u)*5);
      }
      m.particles.forEach((p,i)=>{
        const age=t-p.delay,u=age/p.life,node=this.fxNodes[i];if(!node)return;
        node.setAttribute('opacity',u>=0&&u<=1?(1-u)*.88:0);
        const xx=p.x+p.vx*age,yy=p.y+p.vy*age+.5*p.gravity*age*age;
        node.setAttribute('transform',`translate(${xx} ${yy}) rotate(${p.rotation+age*45})`);
      });
      this.root.dataset.phase=action==='pet'?'petting':t<m.impact?'airborne':t<m.impact+.25?'impact':'settling';
    }
    play(action){
      cancelAnimationFrame(this.raf);this.stopAudio();this.runId++;const token=this.runId;this.reset();this.active=action;
      const m=this.data.motion.actions[action];this.root.dataset.action=action;this.status.textContent=m.storyboard;
      this.buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===action)));
      this.fx.innerHTML='';this.fxNodes=m.particles.map(p=>fxShape(m.motif,p.color,p.size,this.fx));
      this.cue(action,m.audioAt,token);if(action==='jump')this.cue('land',m.impact,token);
      const start=performance.now();
      const tick=now=>{if(token!==this.runId)return;const t=(now-start)/1000;this.paint(action,Math.min(t,m.duration));if(t<m.duration)this.raf=requestAnimationFrame(tick);else{this.reset();this.active=null;this.status.textContent='Проведи по голове или выбери действие';}};
      this.raf=requestAnimationFrame(tick);
    }
    destroy(){cancelAnimationFrame(this.raf);this.runId++;this.stopAudio();this.root.innerHTML='';}
  }
  window.AuraPlayer={mount(root,data,base=''){return new Player(root,data,base);}};
})();
