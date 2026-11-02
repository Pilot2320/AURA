import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const root=process.cwd(),port=18763;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.statusCode=404;res.end('Not found');}}).listen(port,'127.0.0.1');
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=18764','--user-data-dir=/private/tmp/aura-handoff-chrome','--no-first-run','--no-default-browser-check','--disable-background-networking','--hide-scrollbars','about:blank'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let ws;const pending=new Map();let seq=0;
async function send(method,params={}){const id=++seq;return new Promise((resolve,reject)=>{setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout: '+method));}},20000);pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
async function visit(url,w,h){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url});for(let i=0;i<100;i++){await delay(50);try{if(await evaluate('document.readyState === "complete"'))break;}catch{}}await delay(150);}
async function shot(file){await fs.mkdir(path.dirname(file),{recursive:true});const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(file,Buffer.from(r.data,'base64'));}
try{
 let tabs;for(let i=0;i<100;i++){try{tabs=await(await fetch('http://127.0.0.1:18764/json')).json();break;}catch{await delay(100);}}if(!tabs)throw Error('Chrome not available');
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));ws.addEventListener('message',e=>{const d=JSON.parse(e.data);const p=pending.get(d.id);if(p){pending.delete(d.id);d.error?p.reject(Error(JSON.stringify(d.error))):p.resolve(d.result);}});await send('Page.enable');await send('Runtime.enable');
 const themes=JSON.parse(await fs.readFile('AURA Themes/theme-pack/catalog.json'));
 const report={themes:[],profile:[],errors:[]};
 for(const t of (process.argv.includes('--posters')?[]:themes)){for(const [view,w,h] of [['desktop',1440,1000],['mobile',390,844]]){
 await visit(`http://127.0.0.1:${port}/AURA%20Themes/gallery/preview.html?theme=${t.id}&screen=chat`,w,h);
 await evaluate('document.fonts.ready');await delay(300);
 const state=await evaluate('({theme:document.documentElement.dataset.auraTheme,images:[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src),scene:document.querySelectorAll(".aura-theme-scene").length})');
 if(state.theme!==t.id||state.images.length||state.scene!==1)report.errors.push({id:t.id,view,state});
 const file=`AURA Themes/previews/themes/${t.id}-${view}.png`;await shot(file);report.themes.push({id:t.id,view,file,state});
 }console.log('Theme',t.id);}
 const manifest=JSON.parse(await fs.readFile('AURA Profile/manifest.json'));
 await visit(`http://127.0.0.1:${port}/handoff/profile-preview.html`,760,540);
 for(const item of (process.argv.includes('--posters')?[]:manifest)){for(const background of ['dark','light']){
 const state=await evaluate(`window.showItem(${JSON.stringify(item)},${JSON.stringify(background)})`);if(!state.ok)report.errors.push({file:item.file,background,state});
 const file=`AURA Profile/previews/${item.theme}/${item.rarity}-${item.kind}-${background}.png`;await shot(file);report.profile.push({id:item.theme+'/'+item.rarity+'/'+item.kind,background,file});
 }if(item.kind==='frame')console.log('Profile',item.theme,item.rarity);}
 if(process.argv.includes('--posters')){
 await send('Emulation.setDeviceMetricsOverride',{width:256,height:256,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
 await fs.mkdir('AURA Profile/posters',{recursive:true});
 for(const item of manifest){
 const svg=await fs.readFile('AURA Profile/'+item.file,'utf8');
 await evaluate(`document.body.className='';document.body.style='margin:0;padding:0;background:transparent';document.body.innerHTML=${JSON.stringify(svg)};document.documentElement.style.background='transparent';document.querySelector('svg').style='display:block;width:256px;height:256px';document.querySelector('svg').pauseAnimations();document.querySelector('svg').setCurrentTime(0)`);
 await shot(`AURA Profile/posters/aura-${item.kind}-${item.theme}-${item.rarity}.png`);
 }console.log('POSTERS',manifest.length);
}
 await fs.writeFile(process.argv.includes('--posters')?'handoff/poster-validation.json':'handoff/preview-validation.json' ,JSON.stringify(report,null,2)+'\n');console.log('DONE',report.themes.length,report.profile.length,'errors',report.errors.length);
}finally{if(ws?.readyState===1){try{await send('Browser.close');}catch{}}ws?.close();chrome.kill();server.close();}
