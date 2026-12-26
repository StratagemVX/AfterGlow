from playwright.sync_api import sync_playwright
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    ctx=browser.new_context(viewport={'width':390,'height':844})
    p=ctx.new_page()
    p.set_default_timeout(15000)
    errors=[]
    requests=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    ctx.on('request',lambda req:requests.append(req.url))
    p.on('console',lambda msg:print(msg.text[:140]) if msg.type=='error' else None)
    for path in ['http://127.0.0.1:8076/', 'http://127.0.0.1:8076/iphone/',Path('public/Afterglow.html').resolve().as_uri()]:
        ctx.set_offline(path.startswith('file:'))
        p.goto(path)
        p.wait_for_selector('#status.ready')
        ctx.set_offline(True)
        p.reload()
        p.wait_for_selector('#status.ready')
        requests.clear()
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
        with ZipFile(d.value.path()) as z:
            assert len(z.namelist())==12 and z.testzip() is None
        p.click('#actions button')
        data=BytesIO()
        with ZipFile(data,'w',ZIP_DEFLATED) as z:
            z.writestr('reels_watched.json','[{"timestamp":1767225600},{"timestamp":1767225800}]')
            z.writestr('messages/inbox/test_1/message_1.json','invalid')
        p.set_input_files('#pick',dict(name='sample.zip',mimeType='application/zip',buffer=data.getvalue()))
        p.wait_for_selector('#audit h2')
        assert p.inner_text('#audit h2')=='2'
        assert not p.is_checked('#dm') and p.is_checked('#mask')
        p.click('#actions button')
        assert p.is_visible('#home') and not p.inner_text('#audit')
        assert not errors and not requests,(errors,requests)
        print('Passed offline',path)
