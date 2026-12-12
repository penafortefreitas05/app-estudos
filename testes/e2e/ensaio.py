# Ensaio do embarque (01/12): service worker de verdade, rede cortada, telas do navio no celular (412px)
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8790
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": 1700000000, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
MATS = ['Português','Raciocínio Lógico & Matemática','Direito Administrativo','Micro e Macroeconomia','Engenharia de Software & Agilidade','Desenvolvimento, POO & Linguagens','Arquitetura de TI & Nuvem','Sistemas Operacionais & Hardware','Redes & Segurança da Informação','Banco de Dados & Dados','Governança, Gestão & Projetos de TI']
qs=[]; n=0
for m in MATS:
    for i in range(40):
        n+=1; qs.append({"id": f"q{n}", "enunciado": f"Questão {n} de {m}", "pergunta": f"Questão {n} de {m}: qual a alternativa B?", "alternativas": ["A","B","C","D"], "materia": m, "banca":"T", "nivel": 1+(i%3), "tags":[], "concursos":["ti"], "assunto": f"Assunto {i%4}", "tipo": "multipla_escolha"})
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
ontem = int((time.time()-86400)*1000); hoje = datetime.date.today().isoformat()
hist = {f"q{k}": dict(acertos=0, erros=1, tentativas=1, recentes=[0], nivel=0, anotacao="", ultimaData=ontem, ultimaResposta='errado', ultimaConfianca='certeza', status='erro', revisaoEm=hoje) for k in range(1, 440, 9)}
tres = (datetime.date.today()-datetime.timedelta(days=3)).isoformat()
labseed = {'p3-ligar': {'feita': True, 'acertou': True, 'em': hoje}, 'p1-ping': {'feita': True, 'acertou': True, 'em': tres}}
res = {}; logs=[]; posts=[]
def passo(nome, f):
    try: res[nome] = f()
    except Exception as e: res[nome] = 'FALHOU: ' + str(e).split('\n')[0][:160]
def menu(pg, sel):
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator(sel).first.click()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='allow', viewport={'width': 412, 'height': 900})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.on('dialog', lambda d: (logs.append('DIALOG ' + d.type + ': ' + d.message[:80]), d.accept()))
    ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg.goto(URL); pg.wait_for_timeout(1500); pg.evaluate('l => { window.__lab = l; }', labseed)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h)); localStorage.setItem('focopro_lab_missoes', JSON.stringify(window.__lab));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist])
    pg.evaluate("navigator.serviceWorker.ready.then(()=>1)")
    pg.reload(); pg.wait_for_timeout(4000)
    res['1_sw_controla'] = pg.evaluate("!!navigator.serviceWorker.controller")
    res['1_caches'] = pg.evaluate("caches.keys()")
    # ---------------- MODO AVIÃO ----------------
    ctx.set_offline(True)
    pg.reload(); pg.wait_for_timeout(6000)
    res['2_abriu_offline'] = pg.evaluate("FocoProRegistro.texto()").split('\n')[0][:200]
    res['2_versao_ativa'] = pg.evaluate("caches.keys().then(k=>k.filter(x=>x.startsWith('focopro-v')))")
    for t in ('Pular','Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=2000); pg.wait_for_timeout(400)
        except Exception: pass
    # responder 3 questões pela lista
    def responder():
        if pg.locator('.home-explorar').count(): pg.click('.home-explorar'); pg.wait_for_timeout(800)
        for i in range(3):
            pg.locator('.opcao-item[data-letra="B"]').nth(i).click()
            pg.locator('.btn-responder[data-confianca="certeza"]').nth(i).click(); pg.wait_for_timeout(600)
        return len(pg.evaluate("JSON.parse(localStorage.getItem('appEstudos_FilaNuvem')||'[]')"))
    passo('3_respostas_na_fila', responder)
    pg.screenshot(path='/tmp/teste/ens-1-respondeu.png')
    def meudia():
        pg.evaluate("window.scrollTo(0,0)"); menu(pg, '.menu-item:has-text("Meu dia")'); pg.wait_for_timeout(1500)
        t = pg.locator('#conteudo-meu-dia').inner_text(); pg.screenshot(path='/tmp/teste/ens-2-meudia.png')
        pg.click('#btn-fechar-meu-dia'); return t[:260].replace('\n',' | ')
    passo('4_meu_dia', meudia)
    def revisoes():
        menu(pg, '.menu-item[data-acao=revisoes]'); pg.wait_for_timeout(1200)
        t = pg.locator('.rv-hero').inner_text().replace('\n',' | ')[:160]; pg.screenshot(path='/tmp/teste/ens-3-revisoes.png')
        pg.click('[data-rv=fechar]'); pg.wait_for_timeout(300); return t
    passo('5_revisoes', revisoes)
    def aprender():
        menu(pg, '.menu-item:has-text("Aprender")'); pg.wait_for_timeout(2500)
        t = pg.locator('.at-continuar').inner_text().replace('\n',' | ')[:160]; pg.screenshot(path='/tmp/teste/ens-4-aprender.png')
        pg.keyboard.press('Escape'); pg.reload(); pg.wait_for_timeout(5000); return t
    passo('6_aprender', aprender)
    def bolso_bd():
        menu(pg, '.menu-item[data-acao=bolso]'); pg.wait_for_timeout(1500)
        pg.click('[data-bd=abrir][data-id="bd1-1"]'); pg.wait_for_timeout(300)
        pg.click('[data-bd=rodar][data-i="0"]'); pg.wait_for_timeout(4000)
        n = pg.locator('.bo-tab tbody tr').count(); pg.screenshot(path='/tmp/teste/ens-5-bolsobd.png')
        pg.click('[data-bd=diagnosticar]'); pg.wait_for_timeout(200)
        while not pg.locator('[data-bd=consertar]').count():
            pg.locator('[data-bd=diag]:not([disabled])').first.click(); pg.wait_for_timeout(150)
        pg.click('[data-bd=consertar]'); pg.locator('[data-bd=fix]', has_text='parênteses').click(); pg.wait_for_timeout(3000)
        resolvido = 'Resolvido' in pg.locator('.bo-corpo').inner_text()
        pg.fill('#bd-explica', 'AND antes do OR; parênteses resolvem.')
        pg.click('[data-bd=fechar]'); pg.wait_for_timeout(300)
        n = f'{n} · missão 1 resolvida offline: {resolvido}'
        return f'linhas da tabela pedido: {n} (esperado 7)'
    passo('7_bolso_bd_sql', bolso_bd)
    def bolso_redes():
        menu(pg, '.menu-item[data-acao=bolso]'); pg.wait_for_timeout(1200)
        t = pg.locator('.bo-sub').first.inner_text()
        pg.locator('.bo-item[data-missao]').first.click(); pg.wait_for_timeout(500)
        ok = pg.locator('.bolso').inner_text()[:80].replace('\n',' | ')
        pg.locator('.bolso [data-acao="fechar"]').first.click(); pg.wait_for_timeout(300); return t + ' // ' + ok
    passo('8_bolso_redes', bolso_redes)
    def meudia2():
        menu(pg, '.menu-item:has-text("Meu dia")'); pg.wait_for_timeout(1500)
        pg.screenshot(path='/tmp/teste/ens-7-meudia-missoes.png')
        t = pg.locator('.dia-tile-lab').inner_text().replace('\n',' | ') + ' // colunas: ' + ' '.join(pg.locator('.dia-col-lab').all_inner_texts())
        pg.click('#btn-fechar-meu-dia'); pg.wait_for_timeout(300)
        t += ' // atalho: ' + (pg.locator('.home-atalho-dia').inner_text().replace('\n',' ') if pg.locator('.home-atalho-dia').count() else 'sem atalho')
        return t
    passo('8b_meu_dia_missoes', meudia2)
    def simulado():
        pg.evaluate("document.getElementById('btn-painel-simulado').click()"); pg.wait_for_timeout(1200)
        pg.click('[data-sm=aba][data-v=rapido]'); pg.click('[data-sm=rp-qtd][data-v="10"]'); pg.wait_for_timeout(300)
        r = pg.locator('.sm-resumo').inner_text()
        pg.click('[data-sm=aba-comecar]'); pg.wait_for_timeout(1500)
        pg.screenshot(path='/tmp/teste/ens-6-simulado.png')
        return r + ' // cronômetro visível: ' + str(pg.locator('#display-cronometro').is_visible())
    def bloco_offline():
        pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1200)
        t = pg.locator('.bd-tipo').inner_text().replace('\n',' | ')[:140]
        pg.screenshot(path='/tmp/teste/ens-9-bloco.png')
        pg.click('[data-bd=fechar]'); pg.wait_for_timeout(300); return t
    passo('8c_bloco_offline', bloco_offline)
    passo('9_simulado', simulado)
    def lab_so():
        pg.reload(); pg.wait_for_timeout(5000)
        pg.screenshot(path='/tmp/teste/ens-8-apos-reload.png')
        res['10a_retomar_simulado'] = pg.get_by_text('Continuar o simulado?').count() > 0
        pg.get_by_text('Descartar', exact=True).click(); pg.wait_for_timeout(500)
        menu(pg, '.menu-item[data-acao=laboratorio]'); pg.wait_for_timeout(2500)
        txt = pg.evaluate("document.body.innerText.slice(0,400)")
        return 'abriu' if ('Laboratório' in txt or 'Missões' in txt) else txt[:120]
    passo('10_laboratorio_celular', lab_so)
    # ---------------- VOLTA A INTERNET ----------------
    def tratar(route):
        req = route.request
        if req.method == 'POST' and 'historico_respostas' in req.url:
            try: posts.append(json.loads(req.post_data))
            except Exception: posts.append('?')
            route.fulfill(status=201, content_type='application/json', body='[]')
        elif 'auth/v1/token' in req.url:
            route.fulfill(status=200, content_type='application/json', body=json.dumps({**sessao, "access_token": "a.b.c", "expires_at": int(time.time())+3600}))
        elif req.method == 'GET':
            route.fulfill(status=200, content_type='application/json', body='[]', headers={'content-range': '0-0/0'})
        else:
            route.fulfill(status=200, content_type='application/json', body='[]')
    ctx.unroute('**/*.supabase.co/**'); ctx.route('**/*.supabase.co/**', tratar)
    ctx.set_offline(False); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(6000)
    res['11_fila_depois_da_volta'] = len(pg.evaluate("JSON.parse(localStorage.getItem('appEstudos_FilaNuvem')||'[]')"))
    res['11_registro'] = pg.evaluate("FocoProRegistro.texto()")[-700:]
    res['11_linhas_enviadas'] = sum(len(x) if isinstance(x, list) else 1 for x in posts)
    b.close()
finally:
    srv.terminate()
for k in sorted(res, key=lambda x: (int(''.join(c for c in x.split('_')[0] if c.isdigit())), x)): print(k, ':', res[k])
print('ERROS JS:', logs[:6])
