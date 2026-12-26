const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';'),fmt=n=>typeof n==='number'?n.toLocaleString('en-US'):n
for(let i=0;i<16;i++)sun.innerHTML+='<rect fill="currentColor" x="18.3" y="0" width="3.4" height="15" rx="1" transform="rotate('+i*22.5+' 20 20)"/>'
let noise=document.createElement('canvas');noise.width=noise.height=180;let nc=noise.getContext('2d'),im=nc.createImageData(180,180);for(let i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=Math.random()*255;im.data[i+3]=255}nc.putImageData(im,0,0);document.body.style.setProperty('--grain','url('+noise.toDataURL()+')')
const palette=['#19161d','#ded6fe','#95c2fc','#ff6852','#ffb799','#e7e4fb','#8db9f0','#ff8062','#ebdfff','#f5b69e','#a4ccef','#fff0d9']
const samples=[['Cover','2026','Your Instagram year'],['Interactions',4102,'total interactions'],['Activity',238,'active days'],['Inner circle','@nora','most comments given'],['Top creator','@studio.ink','426 interactions',3],['Saved',302,'posts saved'],['After hours','Night owl','42% after midnight'],['Peak hour','10 PM','your busiest hour'],['Reels',2733,'recorded Reel views'],['Sessions',196,'viewing sessions'],['View span','7h 32m','between nearby views'],['Connections',824,'followers in export'],['Receipt',4102,'interactions this year']].map((a,i)=>a.length===4?a:[...a,i>4?i-1:i])
let shared=false,creator=[],reelInfo="",chatEnabled=false;let cards=samples,idx=0,timer,playing=false,real=false,files=[],worker,records,mode=0,owner='',pub=[],priv=[],summary=[],period='All dates',hiddenNames=false
function draw(card,isDemo=true,hide=false,scale=1,p=1,target=null,view=null){
let [title,value,label,k]=card
if(value===1)label=label.replace('active days','active day').replace('servers','server').replace('sessions','session').replace('posts saved','post saved').replace('views','view').replace('records','record').replace('messages','message').replace('stories published','story published')
label=label.replace(/^1 comments/,'1 comment').replace(/^1 interactions/,'1 interaction')
if(k===3&&(hide||shared))value='Hidden'
let el=target||document.createElement('canvas');if(!target){el.width=540*scale;el.height=960*scale;}el.setAttribute('aria-label',title+' '+value+' '+label);let g=el.getContext('2d');g.setTransform(scale,0,0,scale,0,0);g.globalAlpha=1;g.lineWidth=1
if((real||view)&&paint(g,title,p,hide||shared,view)){g.globalAlpha=.065;g.fillStyle=g.createPattern(noise,'repeat');g.fillRect(0,0,540,960);return el}
let bg=palette[k],ink=k?'#141318':'#f6c5aa';g.fillStyle=bg;g.fillRect(0,0,540,960);g.fillStyle=g.strokeStyle=ink
function text(t,x,y,z,w=700,max=462){g.font=w+' '+z+'px dm';g.fillText(t,x,y,max)}
function line(y){g.fillRect(36,y,468,2)}
text('✳  Afterglow',36,63,26);text(isDemo?'DEMO':'RECAP',408,61,21);line(90)
text(title.toUpperCase(),36,158,26);let v=String(fmt(typeof value==="number"?Math.round(p*value):value));if(k===3&&(hide||shared))v='Hidden';text(v,29,k===3?280:300,Math.min(k===3?120:146,850/v.length));text(label,38,358,34,400)
g.save();g.translate(270,619)
if(title==='Activity'||title==='Streak'){
 let days=title==='Activity'?365:Math.max(1,Math.min(value,140)),cols=title==='Activity'?23:14,unit=430/cols
 let n=Math.min(value,days)
 for(let i=0;i<days;i++){
  g.fillStyle=i<n*p?ink:'#16111928'
  g.beginPath();g.roundRect(-215+i%cols*unit,-158+Math.floor(i/cols)*unit,unit-3,unit-3,4);g.fill()
 }
 g.fillStyle=ink;text(title==='Activity'?'Active days · up to 365 shown':'One square per day · up to 140',-212,194,22,400)
}else if(title==='Reels'||title==='Videos'||title==='All dates'){
 g.rotate(-.08*p)
 for(let j=0;j<3;j++){
 g.fillStyle=ink;g.fillRect(-185,-187+126*j,370,119)
 g.fillStyle=bg
 for(let x=-165;x<170;x+=35)for(let y of [-176,-93])g.fillRect(x+25*(1-p),y+126*j,20,12)
 g.beginPath();g.moveTo(-20,-158+126*j);g.lineTo(30,-128+126*j);g.lineTo(-20,-98+126*j);g.fill()
 }
}else if(title==='Saved'||title==='Published'){
 for(let j=-2;j<=2;j++){g.save();g.translate(0,150);g.rotate(j*.25*p);g.fillStyle=j%2?bg:ink;g.lineWidth=5;g.beginPath();g.moveTo(-68,0);g.lineTo(-68,-340);g.lineTo(68,-340);g.lineTo(68,0);g.lineTo(0,-55);g.closePath();g.fill();g.stroke();g.restore()}
}else if(title==='Chats'||title==='Inner circle'){
 let entries=title==='Chats'?priv:pub
 if(isDemo)entries=title==='Chats'?[['',156],['',146],['',136],['',126],['',116]]:[['',46],['',38],['',29],['',24],['',19]]
 entries.slice(0,5).forEach(([,amount],j)=>{
 let y=-160+j*76;text('0'+(j+1),-223,y+22,24)
 g.fillRect(-170,y,288*(amount/entries[0][1])*Math.min(1,p*1.45-j*.11<0?0:p*1.45-j*.11),25)
 text(fmt(amount),140,y+22,24,700,85)
 })
 text(title==='Chats'?'One-to-one chat counts':'Content interaction points',-220,213,23,400)
}else if(title==='After hours'){
 g.beginPath();g.arc(0,0,180,0,7);g.fill();g.fillStyle=bg;g.beginPath();g.arc(70*p,-60,152,0,7);g.fill()
}else if(title==='Sessions'||title==='View span'){
 for(let j=0;j<35;j++){let h=44+234*Math.pow(Math.sin(j*.31+p*1.5),2);g.fillRect(-210+j*12,-h*p/2,8,h*p)}
 text('Estimate · 5 min gap limit',-205,196,24,400)
}else if(k===1||k===0||k===8){
g.rotate((1-p)*.75)

for(let i=0;i<66;i++){let a=i*Math.PI/33,r=180+35*Math.sin(6*a);g.save();g.rotate(a);g.beginPath();g.moveTo(48,0);g.quadraticCurveTo(r*.52,-38,r,0);g.quadraticCurveTo(r*.48,-12,48,0);g.fill();g.restore()}
g.fillStyle='#ff7050';g.beginPath();g.arc(0,0,46,0,7);g.fill()
}else if(k===3||k===7){for(let i=0;i<8;i++){g.fillStyle=i%2?bg:ink;g.beginPath();g.moveTo(0,198);g.bezierCurveTo(-365,-32,-154,-288,0,-128);g.bezierCurveTo(154,-288,365,-32,0,198);g.fill();g.scale(.74+.13*p,.74+.13*p)}}
else if(k===11){g.translate(-227,-175);g.beginPath();g.rect(-5,-5,470,385*p);g.clip();(isDemo?[['Likes',3053],['Saves',302],['Comments',255],['Story reactions',308],['Comment likes',184]]:summary).forEach(([a,b],i)=>{text(a,0,50+i*70,32);text(fmt(b),340,50+i*70,32,700,110)})}
else if(k===6||k===2){for(let i=0;i<60;i++){g.fillRect(-3,-210,i%5?4:10,i%5?20:53);g.rotate(Math.PI/30)}g.lineWidth=18;g.beginPath();let angle=(parseInt(value)||0)*Math.PI/6*p;g.moveTo(119*Math.sin(angle),-119*Math.cos(angle));g.lineTo(0,0);g.lineTo(0,-140);g.stroke();g.fillStyle='#fc5a36';g.beginPath();g.arc(0,0,20,0,7);g.fill()}
else{for(let i=0;i<24;i++){g.rotate(.262*p);g.beginPath();g.ellipse(0,-105,27,111,0,0,7);g.lineWidth=6;g.stroke()}}
g.restore();line(870);text(isDemo?'SAMPLE  /  2026':title==='All dates'?'All dates':period,36,919,22);text(String((isDemo?samples:cards).indexOf(card)+1).padStart(2,'0'),459,919,24)
g.globalAlpha=.095;g.fillStyle=g.createPattern(noise,'repeat');g.fillRect(0,0,540,960);return el}
document.fonts.load('700 24px dm').catch(()=>[]).then(async()=>{await document.fonts.ready;for(let i of [7,3,1])fan.append(draw(samples[i]));samples.forEach((s,i)=>{let b=document.createElement('button');b.className='tile';b.append(draw(s));b.onclick=()=>demo(i);rail.append(b)})})
let pngUrl,renderTicket=0
function releaseImage(){
 renderTicket++
 if(pngUrl)URL.revokeObjectURL(pngUrl)
 pngUrl=null
}
function providePNG(canvas,image,link){
 releaseImage()
 let ticket=renderTicket
 link.removeAttribute('href')
 const button=link.id==='save'?$('nativeShare'):null
 if(button){button.hidden=true;button.onclick=null;$('shareStatus').textContent=''}
 canvas.toBlob(blob=>{
  if(ticket!==renderTicket||!image.isConnected)return
  image.src=link.href=blob?(pngUrl=URL.createObjectURL(blob)):canvas.toDataURL()
  if(button&&blob&&navigator.share&&navigator.canShare){
   try{
    const data={files:[new File([blob],link.download,{type:'image/png'})]}
    if(!navigator.canShare(data))return
    button.hidden=false
    button.onclick=async()=>{
     if(ticket!==renderTicket||!image.isConnected)return
     button.disabled=true
     try{await navigator.share(data)}
     catch(err){if(ticket===renderTicket&&err.name!=='AbortError')$('shareStatus').textContent='Sharing unavailable. Use Save PNG instead.'}
     finally{button.disabled=false}
    }
   }catch{}
  }
 },'image/png')
}
function stop(){clearTimeout(holdTimeout);cancelAnimationFrame(frameID);clearTimeout(timer);playing=false}
function pane(name,html){stop();releaseImage();clearBundle();modal.className='';modal.innerHTML='<div class="row between"><h2>'+name+'</h2><button aria-label="Close" class=circle onclick="modal.close()">×</button></div>'+html;if(!modal.open)modal.showModal();modal.scrollTop=0;modal.querySelector('button')?.focus({preventScroll:true})}
function reset(){storyViews=[];initialPeriod=true;currentView=null;extra={};stop();releaseImage();clearBundle();approved.clear();candidates=[];detail.clear();reportHTML="";creator=[];shared=false;reelInfo="";chatEnabled=false;worker?.terminate();records=null;files=[];owner='';pub=[];priv=[];summary=[];cards=[];mode=0;period='All dates';hiddenNames=false;picker.value=''}
modal.onclose=()=>{if(!modal.open){reset();modal.replaceChildren();if(location.hash.startsWith('#recap='))history.replaceState(null,'',location.pathname)}}
function architecture(){pane('How it works',[
['01  /  Local files','Choose a ZIP or JSON export. The browser passes your files to a background worker. No app server receives them.'],
['02  /  Archive reader','The worker opens supported JSON entries, skips media and counts chats by default unless switched off. It filters repeated files and returns event metadata.'],
['03  /  Review','Check your account and year. Content interactions and private conversations have separate rankings. Unavailable chapters are skipped.'],
['04  /  Story renderer','The same numbers feed the review and the canvas cards. Saving creates a PNG on your device. Closing clears the working session. A replay QR embeds anonymous counts in a link. Anyone with the link can replay those counts.']].map(([a,b])=>'<h3>'+a+'</h3><p>'+b+'</p>').join('')+'<button class=primary onclick="choose()">Import ZIP</button>')}
function demo(i=0){reset();real=false;cards=samples;pub='nora studio.ink dev mira sunbeam rohan lee ria grey cat pixel mali eva arun ria.art'.split(' ').map((u,j)=>['@'+u,[46,38,29,24,19,14,13,12,10,9,7,5,4,3,2][j]]);priv='Mira Nora Dev Jane Oli Rio Arun Kim Ash Leo Myra Ken Neel Sasha Avi'.split(' ').map((u,j)=>[u,156-10*j]);storyViews=pub.map(([u],j)=>[u,40-j*2]);creator=[['@studio.ink',426]];candidates=[...creator,...pub.filter(([u])=>u!=='@studio.ink')];reelInfo='2,733 recorded views in the sample export';chatEnabled=true;priv.forEach((r,k)=>r.push((42-k*2)+' days · '+(18-k)+' Reel links'))
story(i,!matchMedia('(prefers-reduced-motion: reduce)').matches)}
let elapsed=0,startedAt=0,holdTimeout,frameID,held=false
const duration=7000
function setPlay(on){
 if(playing)elapsed+=performance.now()-startedAt
 clearTimeout(timer)
 playing=on
 $('togglePlay').textContent=on?'Pause':'Play'
 $('activeProgress').style.animationPlayState=on?'running':'paused'
 if(on){startedAt=performance.now();timer=setTimeout(()=>step(1),Math.max(0,duration-elapsed))}
}
let storyViews=[],initialPeriod=true,currentView=null
const groupNames=['Content','Private','Stories','Public']
function groupList(m){return [pub,priv,storyViews,creator][m].slice(0,15)}
function pageNames(m){
 let n=groupList(m).length
 return Array.from({length:Math.ceil(n/5)},(_,i)=>i*5+1+'–'+Math.min(n,i*5+5))
}
function story(i,play=false,view=null){
 let reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 if(reduce&&!modal.classList.contains('viewer'))play=false
 stop();releaseImage();idx=i;elapsed=0;held=false;modal.className='viewer'
 let title=cards[i][0],ranking=['Inner circle','Chats','Top creator'].includes(title)
 modal.innerHTML='<div class="row between"><small>'+(shared?'Replay':real?'Recap':'Demo')+' · '+(i+1)+' / '+cards.length+'</small>'+(ranking?'<button class=jump onclick="circle()">Top 15</button>':'')+'<button id=togglePlay onclick="setPlay(!playing)">Play</button><button aria-label="Close" onclick="modal.close()">×</button></div><div class=progress>'+cards.map((_,j)=>'<i class="'+(j<i?'lit':'')+'">'+(i===j?'<b id=activeProgress></b>':'')+'</i>').join('')+'</div><div id=scene></div><div class="row between"><button aria-label="Previous chapter" '+(!i?'disabled':'')+' onclick="step(-1)">←</button><button onclick="gallery()">All cards</button><button onclick="saveCard()">Share PNG</button><button aria-label="'+(i===cards.length-1?'Finish':'Next chapter')+'" onclick="step(1)">'+(i===cards.length-1?(shared?'List':'QR'):'→')+'</button></div>'
 let inner=['Inner circle','Chats'].includes(title)
 currentView=inner?(view||{m:title==='Chats'?1:pub.length?0:priv.length?1:2,page:0}):null
 let el=draw(cards[i],!real,hiddenNames,1,reduce?1:0,null,currentView)
 $('scene').append(el)
 if(inner){
  let {m,page}=currentView;mode=m
  function controls(css,labels,selected,select){
   let box=document.createElement('div');box.className=css
   labels.forEach((label,j)=>{
    let b=document.createElement('button');b.setAttribute('aria-pressed',selected===j)
    b.setAttribute('aria-label',css==='storyTabs'?label+' ranking':'Ranks '+label)
    b.onclick=()=>select(j);box.append(b)
   })
   $('scene').append(box)
  }
  controls('storyTabs',groupNames,m,j=>story(i,false,{m:j,page:0}))
  controls('rankPages',pageNames(m),page,j=>story(i,false,{m,page:j}))
  el.setAttribute('aria-label',groupNames[m]+' ranking. '+groupList(m).slice(page*5,page*5+5).map(([u,n],k)=>(page*5+k+1)+'. '+u+' '+n).join(', '))
 }
 modal.scrollTop=0
 if(!modal.open)modal.showModal()
 $('togglePlay').focus({preventScroll:true})
 setPlay(play)
 if(!reduce){
  let start=performance.now(),last=0
  function render(t){
   if(!el.isConnected||!modal.open)return
   let p=Math.max(0,Math.min(1,(t-start)/850))
   if(t-last>30||p===1){draw(cards[i],!real,hiddenNames,1,1-(1-p)**3,el,currentView);last=t}
   if(p<1)frameID=requestAnimationFrame(render)
  }
  frameID=requestAnimationFrame(render)
 }
 let startX,wasPlaying
 el.onpointerdown=e=>{
  if(!e.isPrimary)return
  startX=e.clientX;wasPlaying=playing;held=false;el.setPointerCapture(e.pointerId)
  holdTimeout=setTimeout(()=>{held=true;setPlay(false)},220)
 }
 el.onpointerup=e=>{
  if(!e.isPrimary||startX==null)return
  clearTimeout(holdTimeout)
  let dx=e.clientX-startX;startX=null
  if(held)setPlay(wasPlaying)
  if(Math.abs(dx)>42)step(dx<0?1:-1)
  else if(!held)step(e.clientX-el.getBoundingClientRect().left<el.clientWidth*.35?-1:1)
 }
 el.onpointercancel=()=>{clearTimeout(holdTimeout);startX=null;if(held)setPlay(wasPlaying)}
 el.oncontextmenu=e=>e.preventDefault()
}
function step(n){if(idx+n>=cards.length)finish();else if(idx+n>=0)story(idx+n,playing)}
document.onkeydown=e=>{
 if(!modal.open||!modal.classList.contains('viewer'))return
 if(e.key==='ArrowRight')step(1)
 if(e.key==='ArrowLeft')step(-1)
 if(e.code==='Space'&&(e.target.tagName!=='BUTTON'||e.target.id==='togglePlay')){e.preventDefault();if(!e.repeat)setPlay(!playing)}
}
function saveCard(){
 let item=cards[idx],view=currentView
 pane('Save this card','<p>'+esc(item[0])+' · 1080 × 1920 PNG</p>'+((['Inner circle','Chats','Top creator','Saved','Receipt','Digital memories'].includes(item[0]))&&!shared?'<label><input id=hide type=checkbox checked> Hide names</label>':'')+'<div id=preview style="width:min(190px,38vh);margin:16px auto"></div><div class=row><button onclick="story(idx,false,currentView)">Back</button><a class="btn primary" id=save>Save PNG</a><button id=nativeShare hidden>Share…</button></div><div role=status id=shareStatus></div><p>On mobile, you can also hold the image to save it.</p>')
 let update=()=>{
 let image=new Image();let png=draw(item,!real,$('hide')?.checked??true,2,1,null,view);image.style='display:block;width:100%;border-radius:14px';image.alt=item[0]+' export preview'
 $('preview').replaceChildren(image);providePNG(png,image,$('save'));$('save').download='afterglow-'+(idx+1)+(view?'-'+groupNames[view.m]+'-'+(view.page+1):'')+'.png'
 }
 update();if($('hide'))$('hide').onchange=update
}
function circle(){pane('Inner circle','<div class="row actions"><button onclick="story(idx,false,currentView)">← Story</button><button onclick="gallery()">Gallery</button></div><div id=ranks></div>');ranks(currentView?.m??(cards[idx]?.[0]==='Top creator'?3:0))}
function ranks(m){
 mode=m
 if(currentView&&currentView.m!==m)currentView={m,page:0}
 const list=groupList(m)
 const caption=['Likes and story reactions score 1 point, saves 2 and comments 3. Includes all account types. See Public for confirmed public creators.','One-to-one messages sent and received. Groups and requests are excluded. Matched by participant, with the chat title as fallback.','Recorded story views by creator. Repeated views count. Views earn no interaction points.','Only accounts marked public in the export or confirmed by you. Each interaction counts once. Private flags take priority.'][m]
 $('ranks').innerHTML='<div class=rankTabs>'+groupNames.map((t,j)=>'<button aria-pressed="'+(j===m)+'" class="'+(j===m?'primary':'')+'" onclick="ranks('+j+')">'+t+'</button>').join('')+'</div><p><b>Top 15 · '+['Points','Chats','Story views','Public creators'][m]+'</b><br>'+caption+(shared?' Names are hidden in this replay.':'')+'</p>'+ (list.length?list.map(([a,b,info],j)=>{
 let breakdown=m===2?null:detail.get(a.toLowerCase()),sub=m===1?info||'':breakdown?Object.entries(breakdown).map(([key,num])=>num+' '+(num===1?key.toLowerCase().replace(/s$/,''):key.toLowerCase())).join(' · '):''
 return '<div class=rank style="animation-delay:'+j*22+'ms"><span>'+String(j+1).padStart(2,'0')+'</span><b>'+esc(a)+(sub?'<span class=sub>'+esc(sub)+'</span>':'')+'<i style="width:'+100*b/list[0][1]+'%"></i></b><strong>'+fmt(b)+[' pts',' msgs',' views',' actions'][m]+'</strong></div>'}).join(''):'<p class=warn>'+(m===1&&!chatEnabled&&!shared?'Enable private message counts when importing to see this list.':m===3?'No confirmed public creators.':'No matching records with a known recipient.')+'</p>')+(list.length&&list.length<15?'<p>Only '+list.length+' identifiable '+(list.length===1?'result':'results')+' in this selection.</p>':'')
}
function insights(){return '<div class=stat><small>Reels watched · all imported dates</small><b>'+esc(reelInfo)+'</b><p>Repeat views count. The export may cover only part of your history.</p></div><div class=stat><small>Top public creator · '+esc(period)+'</small><b>'+(creator.length?esc(creator[0][0])+' · '+fmt(creator[0][1]):'No confirmed public creator')+'</b><p>Likes, saves, comments and story reactions. Chats and unconfirmed accounts are excluded.</p>'+(real&&!shared&&candidates.length?'<button class=mini onclick="pickCreators()">Review '+candidates.length+' accounts ↗</button>':'')+'</div>'+reportHTML}
function gallery(){pane(shared?'Shared recap':real?'Your recap':'Demo recap','<div class=row style="margin-top:20px"><button class=primary onclick="story(0,true)">Replay</button>'+(shared?'':real?'<button onclick="review()">Review import</button>':'<button onclick="choose()">Import ZIP</button>')+(shared?'':'<button onclick="finish()">Replay QR</button>')+'</div>'+insights()+'<h3>Inner circle</h3><div id=ranks></div><h3>All chapters</h3><button class=mini style="margin-bottom:15px" onclick="exportCards()">Save selected cards ↓</button><div id=grid style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px"></div>');ranks(mode);cards.forEach((s,i)=>{let b=document.createElement('button');b.style='padding:0;border-radius:10px;overflow:hidden';b.append(draw(s,!real));b.onclick=()=>story(i);$('grid').append(b)})}
function choose(){picker.value="";picker.click()}
picker.onchange=()=>{if(picker.files.length)select([...picker.files])}
zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};zone.ondragleave=()=>zone.classList.remove('over');zone.ondrop=e=>{e.preventDefault();zone.ondragleave();select([...e.dataTransfer.files])}
function select(f,chats=true){
 reset();files=f;real=true;analyze(chats)
}
function addParts(){let f=document.createElement('input');f.type='file';f.multiple=true;f.accept='.zip,.json';f.onchange=()=>select([...files,...f.files],chatEnabled);f.click()}
function chatSwitch(){return '<label class="switcher">Private chats <input type="checkbox" role="switch" '+(chatEnabled?'checked':'')+' onchange="analyze(this.checked)"><b>'+(chatEnabled?'On':'Off')+'</b></label>'}
function analyze(chats){
worker?.terminate();records=null;chatEnabled=chats;mode=0;priv=[];cards=[];pub=[];extra={}
pane('Reading export','<div class="develop"><div class="orbits" aria-hidden="true"><i></i><i></i><i></i><i></i></div><section>Developing your activity<div class="digits"><strong id=pct>0</strong>%</div><div id=orb role=progressbar aria-label="Local processing" aria-valuemin=0 aria-valuemax=100></div><p id=statusText role=status>Checking files…</p><p>Everything happens on this device. Photos and videos stay unopened. '+(chats?'Chat names and activity are counted locally.':'Message files are skipped.')+'</p>'+chatSwitch()+'<button onclick="modal.close()">Cancel</button></section></div>')
modal.className='loading'
let w
try{
 const source=URL.createObjectURL(new Blob(['('+runReader.toString()+')()'],{type:'text/javascript'}))
 try{w=worker=new Worker(source)}finally{URL.revokeObjectURL(source)}
}catch{return fail('The local reader could not start. Reload in Safari or Chrome.')}
let start=performance.now(),goal=0,shown=0
function progress(n,msg){goal=n;$('statusText').textContent=msg}
function tick(t){
 if(worker!==w||!modal.open||!$('orb'))return
 shown=Math.min(goal,Math.floor((t-start)/17))
 $('orb').style.setProperty('--v',shown+'%');$('orb').setAttribute('aria-valuenow',shown);$('pct').textContent=shown
 if(shown===100)setTimeout(()=>{if(worker===w&&modal.open&&records)review()},300)
 else requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
w.onerror=()=>fail('Could not read this export. Try a smaller JSON archive.')
w.onmessage=({data:d})=>{
 if(worker!==w||!modal.open)return
 if(d.progress){progress(d.percent,d.progress);return}
 w.terminate()
 if(d.error||!d.events.length)return fail(d.error||'No supported data found. Use a JSON export and check the categories in the guide.')
 records=d;owner=d.owner||'';progress(100,'Ready · '+fmt(d.events.length)+' records')

}
w.postMessage({files,chats})
}
function fail(msg){pane('Check your export','<p>'+esc(msg)+'</p><button onclick="choose()">Try another file</button>')}
let extra={},approved=new Set(),candidates=[],detail=new Map(),zoneId=Intl.DateTimeFormat().resolvedOptions().timeZone,reportHTML=''
function pickCreators(){
 let selected=new Set(approved)
 pane('Public creators','<p>These accounts received your content interactions. Accounts marked private are excluded. Accounts marked public in the export qualify automatically. Select only accounts you know are public.</p><input id=publicSearch type=search placeholder="Find a username" aria-label="Find a username"><div id=confirmList></div><div class="row controls"><button onclick="review()">Cancel</button><button id=apply class=primary>Apply</button></div>')
 function refresh(){
 let list=$('confirmList');list.replaceChildren()
 for(let [u,count] of candidates.filter(([u])=>u.toLowerCase().includes($('publicSearch').value.trim().toLowerCase()))){
 let item=document.createElement('label');item.innerHTML='<input type=checkbox>'+esc(u)+'<strong>'+fmt(count)+'</strong>';let box=item.firstChild;box.checked=selected.has(u.toLowerCase());box.onchange=()=>{if(box.checked)selected.add(u.toLowerCase());else selected.delete(u.toLowerCase());update()};list.append(item)
 }
 if(!list.children.length)list.textContent='No matching accounts.'
 }
 function update(){$('apply').textContent='Apply · '+selected.size}
 $('publicSearch').oninput=refresh;$('apply').onclick=()=>{approved=selected;review()};refresh();update()
}
function stats(dates,views){
 let days=[...new Set(dates.map(d=>Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())))].sort((a,b)=>a-b),best=0,run=0
 days.forEach((x,i)=>{run=x-days[i-1]===86400000?run+1:1;best=Math.max(run,best)})
 let months=new Map()
 for(let d of dates){let k=d.toLocaleDateString('en',{month:'short',year:'numeric',timeZone:'UTC'});months.set(k,1+(months.get(k)||0))}
 let top=[...months.entries()].sort((a,b)=>b[1]-a[1])[0]
 let times=views.map(x=>x[1]).filter(Boolean).sort((a,b)=>a-b),sessions=times.length?1:0,span=0,longest=0,duration=0
 for(let i=1;i<times.length;i++){let gap=times[i]-times[i-1];if(gap>=600000){sessions++;duration=0}else{span+=gap;duration+=gap;longest=Math.max(longest,duration)}}
 reportHTML=(top?'<div class=stat><small>Activity rhythm</small><b>'+days.length+' active days · '+best+' day streak</b><p>Busiest month · '+top[0]+' with '+fmt(top[1])+' content actions</p></div>':'')+(times.length?'<div class=stat><small>Estimated viewing sessions</small><b>'+sessions+(sessions===1?' session':' sessions')+' · '+Math.round(span/60000)+' min</b><p>Longest span · '+Math.round(longest/60000)+' min. Gaps under ten minutes between recorded video views count toward this estimate. Actual screen time is unknown.</p></div>':'')
 if(days.length){
 let byDate=new Map()
 for(let d of dates){let key=d.toISOString().slice(0,10);byDate.set(key,(byDate.get(key)||0)+1)}
 let max=Math.max(...byDate.values())
 reportHTML+='<details><summary>Activity by day</summary><p>Each square represents one day. Brighter days have more recorded actions. Grey means there are no records for that day.</p><div class=calendar>'
 for(let day=Math.max(days[0],days.at(-1)-365*86400000);day<=days.at(-1);day+=86400000){
 let key=new Date(day).toISOString().slice(0,10),count=byDate.get(key)||0
 reportHTML+='<i title="'+key+' · '+count+'" style="background:'+(count?'rgba(245,182,158,'+(.25+.75*Math.sqrt(count/max))+')':'#333039')+'"></i>'
 }
 reportHTML+='</div><p>Last 366 days of the observed range, or fewer. Full daily totals below.</p><div style="max-height:180px;overflow:auto">'+Array.from(byDate).sort().reverse().map(([k,v])=>'<div class=line>'+k+'<b>'+v+'</b></div>').join('')+'</div></details>'
 }
 return {sessions,span,best}
}

function localStamp(ts){
 let parts=clock.formatToParts(ts),v=Object.fromEntries(parts.map(x=>[x.type,x.value]))
 return new Date(Date.UTC(+v.year,+v.month-1,+v.day,+v.hour))
}
let clock
function review(){
 clock=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23',timeZone:zoneId})
 let years=[...new Set(records.events.filter(e=>e[1]).map(e=>localStamp(e[1]).getUTCFullYear()))].sort()
 if(initialPeriod){period=years.includes(new Date().getFullYear())?String(new Date().getFullYear()):'All dates';initialPeriod=false}
 if(period!=='All dates'&&!years.includes(+period))period='All dates'
 let zones=[...new Set([zoneId,'Asia/Kolkata','UTC',...(Intl.supportedValuesOf?.('timeZone')||[])])]
 pane('Here’s what we found','<div class=files>'+files.map((f,i)=>'<div class=line><span>'+esc(f.name)+'</span>'+(files.length>1?'<button onclick="select(files.filter((_,j)=>j!=='+i+'),chatEnabled)">Remove</button>':'')+'</div>').join('')+'<div class=row><button class=mini onclick="addParts()">+ Add part</button><button class=mini onclick="choose()">Replace</button></div></div>'+chatSwitch()+'<p>Chat names stay local. Replay links include anonymous counts. Turn off to skip chat files.</p><p>'+records.read+' files read · '+records.dup+' duplicates · '+records.ignored+' outside scope · '+records.skip+' skipped</p><details><summary>View source files</summary>'+records.manifest.map(([file,num])=>'<div class=line>'+esc(file)+'<b>'+num+'</b></div>').join('')+'<p>Profile metadata sets your account. Chat file names are hidden. Comments include posts and story comments. Skipped files can include unreadable or oversized JSON. Off-topic files, requests and disabled chats are outside scope.</p></details><div class=row><label>Account<br><input id=account placeholder="@username" value="'+esc(owner)+'" size=16></label><label>Period<br><select id=year>'+['All dates',...years].map(y=>'<option '+(period==y?'selected':'')+'>'+y+'</option>').join('')+'</select></label></div><label>Time zone &nbsp;<select id=tz>'+zones.map(z=>'<option>'+esc(z)+'</option>').join('')+'</select></label><div id=totals></div><h3>Inner circle</h3><div id=ranks></div><button class=plain onclick="modal.close()">Clear session</button><div class="row controls"><button onclick="gallery()">Gallery</button><button class=primary onclick="story(0,true)">Play recap ↗</button></div>')
 $('tz').onchange=()=>{zoneId=$('tz').value;review()};$('account').onchange=$('year').onchange=calc;calc()
}
function calc(){
owner=$('account').value.trim().replace(/^@/,'');period=$('year').value;let e=records.events.filter(a=>period==='All dates'||a[1]&&localStamp(a[1]).getUTCFullYear()==period),types=['Likes','Comments','Saves','Story reactions','Comment likes'],a=e.filter(x=>types.includes(x[0])),count=t=>e.filter(x=>x[0]===t).length
summary=types.filter(t=>count(t)).map(t=>[t,count(t)])
let rank=(rows,w)=>{let m=new Map;for(let [t,d,u,thread] of rows){if(!u||w&&u.toLowerCase()==='@'+owner.toLowerCase())continue;let key=w?u.toLowerCase():thread||u,v=m.get(key)||[u,0];v[1]++;m.set(key,v)}return [...m.values()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
let actions=a.filter(x=>x[0]!=='Comment likes')
let blocked=new Set(records.events.filter(x=>x[2]&&x[4]==='private').map(x=>x[2].toLowerCase()))
candidates=rank(actions,true).filter(([u])=>!blocked.has(u.toLowerCase()))
const confirmed=new Set([...approved,...actions.filter(x=>x[2]&&x[4]==='public').map(x=>x[2].toLowerCase())])
creator=candidates.filter(([u])=>confirmed.has(u.toLowerCase()))
let dates=a.filter(x=>x[1]).map(x=>localStamp(x[1])),metrics=stats(dates,e.filter(x=>['Reels','Video views'].includes(x[0])))

let reels=records.events.filter(x=>x[0]==='Reels'),times=reels.map(x=>x[1]).filter(Boolean).sort((a,b)=>a-b)
reelInfo=reels.length?fmt(reels.length)+' recorded views':'Unavailable'
if(times.length)reelInfo+=' · '+[times[0],times.at(-1)].map(t=>new Date(t).toLocaleDateString('en-GB',{timeZone:zoneId})).join(' – ')
priv=rank(e.filter(x=>x[0]==='Messages'),false)
detail.clear()
for(let [t,d,u] of actions){if(!u)continue;let key=u.toLowerCase(),tot=detail.get(key)||{};tot[t]=(tot[t]||0)+1;detail.set(key,tot)}
storyViews=rank(e.filter(x=>x[0]==='Story views'),true)
extra=analyzeDetails(e,a,count)
if(extra.sessions)reportHTML+='<div class=stat><small>Time on Instagram · estimate</small><b>'+fmt(extra.minutes)+' min · '+fmt(extra.sessions)+' sessions</b><p>Includes timestamped activity, views and identifiable outgoing chats. Excludes received messages and follower notifications. A gap of 10 minutes starts a new session. This is not measured screen time.</p></div>'
pub=rank(actions,true).map(([u])=>[u,Object.entries(detail.get(u.toLowerCase())).reduce((n,[k,v])=>n+v*(k==='Comments'?3:k==='Saves'?2:1),0)]).sort((a,b)=>b[1]-a[1])
priv=extra.chats
let missing=['Likes','Comment likes','Comments','Saves','Story reactions','Followers','Following','Reels','Search records'].filter(t=>!count(t))
let observed=e.map(x=>x[1]).filter(Boolean).sort((a,b)=>a-b)
let coverage=observed.length?'<p>Observed records · '+[observed[0],observed.at(-1)].map(t=>new Date(t).toLocaleDateString('en-GB',{timeZone:zoneId})).join(' – ')+'</p>':''
if(missing.length)coverage+='<details><summary>'+missing.length+' categories without matching records</summary><p>'+missing.join(' · ')+'</p><p>Check the date range or add missing parts of the same export. A missing category does not prove zero activity.</p></details>'
$('totals').innerHTML=coverage+'<h3>Found in your export</h3>'+[...summary,['Content interactions',a.length],...['Published stories','Reposts','Search records','Poll records','Reels','Post views','Story views','Messages','Group messages','Followers','Following','Video views'].filter(t=>count(t)).map(t=>[t,count(t)])].map(([t,n])=>'<div class=line>'+t+'<b>'+fmt(n)+'</b></div>').join('')+'<p>'+a.filter(x=>!x[2]).length+' actions without a known recipient. Search text is discarded. Views and publishing are separate from interactions.</p>'+insights();ranks(mode)
cards=[['Cover',period==='All dates'?'Recap':period,'Your Instagram story',0]]
let add=(k,v,l)=>cards.push([samples.find(x=>x[3]===k)[0],v,l,k])
if(a.length)add(1,a.length,'content interactions')
if(dates.length)add(2,new Set(dates.map(d=>d.toUTCString().slice(0,16))).size,'active days')
if(pub.length||priv.length||storyViews.length)add(3,pub[0]?.[0]||'Private chats',fmt(pub[0]?.[1]||0)+' interaction points')
if(priv.length)cards.push(['Chats',count('Messages'),'one-to-one messages',8])
if(creator.length)cards.push(['Top creator',creator[0][0],fmt(creator[0][1])+' interactions',3])
if(count('Reels'))add(7,count('Reels'),'recorded Reel views')
if(reels.length&&period!=='All dates')cards.push(['All dates',reels.length,'Reel views in full export',7])
if(count('Saves'))add(4,count('Saves'),'posts saved')
if(dates.length){let hours=Array(24).fill(0);dates.forEach(d=>hours[d.getUTCHours()]++);if(dates.length>=30&&hours.slice(0,5).reduce((x,y)=>x+y)/dates.length>=.4)add(5,'Night owl','40%+ from midnight to 5 AM');add(6,hours.indexOf(Math.max(...hours))+':00','peak hour • earliest if tied')}
if(metrics.best)cards.push(['Streak',metrics.best,'consecutive active days',4])
if(metrics.sessions)cards.push(['Sessions',metrics.sessions,'estimated viewing sessions',8])
if(metrics.span)cards.push(['View span',Math.round(metrics.span/60000),'estimated minutes between views',9])
if(count('Story views'))cards.push(['Stories',count('Story views'),'recorded story views',2])
if(count('Post views'))cards.push(['Posts',count('Post views'),'recorded post views',4])
if(count('Video views'))cards.push(['Videos',count('Video views'),'recorded video views',7])
if(count('Followers'))add(10,count('Followers'),'follower records')
if(count('Following'))add(10,count('Following'),'following records')

for(let [kind,title,label,k] of [['Published stories','Published','stories published',4],['Reposts','Reposts','reposts in your export',1],['Search records','Searches','recent search records',10],['Poll records','Polls','story poll records',5]])if(count(kind))cards.push([title,count(kind),label,k])
if(a.length)cards.push(['Personality',extra.percent,'percent of interactions',5])
if(extra.sessions)cards.push(['Time on Instagram',extra.minutes,'estimated minutes',9])
if(extra.mem.length)cards.push(['Digital memories',extra.days,'active content days',4])
if(a.length)add(11,a.length,'content interactions')
}
const titles=['Cover','Interactions','Activity','Inner circle','Top creator','Saved','After hours','Peak hour','Reels','All dates','Videos','Connections','Chats','Receipt','Streak','Sessions','View span','Stories','Posts','Published','Reposts','Searches','Polls','Personality','Time on Instagram','Digital memories']
function replayCode(){
if(!real)return 'demo'
const nums=list=>list.slice(0,15).map(x=>x[1])
let packet=[period==='All dates'?0:Number(period),cards.map(([t,v,l,k])=>[titles.indexOf(t),k===3?0:v,t==='Connections'&&l.startsWith('following')?1:0]),nums(pub),nums(priv),creator[0]?.[1]||0,records.events.filter(x=>x[0]==='Reels').length,summary.map(([a,v])=>[['Likes','Comments','Saves','Story reactions','Comment likes'].indexOf(a),v]),nums(storyViews),[extra.sessions,extra.days,extra.longest,extra.byMonth,extra.persona,extra.hour,extra.month,extra.timeDays],2,nums(extra.saved.slice(0,3)),extra.saveMonth,pub.slice(0,15).map(([u])=>['Likes','Comments','Saves','Story reactions'].map(k=>detail.get(u.toLowerCase())?.[k]||0)),nums(creator)]
return btoa(JSON.stringify(packet)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function restore(code){
if(code==='demo'){demo();gallery();return}
if(code.length>2000)throw Error()
let [year,rows,p,q,c,r,lines,content=[],facts=[],version=1,saved=[],saveMonth=null,counts=[],publicCounts=[]]=JSON.parse(atob(code.replaceAll('-','+').replaceAll('_','/')))
let number=x=>{if(!Number.isSafeInteger(x)||x<0||x>1e10)throw Error();return x}
period=year?String(number(year)):'All dates'
let anonymous=(a,t)=>a.slice(0,15).map((v,i)=>[t+' '+(i+1),number(v)])
storyViews=version===2?anonymous(content,'Account'):[];pub=anonymous(p,'Creator');priv=anonymous(q,'Chat');creator=publicCounts.length?anonymous(publicCounts,'Public creator'):c?[['Hidden',number(c)]]:[]
reelInfo=r?fmt(number(r))+' recorded views':'Unavailable'
summary=lines.slice(0,5).map(([id,v])=>[['Likes','Comments','Saves','Story reactions','Comment likes'][number(id)],number(v)])
let labels=['Your Instagram story','content interactions','active days',(pub[0]?.[1]||0)+' interaction points',c+' interactions','posts saved','40%+ from midnight to 5 AM','peak hour • earliest if tied','recorded Reel views','Reel views in full export','recorded video views','follower records','one-to-one messages','content interactions','consecutive active days','estimated viewing sessions','estimated minutes between views','recorded story views','recorded post views','stories published','reposts in your export','recent search records','story poll records','percent of interactions','estimated minutes','active content days']
cards=rows.slice(0,32).map(([i,v,f])=>{
if(number(i)>=titles.length)throw Error()
if([0,6,7].includes(i)){if(typeof v!=='string'||!/^(Recap|Night owl|[0-9]{1,5}(:00)?)$/.test(v))throw Error()}else number(v)
return [titles[i],v,i===11&&f?'following records':labels[i],[0,1,2,3,3,4,5,6,7,7,7,10,8,11,4,8,9,2,4,4,1,10,5,5,9,4][i]]})
if(!cards.length)throw Error()
extra=facts.length?{sessions:number(facts[0]),days:number(facts[1]),longest:number(facts[2]),byMonth:facts[3].slice(0,12).map(number),persona:number(facts[4]),hour:number(facts[5]),month:number(facts[6]),timeDays:number(facts[7]),minutes:cards.find(x=>x[0]==='Time on Instagram')?.[1],percent:cards.find(x=>x[0]==='Personality')?.[1]}:{}
extra.saved=anonymous(saved,'Account');extra.saveMonth=saveMonth==null?null:number(saveMonth)
counts.slice(0,pub.length).forEach((row,i)=>detail.set(pub[i][0].toLowerCase(),Object.fromEntries(['Likes','Comments','Saves','Story reactions'].map((k,j)=>[k,number(row[j])]).filter(x=>x[1]))))
shared=true;real=true;gallery()
}
function poster(qr){
 let canvas=document.createElement('canvas'),n=qr.getModuleCount()
 canvas.width=1080;canvas.height=1400;canvas.setAttribute('aria-label','QR code for the complete recap')
 let g=canvas.getContext('2d'),gradient=g.createLinearGradient(0,0,1080,1400)
 gradient.addColorStop(0,'#b2bfff');gradient.addColorStop(.47,'#efd6ff');gradient.addColorStop(1,'#ff946c')
 g.fillStyle=gradient;g.fillRect(0,0,1080,1400);g.fillStyle='#141219';g.font='700 44px dm';g.fillText('✳ Afterglow',65,94);g.textAlign='right';g.fillText(real?'REPLAY':'DEMO',1015,94)
 g.textAlign='center';g.font='700 106px dm';g.fillText('Scan my recap',540,227,950)
 let s=Math.floor(960/(n+8)),x0=Math.floor((1080-n*s)/2),y0=Math.floor(775-n*s/2)
 g.fillStyle='#fff';g.beginPath();g.roundRect(54,289,972,972,52);g.fill();g.fillStyle='#11101a'
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))g.fillRect(x0+x*s,y0+y*s,s,s)
 g.font='700 37px dm';g.fillText('✦   '+cards.length+' CHAPTERS    /    PRESS PLAY   ✦',540,1349)
 return canvas
}
function finish(){
if(shared)return gallery()
let url=location.origin+location.pathname+'#recap='+replayCode()
pane('Pass it on ✳','<div class=qrBox><p>Scan to open all '+cards.length+' animated chapters and the ranking lists. Choose Replay to watch from the beginning.</p><div id=qr></div><p>'+(real?'Shares activity totals, time estimates and anonymous rankings, including any enabled chat counts. Names, exact milestones, messages and files stay private.':'This QR opens the sample recap.')+' Anyone with the link can view these totals. On mobile, you can also hold the image to save it.</p><div class=row><a class="primary btn" download="afterglow-replay.png" id=downloadQR>Save QR</a><button id=copyQR>Copy link</button><a class=btn id=viewReplay target=_blank rel=noopener>Open replay ↗</a><button onclick="gallery()">All chapters</button></div></div>')
$('viewReplay').href=url
let qr=new QR(0,0);try{qr.addData(url);qr.make()}catch{$('qr').textContent='QR unavailable. Copy this replay link instead.';$('downloadQR').hidden=true;let input=document.createElement('input');input.value=url;$('qr').append(input);$('copyQR').onclick=()=>input.select();return}
let canvas=poster(qr)
let image=new Image();image.alt='Scan to replay your animated recap';$('qr').append(image)
providePNG(canvas,image,$('downloadQR'));$('viewReplay').href=url
$('copyQR').onclick=async()=>{try{await navigator.clipboard.writeText(url);$('copyQR').textContent='Copied'}catch{let input=document.createElement('input');input.value=url;$('qr').append(input);input.select()}}
}
function openReplay(){if(location.hash.startsWith('#recap=')){reset();try{restore(location.hash.slice(7))}catch{reset();pane('Incomplete link','<p>Scan the full code or ask for a new replay link.</p>')}}}
document.fonts.load('700 24px dm').catch(()=>[]).then(openReplay);window.addEventListener('hashchange',openReplay)

document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&modal.open)setPlay(false)})

function analyzeDetails(e,a,count){
 let threads=new Map(),saveMap=new Map(),sm=Array(12).fill(0),months=sm.slice(),hours=Array(24).fill(0),daily=new Map(),byMonth=sm.slice(),active=new Set()
 let last=0,span=0,longest=0,sessions=0,run=0,first,latest,follow,save
 let sorted=e.filter(x=>x[1]&&!['Followers','Group messages'].includes(x[0])).sort((a,b)=>a[1]-b[1])
 let actions=new Set(a)
 for(let row of sorted){
 let [k,t,u,key,_,sent,reel]=row
 if(k==='Messages'&&sent!==true)continue
 let d=localStamp(t),day=d.toISOString().slice(0,10),month=d.getUTCMonth()
 active.add(day)
 if(!last||t-last>=600000){sessions++;run=0}else{span+=t-last;run+=t-last;longest=Math.max(longest,run);byMonth[month]+=t-last}
 last=t
 if(k==='Following')follow??=row
 if(!actions.has(row))continue
 first??=row;latest=row;daily.set(day,(daily.get(day)||0)+1);months[month]++;hours[d.getUTCHours()]++
 if(k==='Saves'){save??=row;sm[month]++}
 }
 for(let [k,t,u,key,_,sent,reel] of e){
 if(k==='Saves'&&u)saveMap.set(u,(saveMap.get(u)||0)+1)
 if(k!=='Messages')continue
 let v=threads.get(key)||{name:u,n:0,days:new Set(),reels:0,out:0,known:true}
 v.n++;v.days.add(localStamp(t).toISOString().slice(0,10));if(reel)v.reels++;if(sent==null)v.known=false;else if(sent)v.out++
 threads.set(key,v)
 }
 let chats=[...threads.values()].map(v=>[v.name,v.n,[v.days.size+(v.days.size===1?' day':' days'),v.reels?v.reels+' Reel links':'',v.known?Math.round(100*v.out/v.n)+'% from you':''].filter(Boolean).join(' · ')]).sort((a,b)=>b[1]-a[1])
 let best=arr=>arr.indexOf(Math.max(...arr)),scores=[count('Comments')+count('Story reactions'),count('Saves'),count('Likes')+count('Comment likes')],persona=best(scores)
 let mem=[],entry=(label,r)=>{if(r)mem.push([label+' · '+new Date(r[1]).toLocaleDateString('en-GB',{timeZone:zoneId,dateStyle:'medium'}),r[0],r[2]])}
 entry('First action',first);entry('First follow',follow)
 if(daily.size){let [day,num]=[...daily].sort((a,b)=>b[1]-a[1])[0];mem.push(['Biggest day · '+day,fmt(num)+' content actions',''])}
 entry('Oldest save',save);entry('Latest action',latest)
 return {chats,mem,days:daily.size,timeDays:active.size,percent:Math.round(100*scores[persona]/(a.length||1)),persona,sessions,minutes:Math.round(span/60000),longest:Math.round(longest/60000),byMonth:byMonth.map(Math.round),hour:best(hours),month:best(months),saved:[...saveMap].sort((a,b)=>b[1]-a[1]),saveMonth:save?best(sm):null,old:save&&new Date(save[1]).toLocaleDateString('en-GB',{timeZone:zoneId})}
}
function paint(g,title,p,hide,view){
 let theme={'Inner circle':'#3334fa',Chats:'#3334fa',Saved:'#ffd16e',Personality:'#ffb1dd','Digital memories':'#f6d9ba','Time on Instagram':'#ffb38d',Receipt:'#402456'}
 if(!theme[title]||!extra.byMonth&&!['Inner circle','Chats'].includes(title))return false
 let chat=title==='Chats',blue=chat||title==='Inner circle',ink=blue?'#fff3db':'#251720',accent=blue?'#ffda72':'#a63914',x=extra
 g.save()
 function rect(a,b,w,h,c,r=0){g.fillStyle=c;g.beginPath();g.roundRect(a,b,w,h,r);g.fill()}
 function txt(v,y,z=24,a=40,c=ink,w=460,b=700){g.fillStyle=c;g.font=b+' '+z+'px dm';g.fillText(String(v),a,y,w)}
 function rule(y){rect(40,y,460,1,blue?'#ffffff40':'#24131c30')}
 let sets=['Social Butterfly','Collector','Heart Giver'],months='January February March April May June July August September October November December'.split(' ')
 rect(0,0,540,960,theme[title])
 g.save();g.translate(490,140);g.rotate(p*.6);g.globalAlpha=.14;g.strokeStyle=ink
 if(['Personality','Saved'].includes(title)){for(let n=0;n<26;n++){g.rotate(Math.PI/13);rect(100,0,355,12,ink,6)}}
 else for(let i=1;i<6;i++){g.lineWidth=2;g.beginPath();g.arc(0,0,i*85,p+i,5.9+p+i);g.stroke()}
 g.restore()
 txt(blue?'Inner circle':title,66,19,40,title==='Receipt'?'white':ink,300)
 g.textAlign='right';txt(period,66,19,500,title==='Receipt'?'white':ink,150);g.textAlign='left'
 g.translate(0,30*(1-p));g.globalAlpha=.15+.85*p
 if(blue){
 txt('Your inner',151,63);txt('circle.',213,62,40,accent,400,400)
 let m=view?.m??(chat?1:0),page=view?.page||0,offset=page*5
 chat=m===1
 rect(40,242,460,72,'#ffffff23',36);rect(42+m*115,246,111,64,accent,32)
 g.textAlign='center'
 groupNames.forEach((label,j)=>{let c=j===m?'#241720':ink;txt(label,274,21,97.5+j*115,c,108);txt(['points','chats','views','actions'][j],296,16,97.5+j*115,c,108,400)})
 g.textAlign='left'
 let list=groupList(m),total=[pub,priv,storyViews,creator][m].length
 txt(['Interaction points','Direct conversations','Story views','Confirmed public creators'][m],357,21)
 g.textAlign='right';txt('Top '+list.length,357,20,500,ink,115);g.textAlign='left'
 if(!list.length)txt(chat&&!chatEnabled&&!shared?'Chats are off · enable in Review import':m===3?'No confirmed public creators':'No matching records',480,24)
 list.slice(offset,offset+5).forEach(([u,n,sub],i)=>{
 let rank=offset+i+1,y=411+i*82,c=rank===1?accent:ink
 rule(y-34);txt(rank,y,29,40,c,42);txt(hide?(chat?'Chat ':'Account ')+rank:u,y,28,94,c,405)
 let info=m===3?fmt(n)+(n===1?' action':' actions'):chat?fmt(n)+(n===1?' message':' messages')+(sub?' · '+sub:''):fmt(n)+(m===2?(n===1?' view':' views'):' pts')+Object.entries(m===2?{}:detail.get(u.toLowerCase())||{}).map(([k,v])=>' · '+v+' '+(v===1?k.toLowerCase().replace(/s$/,''):k.toLowerCase())).join('')
 txt(info,y+27,18,94,ink,404,400);rect(94,y+38,400*n/Math.max(1,list[0][1])*p,3,accent)
 })
 let pages=pageNames(m)
 g.textAlign='center'
 pages.forEach((label,j)=>{let width=460/pages.length,left=40+j*width;rect(left+3,793,width-6,62,j===page?accent:'#ffffff26',31);txt(label,832,23,left+width/2,j===page?'#201527':ink,width-12)})
 g.textAlign='left'
 txt(!real?'SAMPLE DATA  /  DEMO':chat?'One-to-one only · both directions':m===2?'Views are separate from story reactions':m===3?'Each interaction counts once':'Like or reaction 1 · save 2 · comment 3',891,17)
 }else if(title==='Saved'){
 txt('You saved',188,34);txt(fmt(Math.round(cards.find(a=>a[0]==='Saved')[1]*p)),383,185);txt('posts for later.',453,55,40,ink,460,400)
 if(x.saveMonth!=null)txt('Most saves in '+months[x.saveMonth],517,24)
 if(x.saved?.length){txt('Most saved from',606,21);x.saved.slice(0,3).forEach(([u,n],i)=>{rule(627+i*58);txt(hide?'Account '+(i+1):u,666+i*58,22,40,ink,335);txt(fmt(n)+' saves',666+i*58,19,398,ink,100)})}
 if(x.old)txt('Oldest save · '+x.old,851,23)
 }else if(title==='Personality'){
 txt('You’re the',264,62,40,ink,450,400);sets[x.persona]?.split(' ').forEach((v,i)=>txt(v,398+i*112,112))
 rect(40,641,460,175,'#28112715',26);txt('Why this fits',690,24,64)
 txt(x.percent+'% of your interactions were',740,23,64,ink,412,400);txt(['comments or story reactions.','saves.','post or comment likes.'][x.persona],775,23,64,ink,414)
 txt('Just for fun · based on your biggest category',860,18)
 }else if(title==='Digital memories'){
 txt('The bits',206,86);txt('in between.',300,82,40,accent,460,400)
 if(shared){txt(x.days+' active content days',520,35);txt('Personal milestones stay on your device.',604,22)}
 else x.mem.forEach(([k,t,u],i)=>{let y=386+i*105;rect(40,y-12,12,12,accent,6);txt(k,y,19,72,accent,425);txt(t+(u&&!hide?' · '+u:''),y+40,24,72,ink,425)})
 }else if(title==='Time on Instagram'){
 txt('Estimated activity',191,46,40,ink,460,400);txt(fmt(Math.round(x.minutes*p))+' min',304,99)
 txt(fmt(x.sessions)+' sessions across '+x.timeDays+' days',365,25)
 x.byMonth.forEach((n,i)=>{let h=n/Math.max(1,...x.byMonth)*125*p;rect(40+i*39,550-h,32,Math.max(2,h),n&&n===Math.max(...x.byMonth)?ink:'#27121242',3);txt(months[i][0],579,17,48+i*39)})
 txt(Math.round(x.minutes/x.timeDays)+' min / active day',650,23,40,ink,215);txt(x.longest+' min longest',650,23,281,ink,216)
 rect(40,712,460,140,'#32131113',22)
 ;['A 10-minute gap starts a new session.','Only time between tracked actions counts.','This estimate can differ from screen time.'].forEach((v,i)=>txt(v,753+32*i,19,58,ink,423,400))
 }else{
 rect(32,99,476,767,'#fff9ee',12);txt('Your receipt',192,63,58,ink,422);txt(x.days+' content days',234,22,58)
 let data=[...summary,['Public creator',creator.length?(hide?'Hidden':creator[0][0]):'Unconfirmed'],['Peak month',months[x.month]],['Peak hour',x.hour+':00'],['Estimated time',fmt(x.minutes)+' min'],['Personality',sets[x.persona]]]
 data.forEach(([k,v],i)=>{let y=297+i*38;txt(k,y,20,58,ink,175,400);g.textAlign='right';txt(fmt(v),y,21,482,ink,236);g.textAlign='left'})
 txt('TOTAL INTERACTIONS',731,19,58,ink,225);txt(fmt(summary.reduce((n,r)=>n+r[1],0)),735,44,308,ink,170)
 for(let i=58;i<478;i+=8)rect(i,778,2+i%5,47,ink)
 }
 txt('AFTERGLOW     /     @the.suryaputraa',919,18,40,title==='Receipt'?'white':ink)
 g.restore();return true
}
const guideSteps=[
 [0,'Open your profile','In the Instagram app, tap your profile photo at the bottom right. Tap the three lines at the top right to open settings.'],
 [1,'Find Accounts Center','Look under Your account. Some versions call this Meta Account. If you have multiple profiles, keep the Instagram account you want to recap in mind.'],
 [2,'Open your information','Scroll to Account settings. Tap Your information and permissions. This is where Meta keeps the controls for downloading your data.'],
 [3,'Choose the export option','Tap Export your information. Older app versions may call it Download your information. You can return here to check your request later.'],
 [4,'Start a new request','Tap Create export, then select your Instagram profile. For two accounts, request separate exports and make a separate recap for each.'],
 [5,'Save it to your device','Choose Export to device. This lets you download a ZIP directly to your phone. You don’t need to connect a cloud storage service.'],
 [6,'Include activity and chats','Keep All available information for the fullest recap. If you customize, include likes, comments, saves, stories, watch history, connections and Messages. Without Messages, the Private ranking will be empty.'],
 [6,'Choose JSON and start','Set Date range to All time or the year you want. Choose JSON, not HTML. Low media quality keeps the file smaller. Tap Start export and confirm inside Instagram.'],
 [8,'Download and import','When Meta says the files are ready, return to Current activity and tap Download. Keep the ZIP compressed. Select all parts of the same export together here. Chats start on. Switch them off to exclude conversations.']
]
function walkthrough(i=0){
 let [id,title,body]=guideSteps[i],end=i===guideSteps.length-1
 pane('Instagram export guide','<div class="walk"><figure><img src="step'+id+'.jpg" alt="Instagram screen showing how to '+title.toLowerCase()+'"></figure><div aria-live="polite"><small>STEP '+(i+1)+' OF '+guideSteps.length+'</small><progress max="'+guideSteps.length+'" value="'+(i+1)+'"></progress><h3>'+title+'</h3><p>'+body+'</p><a href="https://www.nonfollowers.com/" target="_blank" rel="noopener noreferrer">Screenshots via Nonfollowers ↗</a></div></div><div class="walkNav"><button '+(!i?'disabled':'')+' onclick="walkthrough('+(i-1)+')">← Back</button><button class="primary" onclick="'+(end?'choose()':'walkthrough('+(i+1)+')')+'">'+(end?'Import ZIP ↗':'Next step →')+'</button></div>')
 modal.className='tutorial'
}
