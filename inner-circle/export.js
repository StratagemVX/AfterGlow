// Uncompressed ZIP container for PNGs that are already compressed.
function bundle(items){
 const data=[],index=[],enc=new TextEncoder()
 const u16=n=>new Uint8Array([n,n>>>8]),u32=n=>new Uint8Array([n,n>>>8,n>>>16,n>>>24])
 const crcTable=Array.from({length:256},(_,n)=>{for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);return n})
 let pos=0
 for(const [file,bytes] of items){
 let crc=-1
 for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255]
 let name=enc.encode(file),common=[u16(20),u16(0),u16(0),u16(0),u16(33),u32(~crc),u32(bytes.length),u32(bytes.length),u16(name.length),u16(0)]
 data.push(u32(0x04034b50),...common,name,bytes)
 index.push(u32(0x02014b50),u16(20),...common,u16(0),u16(0),u16(0),u32(0),u32(pos),name)
 pos+=30+name.length+bytes.length
 }
 return new Blob([...data,...index,u32(0x06054b50),u32(0),u16(items.length),u16(items.length),u32(index.reduce((n,b)=>n+b.length,0)),u32(pos),u16(0)],{type:'application/zip'})
}
let bundleUrl
function clearBundle(){if(bundleUrl){URL.revokeObjectURL(bundleUrl);bundleUrl=null}}
function exportCards(){
 pane('Save a collection','<p>Choose chapters for a ZIP of 1080 × 1920 PNGs. Inner circle includes Content, Public and Stories pages. Select Chats for private pages. Names are hidden by default.</p><label><input type=checkbox checked id=mask> Hide names</label><div id=choices>'+cards.map(([title],i)=>'<label><input type=checkbox value="'+i+'" '+(title==='Chats'?'':'checked')+'> '+esc(title)+'</label>').join('')+'</div><div class="row controls"><button onclick="gallery()">Back</button><button id=buildZip class=primary>Save ZIP</button></div>')
 let btn=$('buildZip')
 let ready=document.createElement('a');ready.className='primary btn';ready.download='Afterglow.zip';ready.style.display='none';btn.after(ready)
 function invalidate(){clearBundle();ready.style.display='none';btn.style.display='';btn.textContent='Prepare ZIP'}
 for(let input of modal.querySelectorAll('input'))input.onchange=invalidate
 invalidate()
 btn.onclick=async()=>{
 let items=[],ids=[...$('choices').querySelectorAll(':checked')].map(x=>+x.value),mask=$('mask').checked
 let jobs=ids.flatMap(i=>{
 let t=cards[i][0]
 if(!['Inner circle','Chats'].includes(t))return [{i}]
 let sets=t==='Chats'?[1]:real?[0,2,3]:[0,1,2,3]
 return sets.flatMap(m=>pageNames(m).map((_,page)=>({i,view:{m,page}})))
})
if(!jobs.length){btn.textContent='Pick a card';return}
 btn.disabled=true;for(let input of modal.querySelectorAll("input"))input.disabled=true
 try{
 for(let {i,view} of jobs){
 if(!btn.isConnected||!modal.open)return
 btn.textContent='Rendering '+(items.length+1)+' / '+jobs.length
 let c=draw(cards[i],!real,mask,2,1,null,view),blob=await new Promise(r=>c.toBlob(r))
 c.width=1;c.height=1
 items.push(['afterglow-'+String(i+1).padStart(2,'0')+(view?'-'+groupNames[view.m]+'-'+(view.page+1):'')+'.png',new Uint8Array(await blob.arrayBuffer())])
 }
 if(!btn.isConnected||!modal.open)return
 bundleUrl=URL.createObjectURL(bundle(items));ready.href=bundleUrl;ready.textContent='Download '+items.length+' PNGs';btn.style.display='none';ready.style.display='inline-flex';ready.focus()
 }catch{btn.textContent='Retry with fewer cards'}finally{btn.disabled=false;if(btn.isConnected)for(let input of modal.querySelectorAll("input"))input.disabled=false}
 }
}
