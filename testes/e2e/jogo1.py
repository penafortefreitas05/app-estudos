# Ensaio do embarque (01/12): service worker de verdade, rede cortada, telas do navio no celular (412px)
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8841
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


def shot(pg, nome): pg.screenshot(path=f'/tmp/teste/pj-{nome}.png')
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: logs.append('CONSOLE ' + m.text[:160]) if m.type == 'error' else None)
    ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate("""async ([k,s,pac]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', '{}');
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote])
    pg.reload(); pg.wait_for_timeout(4000)
    for t in ('Descartar','Pular','Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(200)
        except Exception: pass
    # entrada pelo bolso
    pg.evaluate("import('./js/lab/bolso.js').then(m => m.abrirBolso())"); pg.wait_for_timeout(800)
    shot(pg, '0-bolso')
    pg.click('.bo-jogo'); pg.wait_for_timeout(900)
    shot(pg, '1-campanha')
    pg.click('[data-missao="b2-gateway"]'); pg.wait_for_timeout(900)
    shot(pg, '2-chamado')
    pg.click('[data-acao="investigar"]'); pg.wait_for_timeout(500)
    shot(pg, '3-investigar')
    testes = pg.locator('.pj-teste'); res['testes'] = testes.all_inner_texts()
    testes.nth(0).click(); pg.wait_for_timeout(700); shot(pg, '4-animando'); pg.wait_for_timeout(6000)
    res['legenda_ok'] = pg.inner_text('.pj-legenda')
    alvo = [i for i, t in enumerate(res['testes']) if '10.11' in t or 'Adm1' in t]
    testes.nth(alvo[0] if alvo else 1).click(); pg.wait_for_timeout(900); shot(pg, '5-animando-falha'); pg.wait_for_timeout(6000)
    res['legenda_falha'] = pg.inner_text('.pj-legenda'); res['marco'] = pg.locator('.pj-marco').count()
    shot(pg, '6-parou')
    pg.click('.pj-marco'); pg.wait_for_timeout(500); res['nota'] = pg.inner_text('.pj-nota') if pg.locator('.pj-nota').count() else None
    shot(pg, '7-nota')
    pg.locator('.pj-acao').first.click(); pg.wait_for_timeout(500); shot(pg, '8-ipconfig')
    pg.click('[data-acao="diagnosticar"]'); pg.wait_for_timeout(500); shot(pg, '9-diagnosticar')
    pg.click('[data-diag="0"]'); pg.wait_for_timeout(700); shot(pg, '10-erro')
    res['erro'] = pg.inner_text('.pj-erro')[:300]
    pg.click('[data-acao="fecharErro"]'); pg.wait_for_timeout(300)
    pg.click('[data-diag="1"]'); pg.wait_for_timeout(600); shot(pg, '11-certo')
    pg.click('[data-acao="consertar"]'); pg.wait_for_timeout(500); shot(pg, '12-consertar')
    pg.click('[data-fix="1"]'); pg.wait_for_timeout(8000); shot(pg, '13-conserto-errado')
    res['erro_fix'] = pg.inner_text('.pj-erro')[:240] if pg.locator('.pj-erro').count() else None
    pg.click('[data-acao="fecharErro"]'); pg.wait_for_timeout(300)
    pg.click('[data-fix="0"]'); pg.wait_for_timeout(2600); shot(pg, '14-conserto-certo-animando'); pg.wait_for_timeout(2600); pg.wait_for_selector('.pj-resolvido-faixa', timeout=15000); pg.wait_for_timeout(700); shot(pg, '14b-resolvido'); pg.wait_for_timeout(3000)
    shot(pg, '15-fechamento')
    pg.click('[data-q="E"]'); pg.wait_for_timeout(1500); shot(pg, '16-resultado')
    res['resultado'] = pg.inner_text('.pj-corpo')[-420:]
    res['prog'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_lab_jogo_missoes')||'{}')")
    res['vidas'] = pg.locator('.pj-vida:not(.perdida)').count()
    pg.click('[data-acao="campanha"]'); pg.wait_for_timeout(600); shot(pg, '17-campanha-depois')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
