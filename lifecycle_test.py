"""Synthetic browser regression checks, including an isolated worker rollover."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,json,shutil,sys,subprocess

class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def check(p):
    p.set_default_timeout(12000)
    p.goto(url)
    p.wait_for_selector('#status.ready')
    return p

with TemporaryDirectory() as temp, sync_playwright() as pw:
    folder=Path(temp)/'public'
    shutil.copytree('public',folder)
    server=ThreadingHTTPServer(('127.0.0.1',0),lambda *a:Static(*a,directory=folder))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    browser=pw.chromium.launch(executable_path=os.getenv('AFTERGLOW_CHROME'),args=['--disable-gpu'])
    ctx=browser.new_context(timezone_id='UTC')
    issues=[]
    ctx.on('weberror',lambda error:issues.append(str(error.error)))
    p=check(ctx.new_page())
    second=check(ctx.new_page())
    p.bring_to_front()
    marker='test_subject_972'
    events=[dict(timestamp=1767226500+i,type='clips',watch_event_id=i) for i in range(20)]
    p.set_input_files('#pick',dict(name='videos_watched.json',mimeType='application/json',
        buffer=json.dumps(events).encode()))
    expect(p.locator('#result strong')).to_have_text('20')
    assert second.is_visible('#home')
    p.select_option('#zone','America/Los_Angeles')
    expect(p.locator('#period')).to_have_value('2025')
    p.click('#unwrap')
    p.click('#pauseBtn')
    p.click('[data-action="saveOne(index)"]')
    p.wait_for_selector('#proofs img')
    assert '20' in p.locator('#proofs img').get_attribute('alt')
    p.click('#stopOutput')
    p.keyboard.press('Escape')
    p.click('#bulk')
    p.click('#review [data-action="wipe()"]')
    assert p.is_visible('#home')
    p.set_input_files('#pick',dict(name='liked_posts.json',mimeType='application/json',
        buffer=json.dumps([dict(timestamp=1767225600,title=marker)]).encode()))
    expect(p.locator('#result strong')).to_have_text('Unknown')
    p.click('#unwrap')
    p.keyboard.press('Escape')
    assert marker not in p.content()
    assert not p.locator('#proofs img').count()
    assert p.evaluate('async()=>[localStorage.length,sessionStorage.length,(await indexedDB.databases()).length,(await caches.keys()).length]')==[0,0,0,0]
    p.click('#actions button:last-child')
    assert marker not in p.content()
    print('Session isolation, time zone, paused preview, cancellation, masking and storage passed')
    # A different version of the shell must wait for both tabs to exit.
    for source in ['app.html','worker.js','verify.py']:
        shutil.copy(source,temp)
    shutil.copytree('src',Path(temp)/'src')
    ui=Path(temp)/'app.html'
    ui.write_text(ui.read_text().replace('Total Reels<br>', 'Updated Reels<br>'))
    subprocess.run([sys.executable,'verify.py','--build'],cwd=temp,check=True)
    p.evaluate('async()=>{const r=await navigator.serviceWorker.ready; await r.update()}')
    for i in range(50):
        if p.evaluate('async()=>!!(await navigator.serviceWorker.ready).waiting'): break
        p.wait_for_timeout(100)
    else: raise AssertionError('new release did not wait for open tabs')
    assert 'Updated' not in p.inner_text('h1')
    p.close()
    assert second.evaluate('async()=>!!(await navigator.serviceWorker.ready).waiting')
    second.close()
    ctx.set_offline(True)
    n=check(ctx.new_page())
    assert 'Updated' in n.inner_text('h1')
    assert not issues,issues
    print('Two-tab worker rollover passed')
    browser.close()
    server.shutdown()
