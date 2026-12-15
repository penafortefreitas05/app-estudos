# v291 OFFLINE: Aprender em níveis sem rede (service worker ativo, modo avião).
# v291: Aprender em níveis. Início (resumo, continuar, matérias, vídeos) → página da matéria (números, continuar,
# assuntos com busca e filtros) → abertura do assunto → cartões. Esc, celular, offline.
# Faixa nas Revisões, tela da limpeza, questões guardadas, volta pela abertura do assunto e pelo evento,
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8853
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
RE = ('Redes & Segurança da Informação', 'Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)'); DA = ('Direito Administrativo', 'Conceito, requisitos e atributos')
BD = ('Banco de Dados & Dados', 'Conceitos de SGBD'); BD2 = ('Banco de Dados & Dados', 'Normalização')
qs = []
def Q(pref, mat, ass, n):
    for i in range(n): qs.append({"id": f"{pref}{i}", "enunciado": f"{pref} {i}", "pergunta": f"{pref} {i}?", "alternativas": ["A","B","C","D"], "materia": mat, "assunto": ass, "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
Q('b', *BD, 6); Q('n', *BD2, 4); Q('r', *RE, 5)
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
agora = int(time.time() * 1000)
def reg(mat, ok): return {"acertos": 1 if ok else 0, "erros": 0 if ok else 1, "tentativas": 1, "ultimaResposta": 'certo' if ok else 'errado', "ultimaConfianca": "certeza", "recentes": [1 if ok else 0], "status": 'acerto' if ok else 'erro', "revisaoEm": None, "ultimaData": agora - 3 * 86400000, "materia": mat}
hist = {"b0": reg(BD[0], True), "b1": reg(BD[0], True), "b2": reg(BD[0], False), "r0": reg(RE[0], True)}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(400); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg, offline=False):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('appEstudos_AprenderAprendidos', JSON.stringify({'Redes & Segurança da Informação|Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)': {data: '2026-12-14', nivel: 0}}));
        localStorage.setItem('focopro_estudo_aberto', JSON.stringify({materia: 'Banco de Dados & Dados', assunto: 'Normalização', dia: new Date().toLocaleDateString('sv-SE'), em: Date.now()}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def aprender(pg): pg.evaluate("document.getElementById('btn-aprender-barra').click()"); pg.wait_for_timeout(2500)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='allow', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg)
    pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.reload(); pg.wait_for_timeout(5000)
    res['0_sw'] = pg.evaluate("!!navigator.serviceWorker.controller")
    res['0_cache_tem_css'] = pg.evaluate("caches.keys().then(ks => Promise.all(ks.map(k => caches.open(k).then(c => c.match('./css/aprender.css').then(r => !!r))))).then(v => v.some(Boolean))")
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(6000)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
    aprender(pg)
    res['1_abriu'] = pg.locator('.aprender-tela').count()
    res['1_estilo_aplicado'] = pg.evaluate("getComputedStyle(document.querySelector('.at-materias')).display")
    res['1_materias'] = pg.locator('.at-materia').count()
    pg.locator('.at-materia').filter(has_text='Banco de Dados').first.click(); pg.wait_for_timeout(900)
    res['2_assuntos'] = pg.locator('.at-assunto').count()
    res['2_frase'] = pg.locator('.at-assunto-frase').count()
    pg.locator('.at-assunto').filter(has_text='Conceitos de SGBD').first.click(); pg.wait_for_timeout(1500)
    res['3_abertura'] = pg.locator('.ab-tela').count()
    tela(pg, 'ap-offline')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
