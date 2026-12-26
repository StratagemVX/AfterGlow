function runReader(){onmessage=async({data:{files,chats}})=>{
let aliases=new Set,owners=new Set,ignored=0,events=[],read=0,skip=0,dup=0,owner='',seen=new Set,total=0,decoder=new TextDecoder()

function clean(name){
 return String(name||'').replace(/[\xc2-\xf4][\x80-\xbf]{1,3}/g,x=>{
 try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(x,c=>c.charCodeAt(0)))}catch{return x}
 }).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g,'').trim()
}
let jobs=[],manifest=[],failed=0
function plan(path,file,method,size){
 let n=path.split('/').pop().toLowerCase()
 if(!n.endsWith('.json'))return
 if(/(^|\/)(threads|edits|past_instagram_insights|message_requests|spam)\//i.test(path)||!/^((personal_information|following|followers(_\d+)?|message_\d+)|((recent_searches|word_or_phrase_searches|stories|reposts|polls|liked_posts|liked_comments|hype|post_comments|saved_posts|story_likes|emoji_story_reactions|reels_watched|watched_reels|reels_watch_history|reel_views|videos_watched|posts_viewed|stories_viewed)(_[0-9]+)?))\.json$/.test(n)||(!chats&&/^message_/.test(n))){ignored++;return}
 jobs.push({path,file,method,size,n})
}

async function entry(path,file,method,size){
let n=path.split('/').pop().toLowerCase()
if(!n.endsWith('.json'))return
if(!chats&&/^message_/.test(n)){skip++;return}
if(size>32e6||total+size>128e6||![0,8].includes(method)){skip++;return}
try{
let stream=file.stream();if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
let bytes=new Uint8Array(size),i=0;let reader=stream.getReader();while(true){let {done,value:b}=await reader.read();if(done)break;if(i+b.length>size){await reader.cancel();throw Error()}bytes.set(b,i);i+=b.length}total+=i
if(i!==size)throw Error()
let id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-');if(seen.has(path+'|'+id)){dup++;return}seen.add(path+'|'+id)
let obj=JSON.parse(decoder.decode(bytes)),arr=Array.isArray(obj)?obj:Object.values(obj).find(Array.isArray)
if(n==='personal_information.json'){let profile=obj.profile_user?.[0]?.string_map_data;if(!profile){ignored++;return}
owner=profile.Username?.value||owner;for(let v of [profile.Name?.value,owner])if(v)aliases.add(clean(v));if(owner)owners.add(String(owner).toLowerCase());read++;return}
if(chats&&/^message_/.test(n)&&Array.isArray(obj.messages)){let dm=obj.participants?.length===2,names=(obj.participants||[]).map(x=>clean(x.name)),matches=names.filter(x=>aliases.has(x)),me=matches.length===1?matches[0]:null,other=me&&names.find(x=>x!==me);for(let m of obj.messages)if(m.sender_name&&+m.timestamp_ms>0&&+m.timestamp_ms<=8640000000000000&&!m.is_unsent)events.push([dm?'Messages':'Group messages',+m.timestamp_ms,dm?other||clean(obj.title)||'Unnamed chat':'',path.includes('/')?path.slice(0,path.lastIndexOf('/')):obj.thread_path||obj.title,null,me&&names.includes(clean(m.sender_name))?clean(m.sender_name)===me:null,/instagram\.com\/reels?\//i.test(m.share?.link||'')]);read++;return}
if(n==="stories.json"&&obj.organic_insights_stories){ignored++;return}
if(n==="polls.json"&&obj.timestamp)arr=[obj]
let t=/^(recent_searches|word_or_phrase_searches)/.test(n)?'Search records':/^stories[._](?!viewed)/.test(n)?'Published stories':/^reposts/.test(n)?'Reposts':/^polls/.test(n)?'Poll records':/^posts_viewed/.test(n)?'Post views':/^stories_viewed/.test(n)?'Story views':/^(reels_watched|watched_reels|reels_watch_history|reel_views)[._]/.test(n)?'Reels':/^liked_posts/.test(n)?'Likes':/^liked_comments/.test(n)?'Comment likes':/^(post_comments|hype)/.test(n)?'Comments':/^saved_posts/.test(n)?'Saves':/^(story_likes|emoji_story_reactions)/.test(n)?'Story reactions':/^followers[._]/.test(n)?'Followers':/^following[._]/.test(n)?'Following':/^videos_watched/.test(n)?'Video views':''
if(!t||!arr){skip++;return}
for(let r of arr){if(!r||typeof r!=='object')continue
let fields=Array.isArray(r.label_values)?r.label_values:[],url=fields.find(x=>x.label==='URL'),handle=fields.find(x=>x.title==='Owner')?.dict?.[0]?.dict?.find(x=>x.label==='Username')?.value
let map=r.string_map_data||{},item=r.string_list_data?.[0]||{},ts=item.timestamp||Object.values(map).find(x=>x?.timestamp)?.timestamp||r.timestamp||r.creation_timestamp,u=handle||map['Media Owner']?.value||r.media_owner||r.title||'';let kind=t
if(['Published stories','Reposts','Search records','Poll records'].includes(t))u=''
if(t==='Video views'&&(/^(reels?|clips)$/i.test(r.media_type||map['Media Type']?.value||'')||[url?.href,url?.value,item.href,r.url,...Object.values(map).map(x=>x?.href)].some(x=>/^https?:\/\/(?:www\.)?instagram\.com\/reels?\//i.test(x))))kind='Reels'
let time=Number(r.timestamp_ms)||Number(ts)*(Number(ts)>1e11?1:1000)||0
if(!Number.isFinite(time)||time<0||time>8640000000000000)time=0
if(!time&&!r.string_list_data&&!r.string_map_data&&!(kind==='Reels'&&(r.reel_id||r.url)))continue
events.push([kind,time,/^@?[a-zA-Z0-9_.]{1,30}$/.test(u)?'@'+u.replace(/^@/,''):'',null,r.is_private===false?'public':r.is_private===true?'private':'unknown'])}read++
}catch{skip++;failed++}}
if(files.some(f=>/\.zip$/i.test(f.name)))try{new DecompressionStream('deflate-raw')}catch{return postMessage({error:'This browser cannot unzip the export. Use an updated browser or select extracted JSON files.'})}
try{for(let [fileIndex,f] of files.entries()){
if(/\.json$/i.test(f.name)){plan(f.name,f,0,f.size);continue}
let tail=new DataView(await f.slice(-65557).arrayBuffer()),p=tail.byteLength-22
while(p>=0&&tail.getUint32(p,true)!==0x06054b50)p--
if(p<0)throw Error()
let off=tail.getUint32(p+16,true),length=tail.getUint32(p+12,true)
if(length>16e6||off+length>f.size)throw Error()
let d=new DataView(await f.slice(off,off+length).arrayBuffer()),at=0,num=tail.getUint16(p+10,true)
for(let j=0;j<num;j++){let u=k=>d.getUint16(at+k,true),v=k=>d.getUint32(at+k,true)
if(v(0)!==0x02014b50)throw Error()
let name=decoder.decode(new Uint8Array(d.buffer,at+46,u(28)))
if(j%100===0)postMessage({progress:'Indexing archive · '+(j+1)+' / '+num,percent:Math.floor(10*(fileIndex+j/num)/files.length)})
if(/\.json$/i.test(name)&&(u(8)&1))skip++;else if(/\.json$/i.test(name)){let pos=v(42),head=new DataView(await f.slice(pos,pos+30).arrayBuffer());pos+=30+head.getUint16(26,true)+head.getUint16(28,true);plan(name,f.slice(pos,pos+v(20)),u(10),v(24))}
at+=46+u(28)+u(30)+u(32)
}}
jobs.sort((a,b)=>Number(b.n==="personal_information.json")-Number(a.n==="personal_information.json"));let weight=j=>Math.min(j.size,32e6)+4096,bytes=jobs.reduce((s,j)=>s+weight(j),0),done=0
for(let [i,j] of jobs.entries()){
 let start=events.length,good=read
 await entry(j.path,j.file,j.method,j.size)
 done+=weight(j)
 if(read>good&&!j.n.startsWith('message_'))manifest.push([j.n,events.length-start])
 postMessage({progress:(j.n.startsWith('message_')?'Counting conversations':j.n)+' · '+(i+1)+' / '+jobs.length,percent:10+Math.floor(88*done/bytes)})
}
if(owners.size>1)return postMessage({error:'Different Instagram accounts detected. Import one account at a time.'})
postMessage({progress:'Preparing your recap',percent:99})
postMessage({events,read,skip,dup,owner:owner||[...owners][0]||'',ignored,manifest,failed})
}catch{postMessage({error:'This file could not be opened. Choose a standard ZIP containing Instagram JSON files or select the JSON files directly.'})}}

}
