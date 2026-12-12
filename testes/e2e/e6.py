# Ensaio do embarque (01/12): service worker de verdade, rede cortada, telas do navio no celular (412px)
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8795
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
for k in range(1, 60, 9):
    hist[f"q{k}"].update(erros=3, tentativas=3, acertos=0)
for k in range(2, 40, 4):
    hist[f"q{k}"] = dict(acertos=4, erros=1, tentativas=5, recentes=[1,1,1,1], nivel=2, anotacao="", ultimaData=ontem, ultimaResposta='certo', ultimaConfianca='certeza', status='superado', revisaoEm='2026-12-20')
ontemd = (datetime.date.today()-datetime.timedelta(days=1)).isoformat(); anteontem = (datetime.date.today()-datetime.timedelta(days=2)).isoformat()
diaslog = [{"dia": anteontem, "sugerido": "novo", "progresso": {"tipo":"novo","feitos":5,"total":5,"miolo":True}}, {"dia": ontemd, "sugerido": "erros", "motivo": "x", "progresso": {"tipo":"erros","feitos":1,"total":4,"miolo":False}}]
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
    pg.goto(URL); pg.wait_for_timeout(1500); pg.evaluate('([l, g]) => { window.__lab = l; window.__log = g; }', [labseed, diaslog])
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h)); localStorage.setItem('focopro_lab_missoes', JSON.stringify(window.__lab)); localStorage.setItem('focopro_lab_dia_log', JSON.stringify(window.__log));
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

    texto = open('/tmp/teste/nota-p3.txt').read()
    def topo():
        return pg.evaluate("""() => { const vis = [...document.querySelectorAll('[role=dialog], .tela, .overlay, section, .bolso, .anot, .at-tela, .ce-tela, .sm-painel, .bd-tela, .rv-tela, .lab, main')]
            .filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 200 && r.height > 200 && s.display !== 'none' && s.visibility !== 'hidden'; });
            const e = document.elementFromPoint(206, 260); const c = e && (e.closest('[role=dialog]') || e.closest('section') || e);
            return (c ? c.innerText : '').replace(/\\s+/g,' ').slice(0,110); }""")
    def recarregar():
        pg.reload(); pg.wait_for_timeout(4500)
        if pg.get_by_text('Descartar', exact=True).count():
            pg.get_by_text('Descartar', exact=True).click(); pg.wait_for_timeout(400)
        for t in ('Pular','Entendi'):
            try: pg.get_by_text(t, exact=True).click(timeout=800); pg.wait_for_timeout(200)
            except Exception: pass
    def abrir_bloco():
        pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1000)

    def bloco():
        recarregar(); abrir_bloco()
        pg.screenshot(path='/tmp/teste/e6-bloco-topo.png')
        pg.screenshot(path='/tmp/teste/e6-bloco-inteiro.png', full_page=True)
        txt = pg.locator('.bd-tipo').inner_text().replace('\n',' ')
        passos = pg.locator('.bd-passo b').all_inner_texts()
        reest = pg.locator('.bd-reest .bd-h').inner_text() if pg.locator('.bd-reest').count() else 'sem'
        sem = pg.locator('.bd-semana .bd-sem-grade').first.evaluate("o => [...o.children].map(li => li.getAttribute('aria-label')).join(' | ')")
        focar = pg.locator('.bd-focar').inner_text().replace('\n',' ')[:300] if pg.locator('.bd-focar').count() else 'sem'
        return f'TIPO: {txt[:330]} || PASSOS: {passos} || {reest} || SEMANA: {sem} || FOCAR: {focar}'
    passo('A_bloco', bloco)
    def semanas():
        pg.locator('.bd-sem-mais').evaluate("e => e.open = true"); pg.wait_for_timeout(200)
        pg.locator('.bd-semana').screenshot(path='/tmp/teste/e6-semanas.png')
        return pg.locator('.bd-sem-rot').all_inner_texts()
    passo('B_3semanas', semanas)
    def manter():
        pg.locator('[data-bd=pend][data-v=manter]').click(); pg.wait_for_timeout(500)
        t = pg.locator('.bd-tipo').inner_text().replace('\n',' ')[:200]
        return t + ' // pendência some: ' + str(pg.locator('.bd-pend').count() == 0)
    passo('C_manter', manter)
    def estudei():
        antes = pg.evaluate("Object.values(JSON.parse(localStorage.getItem('appEstudos_Historico'))).filter(h=>h.travada).length")
        rev_antes = pg.locator('#contador-revisao').inner_text() if pg.locator('#contador-revisao').count() else '?'
        pg.locator('[data-bd=reestudar-ok]').first.click(); pg.wait_for_timeout(800)
        depois = pg.evaluate("Object.values(JSON.parse(localStorage.getItem('appEstudos_Historico'))).filter(h=>h.travada).length")
        toast = pg.locator('.toast, .notificacao, [role=status]').all_inner_texts()
        pg.screenshot(path='/tmp/teste/e6-estudei.png')
        passo_ok = pg.locator('.bd-passo.feito b').all_inner_texts()
        return f'travadas salvas {antes} -> {depois}; toast {toast[:2]}; passos feitos {passo_ok}; contador revisão antes {rev_antes}'
    passo('D_estudei', estudei)
    def ler():
        pg.locator('[data-bd=reestudar-ir]').first.click(); pg.wait_for_timeout(1500)
        pg.screenshot(path='/tmp/teste/e6-ler.png'); return topo()
    passo('E_ler_no_aprender', ler)
    def recarga():
        recarregar()
        n = pg.evaluate("Object.values(JSON.parse(localStorage.getItem('appEstudos_Historico'))).filter(h=>h.travada).length")
        abrir_bloco(); t = pg.locator('.bd-tipo').inner_text().replace('\n',' ')[:120]
        return f'travadas após recarregar: {n}; tipo mantido: {t}'
    passo('F_recarregar', recarga)
    def revisoes():
        recarregar(); menu(pg, '.menu-item[data-acao=revisoes]'); pg.wait_for_timeout(1000)
        return pg.locator('.rv-hero').inner_text().replace('\n',' ')[:120]
    passo('G_revisoes', revisoes)
    def meudia():
        recarregar(); menu(pg, '.menu-item:has-text("Meu dia")'); pg.wait_for_timeout(1500)
        return pg.locator('.md-tipo').inner_text().replace('\n',' ')
    passo('H_meudia', meudia)
    def cartao():
        recarregar(); pg.screenshot(path='/tmp/teste/e6-home.png')
        return pg.locator('.hoje-tipo').inner_text().replace('\n',' ') if pg.locator('.hoje-tipo').count() else 'sem'
    passo('I_cartao_home', cartao)
    def pc():
        pg.set_viewport_size({'width': 1366, 'height': 768}); recarregar(); abrir_bloco()
        pg.screenshot(path='/tmp/teste/e6-pc.png'); pg.set_viewport_size({'width': 412, 'height': 900}); return 'ok'
    passo('J_pc', pc)
    b.close()
finally:
    srv.terminate()
for k in sorted(res): print(k, ':', res[k]); print()
print('ERROS JS:', [l for l in logs if 'beforeunload' not in l][:10])
