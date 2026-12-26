"""Build static releases with --build, or check the committed outputs."""
import base64
import hashlib
import json
import sys
from pathlib import Path

def encode(data):
    return base64.b64encode(data).decode()

def sign(html):
    script = html.split('<script>')[1].split('</script>')[0]
    return html.replace('SCRIPT_HASH', encode(hashlib.sha256(script.encode()).digest()))

source = Path('app.html').read_text()
worker = Path('worker.js').read_text()
icon = Path('public/iphone/app.png').read_bytes()
manifest = json.dumps(dict(name='Afterglow', short_name='Afterglow', start_url='./',
    scope='./', display='standalone', theme_color='#faf6eb', background_color='#faf6eb',
    icons=[dict(src='./app.png', sizes='512x512', type='image/png')]))
version = hashlib.sha256((source+worker+manifest).encode()+icon).hexdigest()
shell = sign(source.replace('BUILD_ID',version))
local = source[:source.index('<link rel=manifest')] + source[source.index('<style>'):]
local = local.replace("worker-src 'self'; manifest-src 'self'", "worker-src 'none'").replace("img-src 'self'", "img-src")
local = local[:local.index("if(location.protocol===")] + "offlineReady()\n$('portable').remove()\n" + local[local.index('let step=-1'):]
portable = sign(local)
assert 'serviceWorker' not in portable and 'https://' not in portable
for key,value in dict(shell=shell, portable=portable, manifest=manifest, icon=encode(icon), version=version).items():
    worker += 'const '+key+'='+json.dumps(value)+'\n'
for directory in [Path('public'),Path('public/iphone')]:
    for name,data in [('app.png',icon), ('index.html',shell.encode()), ('sw.js',worker.encode()),
                      ('Afterglow.html',portable.encode()), ('manifest.webmanifest',manifest.encode())]:
        path = directory/name
        if '--build' in sys.argv:
            path.write_bytes(data)
        if path.read_bytes()!=data:
            sys.exit(f'Stale output {path}')
assert not list(Path('public').rglob('*.apk'))
print('Verified static release',version[:12])
