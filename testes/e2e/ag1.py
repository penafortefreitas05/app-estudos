# v282: "Agora" no topo do Bloco do dia: principal + extras pelos dados, botões que levam a cada lugar (fila, misturadas,
# cartões, jogo no celular), dia sem nada a fazer, offline, computador.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8839
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
UID = "00000000-0000-0000-0000-000000000001"
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": UID, "email": "t@e.com"}}
MATS = ['Português','Raciocínio Lógico & Matemática','Direito Administrativo','Redes & Segurança da Informação','Banco de Dados & Dados','Sistemas Operacionais & Hardware','Engenharia de Software & Agilidade']
qs = [{"id": f"q{n}", "enunciado": f"Questão {n}", "pergunta": f"Questão {n}: qual a B?", "alternativas": ["A","B","C","D"], "materia": MATS[n % len(MATS)], "banca":"T", "nivel": 1, "tags":[], "concursos":["ti"], "assunto": f"Assunto {n % 14}", "tipo": "multipla_escolha"} for n in range(1, 200)]
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
hoje = datetime.date.today()
# nuvem simulada: 29/10 até ontem, ~1.300 respostas, Redes melhorando, Português caindo
rnd = random.Random(7); linhas = []
d = datetime.date(2026, 10, 29)
while d < hoje:
    if rnd.random() < 0.8:
        for i in range(rnd.randint(15, 50)):
            m = rnd.choice(MATS); prog = (d - datetime.date(2026, 10, 29)).days / 45
            base = {'Redes & Segurança da Informação': 0.5 + 0.3 * prog, 'Português': 0.75 - 0.2 * prog}.get(m, 0.62)
            ok = rnd.random() < base
            conf = 'certeza' if rnd.random() < (0.7 if ok else 0.35) else 'duvida'
            hh = rnd.randint(8, 22)
            momento = datetime.datetime(d.year, d.month, d.day, hh, rnd.randint(0, 59))
            linhas.append({"questao_id": f"q{rnd.randint(1, 199)}", "materia": m, "acertou": ok, "confianca": conf,
                           "created_at": momento.astimezone(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')})
    d += datetime.timedelta(days=1)
linhas = []   # sem nuvem: o histórico vem do aparelho
res = {}; logs = []; pedidos = []
def rota(r):
    u = r.request.url
    if 'historico_respostas' in u and r.request.method == 'GET':
        pedidos.append(unquote(u.split('?', 1)[1]))
        q = unquote(u)
        gte = q.split('created_at=gte.')[1].split('&')[0] if 'created_at=gte.' in q else None
        sel = [l for l in linhas if not gte or l['created_at'] >= gte.replace('+00:00', 'Z')]
        a = int(q.split('offset=')[1].split('&')[0]) if 'offset=' in q else 0; b = a + (int(q.split('limit=')[1].split('&')[0]) if 'limit=' in q else 1000) - 1  # o supabase-js pagina por offset/limit na URL
        r.fulfill(status=200, body=json.dumps(sel[a:b + 1]), headers={'content-type': 'application/json'})
    elif 'retratos_diarios' in u and r.request.method == 'POST':
        r.fulfill(status=201, body='[]', headers={'content-type': 'application/json'})
    else: r.abort()
def tela(pg, nome): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=False)
def secao(pg, nome):
    pg.locator('.bd-mist').scroll_into_view_if_needed(); pg.wait_for_timeout(250)
    pg.locator('.bd-mist').screenshot(path=f'/tmp/teste/{nome}.png')
def abrir_bloco(pg):
    pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1500)
# histórico: estudou 5 assuntos (3 respondidas em cada), 10 dias atrás
estudados = ['Assunto 0', 'Assunto 1', 'Assunto 2', 'Assunto 3', 'Assunto 4']
dez = int((time.time() - 10 * 86400) * 1000)
hist = {}
for q in qs:
    if q['assunto'] in estudados and sum(1 for k in hist if any(x['id'] == k and x['assunto'] == q['assunto'] for x in qs)) < 3:
        hist[q['id']] = {"acertos": 1, "erros": 0, "tentativas": 1, "ultimaResposta": "certo", "recentes": [1], "status": "aprendendo", "nivel": 1, "ultimaData": dez, "materia": q['materia']}
def agora(pg):
    return {'principal': pg.locator('.bd-agora-principal').inner_text().replace('\n', ' | ') if pg.locator('.bd-agora-principal').count() else pg.locator('.bd-agora').inner_text().replace('\n', ' | '),
            'extras': [x.replace('\n', ' | ')[:110] for x in pg.locator('.bd-agora-extra').all_inner_texts()]}
def sec(pg, nome):
    pg.locator('.bd-agora').screenshot(path=f'/tmp/teste/{nome}.png')
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}, timezone_id='America/Sao_Paulo')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    ctx.route('**/*.supabase.co/**', rota)
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h)); localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    res['0_fila'] = pg.evaluate("(document.getElementById('contador-revisao')||{}).textContent")
    abrir_bloco(pg)
    res['1_primeira_secao'] = pg.evaluate("document.querySelector('.bd-corpo, .bd-tela .bd-sec')?.closest('.bd-tela')?.querySelector('.bd-sec')?.className")
    res['1_celular'] = agora(pg)
    sec(pg, 'ag-celular')
    pg.screenshot(path='/tmp/teste/ag-celular-tela.png')
    # botão principal
    btn = pg.locator('.bd-agora-principal .bd-agora-btn')
    res['2_botao'] = [btn.inner_text(), btn.get_attribute('data-bd')]
    btn.click(); pg.wait_for_timeout(1200)
    res['2_depois'] = [pg.locator('.bd-tela').count(), pg.evaluate("document.body.className")[:80]]
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    pg.goto(URL); pg.wait_for_timeout(4000)
    for t in ('Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600)
        except Exception: pass
    # misturadas pelo Agora
    abrir_bloco(pg)
    m = pg.locator('.bd-agora [data-bd="misturadas"]')
    res['3_misturadas_no_agora'] = m.count()
    if m.count():
        m.first.click(); pg.wait_for_timeout(1200)
        res['3_foco'] = pg.evaluate("document.body.classList.contains('modo-foco')")
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    # jogo (celular) pelo Agora
    pg.goto(URL); pg.wait_for_timeout(4000)
    abrir_bloco(pg)
    j = pg.locator('.bd-agora [data-bd="agora-ir"]').filter(has_text='Jogar')
    res['4_jogo_no_celular'] = j.count()
    # computador: sem jogo; offline
    ctx.set_offline(True)
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(400)
    abrir_bloco(pg)
    res['5_pc_offline'] = agora(pg)
    sec(pg, 'ag-pc')
    # tudo feito: sem fila, sem passo, sem misturadas
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
