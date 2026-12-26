import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
for(const {file,sha,size} of JSON.parse(await readFile(new URL('./assets.json',import.meta.url)))){
 if(!/^[a-zA-Z0-9_]+\.(jpg|woff)$/.test(file))throw Error('Invalid asset')
 const res=await fetch('https://afterglow-inner-circle.vercel.app/'+file)
 const data=Buffer.from(await res.arrayBuffer())
 if(!res.ok||data.length!==size||createHash('sha1').update(data).digest('hex')!==sha)throw Error(file)
 await writeFile(new URL(file,import.meta.url),data)
}