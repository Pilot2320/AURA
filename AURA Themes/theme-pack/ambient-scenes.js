/* Original procedural scenes. No trademarks, external assets or UI screenshots. */
const retro=['#64ae51','#e4bb3c','#dc8840','#cb5762','#93699f','#558fb6'];
export function createAmbientPainter(ctx,theme){
  const kind=theme.id;
  if(!['neon-cyberpunk','pink-tenderness','apple-maniac'].includes(kind))return null;
  const points=Array.from({length:42},(_,i)=>({x:((i*317+71)%997)/997,y:((i*173+131)%991)/991,p:i*2.399,s:1+i%3}));
  function stroke(path,color,width=1,alpha=1){ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);}
  function dot(x,y,r,color,alpha=1){ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  function glow(path,color,strength=.5){stroke(path,color,14,.035*strength);stroke(path,color,5,.10*strength);stroke(path,color,1.3,.85*strength);}
  function neon(t,w,h){
    const compact=w<700,lime='#d7f35d',amber='#f5aa4a',horizon=h*.80;
    ctx.save();
    // A stepped city silhouette, with the main animated sign and rooftop scanner.
    const cx=w*(compact?.65:.74),base=h*.79,tw=Math.min(w*.15,h*.20),height=h*.53;
    ctx.save();ctx.translate(cx,base);
    const tower=new Path2D();tower.moveTo(-tw*.56,0);tower.lineTo(-tw*.56,-height*.89);tower.lineTo(-tw*.33,-height);tower.lineTo(tw*.30,-height);tower.lineTo(tw*.56,-height*.90);tower.lineTo(tw*.56,0);tower.closePath();
    ctx.fillStyle='#000000';ctx.globalAlpha=1;ctx.fill(tower);stroke(tower,lime,.8,.27);
    const edge=new Path2D();edge.moveTo(-tw*.56,-height*.83);edge.lineTo(-tw*.56,-height*.18);edge.moveTo(tw*.56,-height*.83);edge.lineTo(tw*.56,-height*.18);glow(edge,lime,.75);
    const aerial=new Path2D();aerial.moveTo(-tw*.18,-height);aerial.lineTo(-tw*.18,-height-26);aerial.moveTo(-tw*.26,-height-12);aerial.lineTo(-tw*.10,-height-12);stroke(aerial,lime,1,.48);dot(-tw*.18,-height-26,2,amber,.7);
    for(let row=0;row<10;row++)for(let col=0;col<4;col++){
      if(row>=3&&row<=5)continue;
      const x=-tw*.39+col*tw*.23,y=-height*.83+row*height*.073;
      ctx.globalAlpha=.09+((row*7+col*11)%5)*.025;ctx.fillStyle=(row+col)%4?lime:amber;ctx.fillRect(x,y,tw*.11,2.2);
    }
    const divider=new Path2D();divider.moveTo(-tw*.56,-height*.30);divider.lineTo(tw*.56,-height*.30);stroke(divider,amber,1,.40);
    // A bordered billboard with an abstract flowing chevron advert: original graphics only.
    const sy=-height*.60,sw=tw*.87,sh=height*.22;
    ctx.fillStyle='#000000';ctx.globalAlpha=1;ctx.fillRect(-sw*.5,sy,sw,sh);
    const frame=new Path2D();frame.rect(-sw*.5,sy,sw,sh);glow(frame,lime,.84);
    ctx.save();ctx.beginPath();ctx.rect(-sw*.5+3,sy+3,sw-6,sh-6);ctx.clip();
    for(let j=0;j<4;j++){
      const x=-sw*.8+((t*12+j*sw*.29)%(sw*1.7));const arrow=new Path2D();arrow.moveTo(x,sy+sh*.24);arrow.lineTo(x+sh*.20,sy+sh*.5);arrow.lineTo(x,sy+sh*.76);stroke(arrow,lime,2,.5);
    }
    const scan=new Path2D();scan.moveTo(-sw*.5,sy+(t*5)%sh);scan.lineTo(sw*.5,sy+(t*5)%sh);stroke(scan,amber,.6,.20);ctx.restore();
    // Warm secondary tower with a vertical sign, rather than another portal.
    ctx.fillStyle='#000000';ctx.globalAlpha=1;ctx.fillRect(tw*.68,-height*.74,tw*.48,height*.74);const side=new Path2D();side.moveTo(tw*.68,0);side.lineTo(tw*.68,-height*.74);side.lineTo(tw*1.16,-height*.74);stroke(side,amber,.8,.25);
    for(let j=0;j<5;j++){const p=new Path2D();p.moveTo(tw*.81,-height*.62+j*height*.075);p.lineTo(tw*1.02,-height*.62+j*height*.075);glow(p,amber,.34+.06*Math.sin(t*.45+j));}
    // A very slow rooftop searchlight, attenuated so foreground text remains calm.
    const angle=-1.55+Math.sin(t*.075)*.50,length=Math.min(w*.52,h*.62),ox=-tw*.18,oy=-height-26;
    const beam=new Path2D();beam.moveTo(ox,oy);beam.lineTo(ox+Math.cos(angle-.065)*length,oy+Math.sin(angle-.065)*length);beam.lineTo(ox+Math.cos(angle+.065)*length,oy+Math.sin(angle+.065)*length);beam.closePath();
    const light=ctx.createLinearGradient(ox,oy,ox+Math.cos(angle)*length,oy+Math.sin(angle)*length);light.addColorStop(0,'#d7f35d28');light.addColorStop(1,'#d7f35d00');ctx.globalAlpha=.65;ctx.fillStyle=light;ctx.fill(beam);ctx.restore();
    // Slanted warm rain makes the atmosphere different from the default violet/blue AURA.
    for(const d of points.slice(0,compact?18:34)){
      const x=(d.x*w-t*12+w*20)%w,y=(d.y*h+t*(24+d.s*4))%(h+35)-20;const p=new Path2D();p.moveTo(x,y);p.lineTo(x-3,y+13+d.s*3);stroke(p,'#acb791',.65,.12);
    }
    // Perspective lanes transport individual luminous packets towards the viewer.
    for(let k=0;k<6;k++){
      const endX=w*(-.1+k*.25),startX=w*.72,p=new Path2D();p.moveTo(startX,horizon);p.lineTo(endX,h);stroke(p,k%2?amber:lime,.6,.10);
      const u=((t*.06+k*.18)%1),v=u*u,x=startX+(endX-startX)*v,y=horizon+(h-horizon)*v;
      const packet=new Path2D();packet.moveTo(x,y);packet.lineTo(x+(endX-startX)*.035*u,y+(h-horizon)*.035*u);glow(packet,k%2?amber:lime,Math.sin(u*Math.PI)*.85);
    }
    // Two small hover vehicles pass on separate flight paths, with engine trails and gentle roll.
    for(let k=0;k<2;k++){
      const duration=k?59:43,phase=(t+(k?8:17))%(duration+16);if(phase>duration)continue;
      const u=phase/duration,px=k?(-w*.15+u*w*1.3):(w*1.15-u*w*1.3),py=h*(k?.43:.24)+Math.sin(u*Math.PI*2+k)*h*.022;
      const s=Math.min(w*.045,h*.055)*(k?.72:1);
      ctx.save();ctx.translate(px,py);if(k)ctx.scale(-1,1);ctx.rotate(Math.sin(t*.35+k)*.018);
      const trail=ctx.createLinearGradient(s*.6,0,s*3.2,0);trail.addColorStop(0,'#f5aa4a70');trail.addColorStop(1,'#f5aa4a00');const tp=new Path2D();tp.moveTo(s*.65,3);tp.lineTo(s*3.2,3);stroke(tp,trail,1.5,.7);
      ctx.scale(s,s);const car=new Path2D('M-1.3 .10L-.56-.20 .15-.27 .76 .02 1.05 .02 .70 .32-.80 .32Z');ctx.globalAlpha=.96;ctx.fillStyle='#000000';ctx.fill(car);stroke(car,lime,.023,.7);
      const window=new Path2D('M-.42-.16L.11-.21 .48-.02-.64-.02Z');ctx.globalAlpha=.42;ctx.fillStyle='#b4c881';ctx.fill(window);
      const nose=new Path2D('M-1.18 .10L-.82 .10');stroke(nose,'#eaff9a',.035,.9);dot(.76,.15,.045,amber,.95);const belly=new Path2D('M-.77 .32H.62');stroke(belly,amber,.025,.55);ctx.restore();
    }
    ctx.restore();
  }
  function pink(t,w,h){
    const compact=w<700,cx=w*(compact?.57:.74),cy=h*.49,r=Math.min(w*(compact?.4:.22),h*.36);
    ctx.save();ctx.translate(cx,cy);
    ctx.rotate(t*.023);
    // The petal is one smooth closed surface; breathing changes the curvature.
    for(let layer=0;layer<2;layer++){
      const number=layer?5:8,scale=layer?.57:1;
      for(let j=0;j<number;j++){
        ctx.save();ctx.rotate(j*Math.PI*2/number+layer*.5);ctx.scale(scale,scale);
        const open=1+Math.sin(t*.20+j*.6)*.055;
        const petal=new Path2D();petal.moveTo(0,12);petal.bezierCurveTo(-r*.56,-r*.14,-r*.58,-r*.91*open,-r*.09,-r*1.01*open);petal.bezierCurveTo(r*.43,-r*1.13*open,r*.60,-r*.35,r*.05,8);petal.closePath();
        const g=ctx.createLinearGradient(-r*.3,-r,r*.4,0);g.addColorStop(0,'#fffafd');g.addColorStop(.32,'#f7e2ee');g.addColorStop(.72,'#dfb9d3');g.addColorStop(1,'#fdf2f9');
        ctx.globalAlpha=layer?.65:.53;ctx.fillStyle=g;ctx.fill(petal);stroke(petal,'#ffffff',.9,.64);
        const rib=new Path2D();rib.moveTo(0,0);rib.bezierCurveTo(-r*.16,-r*.28,-r*.20,-r*.63,-r*.09,-r*.93*open);stroke(rib,'#ad7295',.55,.13);
        ctx.restore();
      }
    }
    const core=ctx.createRadialGradient(-r*.045,-r*.065,0,0,0,r*.23);core.addColorStop(0,'#ffffff');core.addColorStop(.5,'#f7e1ee');core.addColorStop(1,'#cda3bd');ctx.globalAlpha=.74;ctx.fillStyle=core;ctx.beginPath();ctx.arc(0,0,r*.22,0,Math.PI*2);ctx.fill();
    const highlight=new Path2D();highlight.arc(0,0,r*.20,3.6,5.1);stroke(highlight,'#ffffff',1.3,.85);
    ctx.restore();
    for(const d of points.slice(0,compact?17:30)){
      const x=d.x*w+Math.sin(t*.11+d.p)*18,y=(d.y*h-t*(2.5+d.s)+h*30)%h;
      const radius=2+d.s*2.3;
      dot(x,y,radius*2,'#ffffff',.07);dot(x,y,radius,'#ffffff',.27+.08*Math.sin(t*.4+d.p));
      if(d.s===1){const p=new Path2D();p.moveTo(x-3,y);p.lineTo(x+3,y);p.moveTo(x,y-3);p.lineTo(x,y+3);stroke(p,'#ba83a2',.5,.18);}
    }
    // A fine satin sheen crosses the lower field, with a slow, shallow wave.
    const sheen=new Path2D();for(let j=0;j<=35;j++){const x=j*w/35,y=h*.83+Math.sin(j*.1+t*.11)*h*.055;j?sheen.lineTo(x,y):sheen.moveTo(x,y);}stroke(sheen,'#ffffff',1,.42);
  }
  function apple(t,w,h){
    const compact=w<700;
    ctx.save();ctx.lineCap='round';
    // Six separate coloured paths, not a logo or the silhouette of a branded product.
    const base=h*.7,amplitude=h*.19;
    for(let k=0;k<6;k++){
      const p=new Path2D();const spacing=compact?9:13;
      for(let j=0;j<=64;j++){
        const u=j/64,x=-w*.12+u*w*1.24;
        const y=base+(k-2.5)*spacing-Math.sin(u*4.1-1.2+t*.105)*amplitude-u*h*.32;
        j?p.lineTo(x,y):p.moveTo(x,y);
      }
      stroke(p,retro[k],compact?8:11,.76);
      // Specular highlight follows the top edge of each ribbon without flashing.
      ctx.save();ctx.translate(0,-(compact?2.3:3.4));stroke(p,'#ffffff',.65,.29);ctx.restore();
    }
    // Slow retro pixels float independently from the ribbons.
    for(const d of points.slice(0,compact?11:18)){
      const x=(d.x*w+t*(1.4+d.s*.3))%(w+24)-12,y=d.y*h+Math.sin(t*.16+d.p)*8;
      ctx.globalAlpha=.20;ctx.fillStyle=retro[Math.floor(d.p)%6];const size=d.s===1?4:3;ctx.fillRect(x,y,size,size);
    }
    // Restrained orbit around the original generic window illustration.
    const cx=w*(compact?.62:.78),cy=h*.41,rx=Math.min(w*.15,h*.22),ry=rx*.68;
    for(let j=0;j<6;j++){
      const a=t*.07+j*Math.PI/3;
      const x=cx+Math.cos(a)*rx,y=cy+Math.sin(a)*ry;
      dot(x,y,3.2,retro[j],.6);
    }
    ctx.restore();
  }
  return (time,width,height)=>{
    if(kind==='neon-cyberpunk')neon(time,width,height);
    else if(kind==='pink-tenderness')pink(time,width,height);
    else apple(time,width,height);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  };
}
