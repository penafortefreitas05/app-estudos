import time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA=8815
srv = subprocess.Popen([sys.executable,'-m','http.server',str(PORTA),'--bind','127.0.0.1'],cwd='/home/claude/app-estudos',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':412,'height':900},service_workers='block')
    pg=ctx.new_page()
    def lento(r):
        time.sleep(3); r.continue_()
    pg.route('**/js/app.js', lento)
    pg.goto(f'http://127.0.0.1:{PORTA}/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.screenshot(path='/tmp/teste/t1-carregando.png')
    print('loader:', pg.locator('.carregando-marca').count())
    b.close()
finally: srv.terminate()
