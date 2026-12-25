import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read=name=>readFileSync('public/'+name,'utf8')
const html=read('index.html')
const script=html.split('<script>')[1].split('</script>')[0]
new vm.Script(script)
new vm.Script(read('Afterglow.html').split('<script>')[1].split('</script>')[0])
const parser=script.slice(script.indexOf('const names='),script.indexOf('async function importFiles'))
const fixture=script.match(/let f=new Blob.*$/m)[0]
const seq=n=>Array.from({length:n},(_,i)=>i)
const $=()=>({checked:false})
const run=new Function('seq','$','assert',`
const N=String;return (async()=>{
${parser}
reset()
${fixture}
await zip(f)
assert.equal(events.length,2)
assert.equal(events[0].r,true)
assert.equal(stats.bad,0)
assert.equal(stats.skip,1)
assert.equal(stats.media,1)
assert.equal(duplicates[8],1)
await zip(f)
assert.equal(events.length,2)
reset()
let reads=0
for(const path of ['messages/inbox/name/message_1.json','contacts/liked_posts.json','../reels.json','media.mp4']){
 await ingest(path,30,()=>reads++)
}
await ingest('liked_posts.json',97000000,()=>reads++)
assert.equal(reads,0)
assert.equal(stats.bad,1)
const bytes=new TextEncoder().encode('[{"timestamp":1767225600},{"timestamp":1767225800}]')
await ingest('reels_watched.json',bytes.length,()=>bytes)
assert.equal(events.length,2)
assert.ok(events.every(e=>e.r))
})()`)
await run(seq,$,assert)
for(const scope of ['https://example.invalid/','https://example.invalid/iphone/']){
 const handlers={}
 const self={registration:{scope},addEventListener:(type,fn)=>handlers[type]=fn}
 vm.runInNewContext(read('sw.js'),{self,URL,Response,atob})
 let id
 handlers.message({data:'check-offline',ports:[{postMessage:v=>id=v}]})
 assert.ok(id && script.includes(id))
 for(const [path,expected] of [['',html],['index.html',html],['Afterglow.html',read('Afterglow.html')],['manifest.webmanifest',read('manifest.webmanifest')],['private.zip',undefined]]){
   let response
   handlers.fetch({request:{method:'GET',url:scope+path},respondWith:r=>response=r})
   assert.equal(await response?.text(),expected)
 }
}
console.log('Importer and offline worker checks passed')
// Exercise story logic with inert controls. Actual layout and saving need smoke.py.
const noop=()=>{}
const paint=new Proxy({measureText:()=>({width:0})},{get:(t,k)=>t[k]??noop})
const element=()=>({value:'',children:[],style:{},classList:{toggle:noop},setAttribute:noop,
 removeAttribute:noop,remove:noop,focus:noop,close:noop,replaceChildren:noop,append:noop,
 add:noop,querySelector:element,getContext:()=>paint})
const controls=new Map([...html.matchAll(/\bid=([\w-]+)/g)].map(m=>[m[1],element()]))
const document={getElementById:id=>controls.get(id),querySelector:element,querySelectorAll:()=>[],
 createElement:element,addEventListener:noop,body:element()}
const context={document,window:{},navigator:{userAgent:''},matchMedia:()=>({matches:true}),
 scrollTo:noop,setTimeout,clearTimeout,Option:class{},TextDecoder,assert}
const standalone=read('Afterglow.html').split('<script>')[1].split('</script>')[0]
vm.runInNewContext(standalone+`
$('zone').value='UTC'
$('night').value='0'
$('period').value='2026'
$('gap').value='5'
demo()
build()
assert.equal(cards.length,12)
assert.equal(cards[7].big,'2,841')
for(let i=1;i<12;i++)move(1)
assert.equal(index,11)
wipe()
assert.equal(cards,null)
assert.equal(events,null)
assert.equal($('mask').checked,true)
assert.equal($('chats').checked,false)
`,context)
console.log('12-card logic and reset checks passed')
