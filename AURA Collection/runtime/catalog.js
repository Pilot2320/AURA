(() => {
  const C=window.AURA_CATALOG,$=s=>document.querySelector(s),packSelect=$('#pack-select'),speciesSelect=$('#species-select'),search=$('#skin-search');
  const authors=Object.fromEntries(C.authors.map(a=>[a.id,a.name])),packs=Object.fromEntries(C.packs.map(p=>[p.id,p]));
  const rarityNames=Object.fromEntries(C.rarities.map(r=>[r.id,r.name]));const speciesNames=Object.fromEntries(C.species.map(s=>[s.id,s.name]));
  const colors={rare:'#91bcec',epic:'#d2a8ee',mythic:'#efa594',legendary:'#e8d69b'};
  let rarity='all',limit=48,player=null,selected=null,loadToken=0;
  function option(value,name,parent){const o=document.createElement('option');o.value=value;o.textContent=name;parent.appendChild(o);}
  option('all','Все паки · 640 скинов',packSelect);
  for(const p of C.packs)option(p.id,p.name+' · '+authors[p.authorId],packSelect);
  for(const s of C.species)option(s.id,s.name,speciesSelect);
  for(const r of [{id:'all',name:'Все редкости'},...C.rarities]){
    const b=document.createElement('button');b.type='button';b.textContent=r.name;b.dataset.rarity=r.id;b.setAttribute('aria-pressed',String(r.id==='all'));
    b.onclick=()=>{rarity=r.id;limit=48;renderGrid();};$('#rarity-tabs').appendChild(b);
  }
  const safeLink=(text,path,parent)=>{const a=document.createElement('a');a.textContent=text;a.href=path;parent.appendChild(a);};
  function renderGrid(){
    const q=search.value.trim().toLocaleLowerCase('ru');
    const records=C.skins.filter(s=>(packSelect.value==='all'||s.packId===packSelect.value)&&(speciesSelect.value==='all'||s.species===speciesSelect.value)&&(rarity==='all'||s.rarity===rarity)&&(!q||[s.name,s.character,s.role,s.design,packs[s.packId].name,speciesNames[s.species],authors[s.authorId]].join(' ').toLocaleLowerCase('ru').includes(q)));
    $('#result-count').textContent=records.length+' скинов';$('#skin-grid').innerHTML='';
    for(const s of records.slice(0,limit)){
      const b=document.createElement('button');b.type='button';b.className='skin-card';b.dataset.skin=s.id;b.setAttribute('aria-pressed',String(s.id===selected));b.style.setProperty('--rarity',colors[s.rarity]);
      const img=document.createElement('img');img.src=s.skin;img.alt='';img.loading='lazy';b.appendChild(img);
      for(const [cls,text] of [['name',s.name],['kind',speciesNames[s.species]+' · '+packs[s.packId].name],['rarity',rarityNames[s.rarity]]]){const span=document.createElement('span');span.className=cls;span.textContent=text;b.appendChild(span);}
      b.onclick=()=>select(s.id);$('#skin-grid').appendChild(b);
    }
    if(!records.length){const p=document.createElement('p');p.className='empty';p.textContent='По этому запросу ничего не найдено.';$('#skin-grid').appendChild(p);}
    $('#show-more').hidden=records.length<=limit;
    for(const b of document.querySelectorAll('[data-rarity]'))b.setAttribute('aria-pressed',String(b.dataset.rarity===rarity));
  }
  function loadSkin(s){
    if(window.AURA_SKINS&&window.AURA_SKINS[s.id])return Promise.resolve(window.AURA_SKINS[s.id]);
    return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=s.data;script.onload=()=>resolve(window.AURA_SKINS[s.id]);script.onerror=reject;document.body.appendChild(script);});
  }
  async function select(id){
    const token=++loadToken,s=C.skins.find(s=>s.id===id);if(!s)return;
    try{
      const data=await loadSkin(s);if(token!==loadToken)return;
      if(player)player.destroy();selected=id;player=AuraPlayer.mount($('#player'),data,'');
      $('#selected-name').textContent=s.name;$('#selected-meta').textContent=packs[s.packId].name+' · '+rarityNames[s.rarity]+' · '+authors[s.authorId];
      $('#selected-tags').innerHTML='';for(const text of [speciesNames[s.species],s.country||s.costume||s.role])if(text){const span=document.createElement('span');span.className='tag';span.textContent=text;$('#selected-tags').appendChild(span);}
      $('#selected-description').textContent=s.design||s.role||'';
      $('#selected-links').innerHTML='';safeLink('Рисунок SVG',s.skin,$('#selected-links'));
      safeLink('Отдельный просмотр',s.skin.replace(/skin\.svg$/,'preview.html'),$('#selected-links'));
      safeLink('Звук поглаживания',s.skin.replace(/skin\.svg$/,'audio/pet.wav'),$('#selected-links'));
      document.querySelector('.selection').dataset.skin=id;renderGrid();
    }catch(e){$('#selected-description').textContent='Не удалось загрузить скин. Открой каталог из распакованной папки целиком.';}
  }
  for(const p of C.packs){
    const b=document.createElement('button');b.type='button';b.className='pack-card';b.dataset.pack=p.id;
    const img=document.createElement('img');img.src=`packs/${p.id}/skins/legendary/${p.id==='racing'?'bunny':'fox'}/skin.svg`;img.alt='';img.loading='lazy';b.appendChild(img);
    const span=document.createElement('span');span.textContent=p.name;const small=document.createElement('small');small.textContent=authors[p.authorId]+' · 32 скина';span.appendChild(small);b.appendChild(span);
    b.onclick=()=>{packSelect.value=p.id;rarity='all';limit=48;search.value='';speciesSelect.value='all';renderGrid();select(p.skins.find(x=>x.includes('/legendary/fox'))||p.skins[0]);document.querySelector('.browser').scrollIntoView({behavior:'auto',block:'start'});};$('#pack-grid').appendChild(b);
  }
  packSelect.addEventListener('change',()=>{limit=48;renderGrid();});speciesSelect.addEventListener('change',()=>{limit=48;renderGrid();});search.addEventListener('input',()=>{limit=48;renderGrid();});
  $('#show-more').onclick=()=>{limit+=64;renderGrid();};
  packSelect.value='bubbles';renderGrid();select('bubbles/legendary/bunny');
})();
