# Ensaio do embarque (01/12): service worker de verdade, rede cortada, telas do navio no celular (412px)
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8814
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
notas = json.load(open('/mnt/user-data/uploads/f1429004-focopro-aprender-2026-12-10.json'))['laboratorio']['focopro_notas_aulas']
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
    pg.goto(URL); pg.wait_for_timeout(1500); pg.evaluate('([l, n]) => { window.__lab = l; window.__notas = n; }', [labseed, notas])
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h)); localStorage.setItem('focopro_lab_missoes', JSON.stringify(window.__lab)); localStorage.setItem('focopro_notas_aulas', JSON.stringify(window.__notas));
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


    def concluido():
        hoje = pg.evaluate("new Date().toLocaleDateString('sv')")
        pg.evaluate("""(h) => { localStorage.setItem('focopro_lab_dia_passos', JSON.stringify({dia: h, feitos: ['revisar','anotacoes','cartao','fechamento','caderno','refazer','erros-bloco','rever','questoes','retestes','simulado','analise','reestudar']}));
            const t = JSON.parse(localStorage.getItem('focopro_lab_dia_tipo') || 'null') || {dia: h, sugerido: 'leve', motivo: ''}; t.dia = h; t.escolhido = 'leve'; localStorage.setItem('focopro_lab_dia_tipo', JSON.stringify(t)); }""", hoje)
        recarregar(); pg.wait_for_timeout(800)
        pg.screenshot(path='/tmp/teste/t1-concluido.png')
        txt = pg.locator('.cartao-hoje').inner_text().replace('\n',' | ')[:220]
        abrir_bloco(); pg.wait_for_timeout(400)
        ok = pg.locator('.bd-ok').inner_text() if pg.locator('.bd-ok').count() else 'sem bd-ok'
        pg.locator('.bd-ok').scroll_into_view_if_needed() if pg.locator('.bd-ok').count() else None
        pg.screenshot(path='/tmp/teste/t1-bloco-ok.png')
        return txt + ' || BLOCO: ' + ok
    passo('A_concluido', concluido)
    def carregando():
        p2 = ctx.new_page()
        p2.route('**/js/app.js', lambda r: (time.sleep(2.5), r.continue_()))
        p2.goto(f'http://127.0.0.1:{PORTA}/'); p2.wait_for_timeout(1200)
        p2.screenshot(path='/tmp/teste/t1-carregando.png')
        t = p2.locator('.carregando-marca').count()
        p2.close(); return f'loader visível antes do JS: {t}'
    passo('B_carregando', carregando)
    b.close()
finally:
    srv.terminate()
for k in sorted(res): print(k, ':', res[k]); print()
print('ERROS JS:', [l for l in logs if 'beforeunload' not in l][:10])
