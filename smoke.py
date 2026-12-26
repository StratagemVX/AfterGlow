"""Run on localhost with a real Chromium executable and synthetic inputs."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from tempfile import TemporaryDirectory
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
from urllib.parse import urlparse
from struct import unpack
import os

root='http://127.0.0.1:8076/'
args=dict(executable_path=os.getenv('AFTERGLOW_CHROME'),args=['--disable-gpu'])
errors=[]
traffic=[]
def observe(ctx):
    ctx.on('request',lambda r: traffic.append((r.method,r.url)) if not r.url.startswith(('blob:','data:')) else None)
    p=ctx.pages[0] if ctx.pages else ctx.new_page()
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e:errors.append(e.stack))
    p.on('console',lambda m:errors.append(m.text[:170]) if m.type=='error' else None)
    return p

def exercise(p,path,ctx):
    p.goto(path)
    hosted=path.startswith('http')
    ready='#status.ready' if hosted else '#status'
    p.wait_for_selector(ready)
    ctx.set_offline(True)
    p.reload()
    p.wait_for_selector(ready)
    start=len(traffic)
    p.click('#next')
    assert '02' in p.inner_text('#count')
    p.click('#diagnostics summary')
    p.click('#checkDevice')
    p.get_by_text('Local checks complete',exact=False).wait_for()
    p.locator('[data-action="demo()"]').first.click()
    p.click('#unwrap')
    p.wait_for_selector('#viewer')
    for i in range(11):
        p.keyboard.press('ArrowRight')
    assert p.inner_text('#pos')=='12 / 12'
    p.keyboard.press('Escape')
    assert p.locator('.poster').count()==12
    with p.expect_download() as d:
        p.click('#bulk')
        p.click('#saveFile')
        p.click('#stopOutput')
    with ZipFile(d.value.path()) as z:
        assert len(z.namelist())==12 and z.testzip() is None
        for i,name in enumerate(z.namelist(),1):
            assert name==f'Afterglow-{i:02d}.png'
            assert unpack('>II',z.read(name)[16:24])==(1080,1920)
    p.click('#actions button:last-child')
    data=BytesIO()
    with ZipFile(data,'w',ZIP_DEFLATED) as z:
        z.writestr('reels_watched.json','[{"timestamp":1767225600},{"timestamp":1767225800}]')
        z.writestr('messages/inbox/test_1/message_1.json','invalid')
    p.set_input_files('#pick',dict(name='sample.zip',mimeType='application/zip',buffer=data.getvalue()))
    expect(p.locator('#result strong')).to_have_text('2')
    assert not p.is_checked('#dm') and p.is_checked('#mask')
    p.click('#actions button:first-child')
    p.wait_for_selector('#shield')
    p.click('#resume')
    p.click('#actions button:last-child')
    assert p.is_visible('#home') and not p.inner_text('#audit')
    ctx.set_offline(False)
    p.wait_for_timeout(300)
    assert not errors and not traffic[start:],(errors,traffic[start:])
    print('Passed offline',path)

with sync_playwright() as pw:
    for route in ['', 'iphone/']:
        with TemporaryDirectory() as profile:
            ctx=pw.chromium.launch_persistent_context(profile,**args)
            p=observe(ctx)
            p.goto(root+route)
            p.wait_for_selector('#status.ready')
            ctx.close()
            ctx=pw.chromium.launch_persistent_context(profile,offline=True,viewport={'width':390,'height':844},**args)
            exercise(observe(ctx),root+route,ctx)
            ctx.close()
    portable=Path('public/Afterglow.html').resolve().as_uri()
    b=pw.chromium.launch(**args)
    for offline in [True,False]:
        ctx=b.new_context(offline=offline)
        p=observe(ctx)
        if offline:
            exercise(p,portable,ctx)
        else:
            p.goto(portable)
            p.wait_for_selector('#status')
            assert p.inner_text('#status').lower()=='local file opened'
        ctx.close()
    b.close()
    for method,url in traffic:
        assert method=='GET' and (url==portable or url.startswith(root) and url[len(root):] in ['','iphone/','sw.js','iphone/sw.js','app.png','iphone/app.png','manifest.webmanifest','iphone/manifest.webmanifest']),url
    assert not errors,errors
    print('Allowed navigation and static requests only',len(traffic))
