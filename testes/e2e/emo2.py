import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA=8813
srv = subprocess.Popen([sys.executable,'-m','http.server',str(PORTA),'--bind','127.0.0.1'],cwd='/home/claude/app-estudos',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
CHAVE='sb-fghcoxferprkzsemicnw-auth-token'
sessao={"access_token":"x.y.z","refresh_token":"r","expires_at":1700000000,"expires_in":3600,"token_type":"bearer","user":{"id":"00000000-0000-0000-0000-000000000001","email":"t@e.com"}}
logs=[]; res={}
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    for W,H,suf in ((1366,800,'pc'),(412,900,'cel')):
        ctx=b.new_context(viewport={'width':W,'height':H},service_workers='block'); ctx.route('**/*.supabase.co/**',lambda r:r.abort())
        pg=ctx.new_page(); pg.on('pageerror',lambda e:logs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{PORTA}/'); pg.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))",[CHAVE,sessao]); pg.reload(); pg.wait_for_timeout(3000)
        for t in ('Pular','Entendi'):
            try: pg.get_by_text(t,exact=True).click(timeout=1200)
            except Exception: pass
        if suf=='pc':
            pg.evaluate("document.querySelector('.menu-item[data-acao=laboratorio]').click()"); pg.wait_for_timeout(2500)
            pg.screenshot(path='/tmp/teste/em-lab-pc.png')
            res['abas_pc']=pg.locator('.bc-lab-tipo button').all_inner_texts()
            pg.evaluate("document.querySelector('[data-ir=so]').click()"); pg.wait_for_timeout(2000)
            res['so_abriu']=pg.locator('.bc-lab-tipo button[aria-pressed=true]').first.inner_text()
            pg.screenshot(path='/tmp/teste/em-lab-so.png')
            lit=[]
            for k in ('redes','so','bd','es'):
                b2=pg.locator(f'[data-ir={k}]')
                if b2.count(): b2.first.click(); pg.wait_for_timeout(1800)
                pg.evaluate("[...document.querySelectorAll('[data-acao=missoes]')].find(b=>b.offsetParent)?.click()"); pg.wait_for_timeout(500)
                lit.append(k + ':' + str(pg.evaluate("document.body.innerHTML.includes('${icone')")) + ':' + str(pg.evaluate("[...document.querySelectorAll('.bc-dialogo')].some(d=>d.offsetParent)")))
                pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
                pg.screenshot(path=f'/tmp/teste/em-lab-{k}.png')
            res['literal_icone_e_lista']=lit
        else:
            pg.evaluate("document.querySelector('.menu-item[data-acao=bolso]').click()"); pg.wait_for_timeout(1500)
            pg.screenshot(path='/tmp/teste/em-bolso.png')
            res['bolso']=pg.locator('.bo-faixa').inner_text()
        ctx.close()
    b.close()
finally: srv.terminate()
for k,v in res.items(): print(k,':',v)
print('ERROS',logs[:5])
