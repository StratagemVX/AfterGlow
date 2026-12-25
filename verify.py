"""Verify release assets using Python 3 with no network access."""
from pathlib import Path
from base64 import b64decode, b64encode
from hashlib import sha256
from zipfile import ZipFile
import re, json
root = Path(__file__).resolve().parent
web = root / 'public'
apk = web / 'Afterglow-2.1.2-recovery.apk'
assert sha256(apk.read_bytes()).hexdigest() == 'a25a0272ac640122304f9398e2b593f384b0a83e5f6a813ab3ad4dbcd6406864'
offline = (web / 'Afterglow-2.1.2.html').read_bytes()
with ZipFile(apk) as archive:
    assert archive.testzip() is None
    assert archive.read('assets/Afterglow.html') == offline
    assert archive.read('assets/index.html') == (root/'recovery/android/assets/index.html').read_bytes()
home = (web/'index.html').read_bytes()
assert apk.name.encode() in home
assert b64decode(re.search(rb'data:text/html;charset=utf-8;base64,([^"]+)',home)[1]) == offline
shell = (web/'iphone/sw.js').read_text().split('const SHELL=')[1]
assert json.JSONDecoder().raw_decode(shell)[0] == (web/'iphone/index.html').read_text()
for page in web.rglob('*.html'):
    data = page.read_bytes()
    script = data.split(b'<script>')[1].split(b'</script>')[0]
    assert b"script-src 'sha256-" + b64encode(sha256(script).digest()) in data
    assert b"connect-src 'none'" in data
print('Verified APK, recovery HTML, downloads, service worker and script hashes.')
