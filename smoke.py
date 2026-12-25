"""Playwright browser smoke test covering P1, P2, P3, P4, P5, B1, B8, O1, O2 (restart), M2, R2."""
import subprocess
import time
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
PUB = ROOT / 'public'
PORT = 8077
BASE = f'http://127.0.0.1:{PORT}'


def run_app_flow(page, is_file=False):
    assert 'Total Reels Watched' in page.inner_text('h1')
    # P0: chats OFF by default & zero overflow at 320px/360px/768px
    assert not page.is_checked('#chats')
    for vw in (320, 360, 768):
        page.set_viewport_size({'width': vw, 'height': 844})
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), f'Horizontal overflow at {vw}px'
    page.set_viewport_size({'width': 390, 'height': 844})
    # Homepage 12-card real canvas deck jump
    assert page.locator('#deck .sample canvas').count() == 12
    page.select_option('#deckJump', '3')
    assert '04 / 12' in page.inner_text('#count')
    # Expand self-test & run
    page.click('#diagnostics summary')
    page.click('#checkDevice')
    page.get_by_text('Self-test passed', exact=False).wait_for()
    # Demo flow
    page.locator('[data-action="demo()"]').first.click()
    assert 'DEMO' in page.inner_text('#auditHero')
    assert 'Messages' not in page.inner_text('#auditHero')
    # Zone change preserves Custom dates
    page.select_option('#period', 'Custom')
    page.fill('#since', '2026-01-05')
    page.fill('#until', '2026-12-20')
    page.select_option('#zone', 'UTC')
    assert page.input_value('#period') == 'Custom'
    assert page.input_value('#since') == '2026-01-05' and page.input_value('#until') == '2026-12-20'
    page.select_option('#period', '2026')
    page.click('#unwrap')
    page.wait_for_selector('#viewer:not([hidden])')
    for _ in range(11):
        page.keyboard.press('ArrowRight')
    assert page.inner_text('#pos') == '12 / 12'
    page.keyboard.press('Escape')
    page.wait_for_selector('#headline')
    assert 'DEMO' in page.inner_text('#headline')
    assert 'Messages' not in page.inner_text('#headline')
    assert page.locator('.poster').count() == 12
    # 1-card ZIP grammar check
    page.click('#clearSelBtn')
    page.locator('[data-include="0"]').check()
    assert page.inner_text('#bulk') == 'Download 1 image · ZIP'
    page.click('#selectAllBtn')
    assert page.inner_text('#bulk') == 'Download 12 images · ZIP'
    # ZIP download of 12 PNGs
    with page.expect_download() as dl:
        page.click('#bulk')
    with ZipFile(dl.value.path()) as z:
        assert len(z.namelist()) == 12 and z.testzip() is None
    # Delete my data clears without reload
    page.click('[data-action="wipe()"]')
    assert page.is_visible('#home')
    assert not page.is_checked('#chats')
    assert not page.inner_text('#audit') and not page.inner_text('#auditHero')
    # P0: Default upload (chats OFF) ignores private message entries before decompression
    buf_default = BytesIO()
    with ZipFile(buf_default, 'w', ZIP_DEFLATED) as z:
        z.writestr('personal_information/personal_information/personal_information.json', '{"profile_user":[{"string_map_data":{"Email":{"value":"secret@example.com"},"Username":{"value":"chethan_owner"}}}]}')
        z.writestr('your_instagram_activity/likes/liked_posts.json', '{"likes_media_likes":[{"title":"creator_a","string_list_data":[{"timestamp":1767226000}]}]}')
        z.writestr('messages/inbox/secret_1/message_1.json', '{invalid')
    page.set_input_files('#pick', {'name': 'default-off.zip', 'mimeType': 'application/zip', 'buffer': buf_default.getvalue()})
    page.wait_for_selector('#auditHero .reelHero')
    assert not page.is_checked('#dm') and 'Partial' not in page.inner_text('#auditHero')
    assert page.input_value('#me') == '@chethan_owner'
    assert page.is_checked('#mask') and not page.is_checked('#showHandles')
    page.click('#unwrap')
    page.wait_for_selector('#viewer:not([hidden])')
    page.keyboard.press('Escape')
    page.wait_for_selector('#headline')
    assert 'Creator 1' in page.inner_text('#headline')
    page.uncheck('#mask')
    assert '@creator_a' in page.inner_text('#headline')
    page.check('#mask')
    assert 'Creator 1' in page.inner_text('#headline')
    page.click('[data-action="wipe()"]')
    assert page.is_visible('#home')
    assert page.input_value('#me') == ''
    # Opt-in chats flow: reads messages when checked, filters Private chats by year (2025=0, 2026=1)
    page.check('#chats')
    buf = BytesIO()
    with ZipFile(buf, 'w', ZIP_DEFLATED) as z:
        z.writestr('personal_information/personal_information/personal_information.json', '{"profile_user":[{"string_map_data":{"Username":{"value":"chethan_owner"}}}]}')
        z.writestr('ads_information\\ads_and_topics\\reels_watched.json', '[{"string_map_data":{"Author":{"value":"reel_creator"},"Time":{"timestamp":1767225600}}},{"string_map_data":{"Author":{"value":"reel_creator"},"Time":{"timestamp":1767225800}}}]')
        z.writestr('your_instagram_activity/likes/liked_posts.json', '{"likes_media_likes":[{"title":"creator_b","string_list_data":[{"timestamp":1767226000},{"timestamp":1735689600}]}]}')
        z.writestr('your_instagram_activity/messages/inbox/friend_1/message_1.json', '{"participants":[{"name":"chethan_owner"},{"name":"friend_one"}],"messages":[{"sender_name":"friend_one","timestamp_ms":1767226200000,"content":"secret_dm_body"}]}')
    page.set_input_files('#pick', {'name': 'chats-optin.zip', 'mimeType': 'application/zip', 'buffer': buf.getvalue()})
    page.wait_for_selector('#auditHero .reelHero')
    assert 'YOUR EXPORT · REAL DATA' in page.inner_text('#auditHero')
    assert page.inner_text('#auditHero .reelHero') == '2'
    assert 'Private chats' in page.inner_text('#audit')
    assert page.is_checked('#dm') and page.is_checked('#mask')
    page.select_option('#period', '2025')
    page.click('#unwrap')
    page.wait_for_selector('#viewer:not([hidden])')
    page.keyboard.press('Escape')
    page.click('[data-action="detail()"]')
    page.get_by_role('button', name='Private chats').click()
    assert '0 messages recorded' in page.inner_text('#insights')
    page.click('#done')
    page.click('[data-action="wipe()"]')
    assert page.is_visible('#home') and not page.is_checked('#chats')


def main():
    srv = subprocess.Popen(
        ['python', '-m', 'http.server', str(PORT), '--bind', '127.0.0.1', '--directory', str(PUB)],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE
    )
    time.sleep(1.0)
    try:
        with sync_playwright() as pw, TemporaryDirectory(ignore_cleanup_errors=True) as profile_dir:
            errors = []
            # 1. Hosted online preparation + capture ALL requests from before navigation (P1)
            ctx = pw.chromium.launch_persistent_context(profile_dir, viewport={'width': 390, 'height': 844})
            reqs = []
            ctx.on('request', lambda r: reqs.append(r.url))
            page = ctx.new_page()
            page.set_default_timeout(15000)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(BASE + '/')
            page.wait_for_function("() => document.querySelector('#statusOffline')?.textContent?.includes('Prepared')")
            # Reload online once so SW controls the page without force-claiming mid-session (B2)
            page.reload()
            page.wait_for_selector('#statusOffline.ok', state='attached')
            assert all(u.startswith(BASE) for u in reqs), f'Unexpected external request: {reqs}'
            # Info pages (SEO routes)
            for route in ['/export/', '/privacy/', '/security/', '/methods/', '/faq/']:
                r = page.goto(BASE + route)
                assert r.status == 200
            ctx.close()

            # 2. Cold offline browser restart with SAME persistent profile (O2)
            ctx2 = pw.chromium.launch_persistent_context(profile_dir, viewport={'width': 390, 'height': 844})
            ctx2.set_offline(True)
            off_reqs = []
            ctx2.on('request', lambda r: off_reqs.append(r.url))
            p2 = ctx2.new_page()
            p2.set_default_timeout(15000)
            p2.on('pageerror', lambda e: errors.append(str(e)))
            p2.goto(BASE + '/')
            p2.wait_for_selector('#statusOffline.ok', state='attached')
            run_app_flow(p2)
            assert not errors, errors
            ctx2.close()
            print('Passed hosted cold-offline restart (O2) & P1-P5 checks')

            # 3. Portable standalone file:// offline test
            browser = pw.chromium.launch()
            ctx3 = browser.new_context(viewport={'width': 390, 'height': 844})
            ctx3.set_offline(True)
            file_reqs = []
            ctx3.on('request', lambda r: file_reqs.append(r.url))
            p3 = ctx3.new_page()
            p3.set_default_timeout(15000)
            p3.on('pageerror', lambda e: errors.append(str(e)))
            p3.goto((PUB / 'Afterglow.html').resolve().as_uri())
            assert 'local file opened' in p3.text_content('#statusLocal').lower()
            run_app_flow(p3, is_file=True)
            assert not errors, errors
            assert all(not u.startswith('http') for u in file_reqs), file_reqs
            browser.close()
            print('Passed portable file:// offline check')
    finally:
        srv.terminate()
        srv.wait(timeout=5)


if __name__ == '__main__':
    main()
