# v281: Misturadas do dia no Bloco do dia. Só assuntos já estudados (fora o do Bloco), inéditas, matérias alternadas,
# Modo Foco com as 10, progresso ao responder, lista igual ao reabrir, concluída, offline, computador.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8838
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
    res['0_hist_no_app'] = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('appEstudos_Historico')||'{}')).length")
    abrir_bloco(pg)
    res['1_secao'] = pg.locator('.bd-mist').inner_text().replace('\n', ' | ') if pg.locator('.bd-mist').count() else 'sem'
    l = pg.evaluate("JSON.parse(localStorage.getItem('focopro_misturadas'))")
    por = {q['id']: q for q in qs}
    res['1_lista'] = [len(l['ids']), l['ineditas'], l['retencao'], l['assuntos']]
    res['1_so_estudados'] = sorted({por[i]['assunto'] for i in l['ids']})
    res['1_nenhuma_respondida'] = all(i not in hist for i in l['ids'])
    mats = [por[i]['materia'] for i in l['ids']]
    res['1_materias_seguidas_iguais'] = sum(1 for i in range(1, len(mats)) if mats[i] == mats[i-1])
    secao(pg, 'mx-bloco')
    # faz 3 e sai
    pg.click('.bd-mist [data-bd="misturadas"]'); pg.wait_for_timeout(1200)
    res['2_foco'] = [pg.evaluate("document.body.classList.contains('modo-foco')"), pg.evaluate("(document.querySelector('.foco-titulo, .foco-barra-titulo, [class*=foco] [class*=titulo]')||{}).innerText||''")[:60]]
    tela(pg, 'mx-foco')
    pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
    for i in range(3):
        pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
        card = pg.locator('.card-questao:visible').first
        card.locator('.opcao-item[data-letra="B"]').click(); card.locator('.btn-responder[data-confianca="certeza"]').click(); pg.wait_for_timeout(900)
        for t in ('Pular',):
            try: pg.get_by_text(t, exact=True).first.click(timeout=500)
            except Exception: pass
        nx = pg.locator('button:has-text("Próxima questão")')
        pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
        if nx.count(): nx.first.click(); pg.wait_for_timeout(500)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    abrir_bloco(pg)
    res['3_progresso'] = pg.locator('.bd-mist .bd-seq-conta').inner_text()
    res['3_botao'] = pg.locator('.bd-mist [data-bd="misturadas"]').inner_text()
    res['3_mesma_lista'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_misturadas')).ids") == l['ids']
    secao(pg, 'mx-progresso')
    # marca as outras como respondidas hoje: concluída
    pg.evaluate("""(ids) => { const h = JSON.parse(localStorage.getItem('appEstudos_Historico')); ids.forEach(id => { h[id] = Object.assign(h[id] || {}, { tentativas: (h[id] && h[id].tentativas || 0) + 1, ultimaData: Date.now(), acertos: 1 }); }); localStorage.setItem('appEstudos_Historico', JSON.stringify(h)); }""", l['ids'])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600)
        except Exception: pass
    abrir_bloco(pg)
    res['4_feitas'] = pg.locator('.bd-mist').inner_text().replace('\n', ' | ')[:200]
    secao(pg, 'mx-feitas')
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    # offline e computador: amanhã (lista nova) não dá para simular aqui; offline abre igual
    ctx.set_offline(True)
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(300)
    pg.evaluate("localStorage.removeItem('focopro_misturadas')")
    abrir_bloco(pg)
    res['5_offline_pc'] = pg.locator('.bd-mist .bd-linha').first.inner_text()[:120]
    secao(pg, 'mx-pc')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
