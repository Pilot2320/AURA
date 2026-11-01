/** One recognisable feature for each mythic theme; no legendary narrative scenes. */
const ids=new Set(['polar-aurora','moon-lagoon','firefly-grove','amethyst-dream','stardust']);
export function createMythicPainter(ctx,theme){
  if(!ids.has(theme.id))return null;
  const a=theme.tokens['--accent'],b=theme.tokens['--theme-secondary'];
  const seeds=Array.from({length:28},(_,i)=>({x:((i*317+101)%997)/997,y:((i*173+149)%991)/991,p:i*2.399,s:1+i%3}));
  function stroke(path,color,width,alpha){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);}
  function circle(x,y,r,color,alpha){ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  function glow(x,y,r,color,alpha){circle(x,y,r*5,color,alpha*.04);circle(x,y,r*2,color,alpha*.14);circle(x,y,r,color,alpha);}
  const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);};
  function aurora(t,w,h){
    // Broad, coloured curtains breathe independently, with a bright fine leading edge.
    for(let k=0;k<3;k++){
      const path=new Path2D();
      for(let j=0;j<=54;j++){
        const u=j/54,x=u*w*1.12-w*.06,y=h*(.30+k*.10+Math.sin(u*4.4+t*.16+k*.48)*.13+Math.cos(u*9-t*.09+k)*.035);
        j?path.lineTo(x,y):path.moveTo(x,y);
      }
      const g=ctx.createLinearGradient(0,0,w,h*.65);g.addColorStop(0,'#62ddb9');g.addColorStop(.48,k===1?'#83cfe9':'#8ee3b6');g.addColorStop(1,'#b295ed');
      stroke(path,g,h*(.075+k*.009),.19);stroke(path,g,h*.021,.12);stroke(path,g,1,.48);
    }
    for(const p of seeds.slice(0,w<700?9:16))glow(p.x*w,p.y*h,p.s*.45,a,.18+.06*Math.sin(t*.25+p.p));
    const pass=(t+1)%29;
    if(pass<2.6){const u=pass/2.6,x=w*(.12+u*.53),y=h*(.08+u*.16),path=new Path2D();path.moveTo(x-w*.035,y-h*.0105);path.lineTo(x,y);const g=ctx.createLinearGradient(x-w*.035,y-h*.01,x,y);g.addColorStop(0,'#d9f5ff00');g.addColorStop(1,'#d9f5ff');stroke(path,g,1.25,Math.sin(u*Math.PI)*.72);glow(x,y,1.3,'#e5f9ff',Math.sin(u*Math.PI)*.65);}
  }
  function lagoon(t,w,h){
    const small=w<700,x=w*(small?.64:.75),y=h*.29,r=Math.min(w*.10,h*.085);
    const halo=ctx.createRadialGradient(x,y,0,x,y,r*3);halo.addColorStop(0,'#bbd8eb30');halo.addColorStop(1,'#bbd8eb00');ctx.globalAlpha=1;ctx.fillStyle=halo;ctx.fillRect(x-r*3,y-r*3,r*6,r*6);
    circle(x,y,r,'#cfdfef',.4);const rim=new Path2D();rim.arc(x,y,r,3.55,5.35);stroke(rim,'#f3f7ff',1,.45);
    for(let k=0;k<12;k++){const yy=h*.57+k*h*.027,half=r*(.28+k*.16),offset=Math.sin(t*.35+k*.55)*r*.18,p=new Path2D();p.moveTo(x-half+offset,yy);p.quadraticCurveTo(x,yy+Math.sin(t*.2+k)*2,x+half+offset,yy);stroke(p,k%2?a:b,1,.10+.045*Math.sin(t*.22+k));}
    const phase=(t+30)%84;
    if(phase<64){
      const u=phase/64,size=Math.min(w*.055,h*.064),bx=-size*3+u*(w+size*6),by=h*.75+Math.sin(t*.22)*3;
      for(let k=0;k<3;k++){const wave=((t*.16+k/3)%1),p=new Path2D();p.ellipse(bx-size*.35-wave*size*.75,by+size*.42,size*(.5+wave*1.7),size*(.06+wave*.17),0,0,Math.PI*2);stroke(p,a,.7,(1-wave)*.17);}
      ctx.save();ctx.translate(bx,by);ctx.rotate(Math.sin(t*.27)*.045);
      const hull=new Path2D('M-1.25 0L-.67 .48H.65L1.25 0Z');ctx.save();ctx.scale(size,size);ctx.globalAlpha=.53;ctx.fillStyle='#c2dce7';ctx.fill(hull);stroke(hull,'#e8f5fc',.018,.7);
      const left=new Path2D('M-1.25 0L-.18 -.7 0 .06Z');ctx.globalAlpha=.42;ctx.fillStyle='#92bbcf';ctx.fill(left);stroke(left,'#ddf0fb',.015,.58);
      const right=new Path2D('M-.18 -.7L.87 0 0 .06Z');ctx.globalAlpha=.66;ctx.fillStyle='#e0edf4';ctx.fill(right);stroke(right,'#effaff',.015,.68);ctx.restore();ctx.restore();
    }
  }
  function fireflies(t,w,h){
    const points=seeds.slice(0,w<700?18:24),phase=(t+16)%38;
    const gather=phase<8?0:phase<14?smooth((phase-8)/6):phase<22?1:phase<28?1-smooth((phase-22)/6):0;
    const cx=w*(w<700?.56:.7),cy=h*.44,r=Math.min(w*.12,h*.17);
    if(gather>.2){const halo=ctx.createRadialGradient(cx,cy,r*.35,cx,cy,r*1.35);halo.addColorStop(0,'#bddf9c00');halo.addColorStop(.75,'#bddf9c0b');halo.addColorStop(1,'#bddf9c00');ctx.globalAlpha=gather;ctx.fillStyle=halo;ctx.fillRect(cx-r*1.4,cy-r*1.4,r*2.8,r*2.8);}
    for(let i=0;i<points.length;i++){
      const p=points[i],angle=i/points.length*Math.PI*2+t*.075;
      const driftX=p.x*w+Math.sin(t*.2+p.p)*19,driftY=p.y*h+Math.cos(t*.16+p.p)*22;
      const targetX=cx+Math.cos(angle)*r,targetY=cy+Math.sin(angle)*r*.7;
      const x=driftX*(1-gather)+targetX*gather,y=driftY*(1-gather)+targetY*gather;
      glow(x,y,p.s*.72,'#d7e8ac',.23+.09*Math.sin(t*.43+p.p)+gather*.24);
    }
  }
  function amethyst(t,w,h){
    const small=w<700,cx=w*(small?.59:.73),cy=h*.46+Math.sin(t*.18)*7,r=Math.min(w*(small?.24:.13),h*.21),angle=t*.18;
    // A handful of soft beams give the faceted object a single distinct feature.
    for(let k=0;k<3;k++){
      const theta=t*.025+k*Math.PI*2/3,ray=new Path2D();ray.moveTo(cx,cy);ray.lineTo(cx+Math.cos(theta-.045)*r*3.5,cy+Math.sin(theta-.045)*r*3.5);ray.lineTo(cx+Math.cos(theta+.045)*r*3.5,cy+Math.sin(theta+.045)*r*3.5);ray.closePath();
      const g=ctx.createLinearGradient(cx,cy,cx+Math.cos(theta)*r*3.5,cy+Math.sin(theta)*r*3.5);g.addColorStop(0,k%2?'#a7c2ef26':'#dfb6f22b');g.addColorStop(1,'#a7c2ef00');ctx.globalAlpha=.6;ctx.fillStyle=g;ctx.fill(ray);
    }
    const ring=Array.from({length:4},(_,i)=>{const a=angle+i*Math.PI/2;return {x:cx+Math.cos(a)*r*.62,y:cy+Math.sin(a)*r*.19,z:Math.sin(a)};});
    const top={x:cx,y:cy-r},bottom={x:cx,y:cy+r*1.2};const faces=[];
    for(let i=0;i<4;i++){const A=ring[i],B=ring[(i+1)%4];faces.push({points:[top,A,B],depth:(A.z+B.z)/3,upper:true});faces.push({points:[bottom,A,B],depth:(A.z+B.z)/3,upper:false});}
    faces.sort((a,b)=>a.depth-b.depth);
    for(const face of faces){const path=new Path2D();face.points.forEach((p,i)=>i?path.lineTo(p.x,p.y):path.moveTo(p.x,p.y));path.closePath();ctx.globalAlpha=.16+(face.depth+.7)*.15;ctx.fillStyle=face.upper?'#dcc0f0':'#9bb8e5';ctx.fill(path);stroke(path,face.upper?'#e5d0f2':'#b2c9ec',.85,.30);}
    const shine=new Path2D();shine.moveTo(top.x,top.y);shine.lineTo(ring[0].x,ring[0].y);shine.lineTo(bottom.x,bottom.y);stroke(shine,'#eadcf6',1.3,.5);
    for(let k=0;k<3;k++){const x=cx+Math.cos(k*2.1+t*.04)*r*1.9,y=cy+Math.sin(k*2.1+t*.04)*r*1.3;ctx.save();ctx.translate(x,y);ctx.rotate(t*.06+k);const chip=new Path2D('M0 -14L7 0 0 15-6 0Z');ctx.globalAlpha=.10;ctx.fillStyle=a;ctx.fill(chip);stroke(chip,b,.6,.23);ctx.restore();}
  }
  function stardust(t,w,h){
    const small=w<700,points=seeds.slice(0,small?18:28).map(p=>({x:p.x*w+Math.sin(t*.055+p.p)*9,y:p.y*h+Math.cos(t*.045+p.p)*8,p}));
    for(const links of [[2,7,12],[10,15,20],[3,8,13]]){const path=new Path2D();let started=false;for(const index of links){const p=points[index];if(!p)continue;started?path.lineTo(p.x,p.y):path.moveTo(p.x,p.y);started=true;}stroke(path,b,.65,.13);}
    for(const p of points)glow(p.x,p.y,p.p.s*.55,a,.21+.09*Math.sin(t*.34+p.p.p));
    const cx=w*(small?.61:.74),cy=h*.43,r=Math.min(w*(small?.19:.095),h*.145),tilt=-.30;
    const orbit=new Path2D();orbit.ellipse(cx,cy,r*2.08,r*.68,tilt,0,Math.PI*2);stroke(orbit,b,.6,.13);
    const moonAngle=t*.19+1.2,mx=cx+Math.cos(moonAngle)*r*2.08*Math.cos(tilt)-Math.sin(moonAngle)*r*.68*Math.sin(tilt),my=cy+Math.cos(moonAngle)*r*2.08*Math.sin(tilt)+Math.sin(moonAngle)*r*.68*Math.cos(tilt);
    if(Math.sin(moonAngle)<0)glow(mx,my,r*.07,'#e5eaf5',.58);
    const ring=new Path2D();ring.ellipse(cx,cy,r*1.7,r*.40,tilt,0,Math.PI*2);stroke(ring,b,2,.18);
    const g=ctx.createRadialGradient(cx-r*.35,cy-r*.4,0,cx,cy,r);g.addColorStop(0,'#9bafd0');g.addColorStop(.55,'#5d7595');g.addColorStop(1,'#293c54');ctx.globalAlpha=.85;ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
    const limb=new Path2D();limb.arc(cx,cy,r,3.55,5.35);stroke(limb,'#c1d1eb',1,.35);
    const front=new Path2D();front.ellipse(cx,cy,r*1.7,r*.40,tilt,0,Math.PI);stroke(front,'#b8aad7',1.6,.50);
    if(Math.sin(moonAngle)>=0)glow(mx,my,r*.07,'#e5eaf5',.7);
  }
  const painters={'polar-aurora':aurora,'moon-lagoon':lagoon,'firefly-grove':fireflies,'amethyst-dream':amethyst,stardust};
  return(t,w,h)=>{ctx.save();painters[theme.id](t,w,h);ctx.restore();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';};
}
