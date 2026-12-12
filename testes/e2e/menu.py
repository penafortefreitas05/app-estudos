import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA=8801
srv = subprocess.Popen([sys.executable,'-m','http.server',str(PORTA),'--bind','127.0.0.1'],cwd='/home/claude/app-estudos',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
CHAVE='sb-fghcoxferprkzsemicnw-auth-token'
sessao={"access_token":"x.y.z","refresh_token":"r","expires_at":1700000000,"expires_in":3600,"token_type":"bearer","user":{"id":"00000000-0000-0000-0000-000000000001","email":"t@e.com"}}
logs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':412,'height':900},device_scale_factor=2,service_workers='block'); ctx.route('**/*.supabase.co/**',lambda r:r.abort())
    pg=ctx.new_page(); pg.on('pageerror',lambda e:logs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{PORTA}/'); pg.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))",[CHAVE,sessao]); pg.reload(); pg.wait_for_timeout(3000)
    for t in ('Pular','Entendi'):
        try: pg.get_by_text(t,exact=True).click(timeout=1200)
        except Exception: pass
    pg.evaluate("document.getElementById('menu-toggle').checked=true"); pg.wait_for_timeout(500)
    pg.locator('.sidebar, nav, aside').first.screenshot(path='/tmp/teste/menu-icones.png')
    print(pg.evaluate("[...document.querySelectorAll('.menu-item .menu-icone')].map(e=>e.querySelector('svg')?'svg':e.textContent.trim()).join(' ')"))
    b.close()
finally: srv.terminate()
print('ERROS',logs[:3])
