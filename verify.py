"""Deterministic offline bundle. Only --build writes files."""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

def encode(data):
    return base64.b64encode(data).decode()

def hash_script(data):
    return encode(hashlib.sha256(data.encode()).digest())

def read(name):
    return Path(name).read_text(encoding='utf-8')

def render(html,code):
    assert '</script' not in code.lower()
    return html.replace('/* APP */',code).replace('SCRIPT_HASH',hash_script(code))

parts='guide core parser import reels session recap draw player exports bind'.split()
code='\n;\n'.join(read('src/'+part+'.js') for part in parts)+'\n;\n'
template=read('app.html').replace('/* EXTRA */',read('src/style.css'))
worker=read('worker.js')
icon=Path('public/iphone/app.png').read_bytes()
manifest=json.dumps(dict(name='AfterGlow',short_name='AfterGlow',start_url='./',scope='./',
    display='standalone',theme_color='#faf6eb',background_color='#faf6eb',
    icons=[dict(src='./app.png',sizes='512x512',type='image/png')]))
web=code+read('src/offline.js')
local=code+"""$('status').textContent='Local file opened'
$('portable').remove()
$('retry').remove()
"""
version=hashlib.sha256((web+local+template+worker+manifest+read('verify.py')).encode()+icon).hexdigest()
web=web.replace('BUILD_ID',version)
shell=render(template.replace('<!--HOST-->','<link rel=manifest href="./manifest.webmanifest"><link rel=icon href="./app.png"><link rel=apple-touch-icon href="./app.png"><link rel="canonical" href="https://afterglow-recap.vercel.app/"><meta property="og:url" content="https://afterglow-recap.vercel.app/"><meta property="og:image" content="https://afterglow-recap.vercel.app/app.png"><meta name="twitter:card" content="summary">'),web)
portable=render(template.replace('<!--HOST-->','').replace("worker-src 'self' blob:; manifest-src 'self'", "worker-src blob:").replace("img-src 'self'","img-src").replace('href="./Afterglow.html"','hidden'),local)
assert 'serviceWorker' not in portable and 'https://' not in portable
for key,value in dict(shell=shell,portable=portable,manifest=manifest,icon=encode(icon),
                      version=version,webHash=hash_script(web),localHash=hash_script(local)).items():
    worker+='const '+key+'='+json.dumps(value)+'\n'
worker+="const complete=!!(shell.includes(version)&&portable.includes(localHash)&&manifest&&icon)\n"
outputs={}
for prefix in ['','iphone/']:
    for name,data in [('app.png',icon),('index.html',shell.encode()),('sw.js',worker.encode()),
                      ('Afterglow.html',portable.encode()),('manifest.webmanifest',manifest.encode())]:
        outputs[prefix+name]=data
outputs['sitemap.xml']=b'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://afterglow-recap.vercel.app/</loc></url><url><loc>https://afterglow-recap.vercel.app/export</loc></url></urlset>'
outputs['robots.txt']=b'Sitemap: https://afterglow-recap.vercel.app/sitemap.xml\nUser-agent: *\nAllow: /\nDisallow: /iphone/\nDisallow: /Afterglow.html\n'
inventory={}
for name,data in outputs.items():
    inventory[name]=dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
outputs['release.json']=json.dumps(dict(version=version,signature='unsigned',files=inventory),indent=2).encode()
for name,data in outputs.items():
    path=Path('public')/name
    if '--build' in sys.argv:
        path.write_bytes(data)
    if path.read_bytes()!=data:
        sys.exit(f'Stale output {path}')
assert set(outputs)=={p.relative_to('public').as_posix() for p in Path('public').rglob('*') if p.is_file()}
print('Verified static release',version[:12])
