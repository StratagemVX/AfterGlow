// Only serve immutable build inputs. Never cache user requests or files.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('message',event=>{
 if(event.data==='check-offline')event.ports[0]?.postMessage(version)
})
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 const root=self.registration.scope
 if(event.request.method!=='GET'||!url.href.startsWith(root))return
 const path=url.pathname.slice(new URL(root).pathname.length)
 const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'}
 let body
 switch(path){
 case '':
 case 'index.html':
 case 'Afterglow.html':
   headers['Content-Type']='text/html; charset=utf-8'
   headers['Content-Security-Policy']="frame-ancestors 'none'"
   body=path==='Afterglow.html'?portable:shell
   break
 case 'manifest.webmanifest':
   headers['Content-Type']='application/manifest+json'
   body=manifest
   break
 case 'app.png':
   headers['Content-Type']='image/png'
   body=Uint8Array.from(atob(icon),c=>c.charCodeAt(0))
   break
 default:return
 }
 event.respondWith(new Response(body,{headers}))
})
