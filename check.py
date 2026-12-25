"""Local and CI release checks. Fail on missing dependencies or browser."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
from functools import partial
import shutil,subprocess,sys,os

def run(*cmd,cwd=None):
    print('Running',*cmd,flush=True)
    subprocess.run(cmd,cwd=cwd,check=True)

os.chdir(Path(__file__).resolve().parent)
run(sys.executable,'verify.py')
with TemporaryDirectory() as folder:
    for source in ['app.html','worker.js','verify.py']:
        shutil.copy(source,folder)
    for directory in ['src','public']:
        shutil.copytree(directory,Path(folder)/directory)
    run(sys.executable,'verify.py','--build',cwd=folder)
    assert Path('public/release.json').read_bytes()==(Path(folder)/'public/release.json').read_bytes()
run('node','--test','test.mjs')
server=ThreadingHTTPServer(('127.0.0.1',8076),partial(SimpleHTTPRequestHandler,directory='public'))
Thread(target=server.serve_forever,daemon=True).start()
try:
    run(sys.executable,'smoke.py')
finally:
    server.shutdown()
    server.server_close()
run(sys.executable,'lifecycle_test.py')
