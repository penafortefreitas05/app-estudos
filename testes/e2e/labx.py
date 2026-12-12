import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA=8797
srv = subprocess.Popen([sys.executable,'-m','http.server',str(PORTA),'--bind','127.0.0.1'],cwd='/home/claude/app-estudos',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
CHAVE='sb-fghcoxferprkzsemicnw-auth-token'
sessao={"access_token":"x.y.z","refresh_token":"r","expires_at":1700000000,"expires_in":3600,"token_type":"bearer","user":{"id":"00000000-0000-0000-0000-000000000001","email":"t@e.com"}}
logs=[]; res={}
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    for W,H,suf in ((412,900,'cel'),):
        ctx=b.new_context(viewport={'width':W,'height':H},service_workers='block'); ctx.route('**/*.supabase.co/**',lambda r:r.abort())
        pg=ctx.new_page(); pg.on('pageerror',lambda e:logs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{PORTA}/'); pg.evaluate("([k,s])=>localStorage.setItem(k,JSON.stringify(s))",[CHAVE,sessao]); pg.reload(); pg.wait_for_timeout(3000)
        for t in ('Pular','Entendi'):
            try: pg.get_by_text(t,exact=True).click(timeout=1200)
            except Exception: pass
        for aba in (['📡 Redes','🧠 Sist. Operacionais','🗄️ Banco de Dados','🧩 Eng. Software'] if suf=='pc' else ['so','bd','es']):
            pg.evaluate("document.getElementById('menu-toggle').checked=true"); pg.wait_for_timeout(200)
            pg.locator('.menu-item[data-acao=laboratorio]').click(); pg.wait_for_timeout(1500)
            try:
                pg.evaluate(f"document.querySelector('[data-ir={aba}]').click()"); pg.wait_for_timeout(1500)
                pg.evaluate("[...document.querySelectorAll('[data-acao=missoes]')].find(b=>b.offsetParent).click()"); pg.wait_for_timeout(600)
                dlg=pg.locator('.bc-dialogo:visible')
                pg.locator('.bc-dialogo:visible .bc-caixa-larga').evaluate("e=>e.scrollTop=e.scrollHeight"); pg.wait_for_timeout(200)
                x=pg.locator('.bc-dialogo:visible .bc-x')
                vis=x.is_visible(); box=x.bounding_box()
                nome=aba.split()[-1]
                pg.screenshot(path=f'/tmp/teste/lx-{suf}-{nome}.png')
                x.click(); pg.wait_for_timeout(300)
                res[f'{suf} {aba}']=f'✕ visível no fim da rolagem: {vis} (y={int(box["y"])}) · fechou: {pg.locator(".bc-dialogo:visible").count()==0}'
            except Exception as e: res[f'{suf} {aba}']='FALHOU '+str(e)[:150]
            pg.reload(); pg.wait_for_timeout(2500)
        ctx.close()
    b.close()
finally: srv.terminate()
for k,v in res.items(): print(k,':',v)
print('ERROS',logs[:5])
