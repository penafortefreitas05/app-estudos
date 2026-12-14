# v283: a IA explica e reordena o "Agora" (função analista-ia simulada): botão, carregando, texto, ordem aplicada só entre
# as opções do app, id inventado ignorado, guardada ao reabrir, erro de limite, offline sem botão, "Agora" nos Relatórios.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8840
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
corpos_ia = []; modo = {'ia': 'ok'}
TEXTO_IA = 'Comece pelas misturadas: suas inéditas estão em 53%, abaixo da meta de 75%. Depois leia o cartão do dia.'
def rota(r):
    u = r.request.url
    if '/functions/v1/analista-ia' in u:
        if r.request.method == 'OPTIONS': r.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}); return
        corpos_ia.append(json.loads(r.request.post_data))
        h = {'content-type': 'application/json', 'access-control-allow-origin': '*'}
        if modo['ia'] == 'limite': r.fulfill(status=429, body=json.dumps({'ok': False, 'code': 'daily_limit', 'message': 'A IA já explicou o "Agora" 8 vezes hoje. A lista continua valendo; amanhã libera de novo.'}), headers=h); return
        time.sleep(0.8)
        r.fulfill(status=200, body=json.dumps({'ok': True, 'ordem': ['misturadas', 'inventado', 'passo-cartao'], 'texto': TEXTO_IA, 'assinatura': 'a' * 64, 'deCache': False}), headers=h); return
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
    abrir_bloco(pg)
    res['1_antes'] = [agora(pg)['principal'][:80], pg.locator('[data-bd="agora-ia"]').count()]
    pg.click('[data-bd="agora-ia"]'); pg.wait_for_timeout(300)
    res['2_carregando'] = pg.locator('.bd-agora-ia.carregando').count()
    pg.wait_for_timeout(1500)
    c = corpos_ia[-1]
    res['3_pacote'] = [c['tipo'], [o['id'] for o in c['opcoes']], sorted(c['contexto'].keys()), 'questao' in json.dumps(c).lower() and 'enunciado' in json.dumps(c).lower()]
    res['3_depois'] = agora(pg)
    res['3_texto_ia'] = pg.locator('.bd-agora-ia').inner_text().replace('\n', ' | ')
    sec(pg, 'ag2-ia-celular')
    pg.screenshot(path='/tmp/teste/ag2-ia-tela.png')
    # reabrir: usa a guardada, sem pedir de novo
    n = len(corpos_ia)
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    abrir_bloco(pg)
    res['4_reabrir_sem_pedir'] = [len(corpos_ia) == n, pg.locator('.bd-agora-ia').count(), agora(pg)['principal'][:60]]
    # Relatórios > Dia mostra o Agora com o texto da IA
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(2500)
    pg.click('[data-rel="aba"][data-v="dia"]'); pg.wait_for_timeout(400)
    res['5_relatorios'] = pg.locator('.rel-agora').inner_text().replace('\n', ' | ') if pg.locator('.rel-agora').count() else 'sem'
    pg.locator('.rel-agora').screenshot(path='/tmp/teste/ag2-relatorios.png')
    pg.click('[data-rel="abrir-bloco"]'); pg.wait_for_timeout(1500)
    res['5_abriu_bloco'] = [pg.locator('.rel-tela, .relatorios').count(), pg.locator('.bd-tela').count()]
    # o "Agora" muda (misturadas feitas): nova marca, o botão volta; erro de limite
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    pg.evaluate("""() => { const l = JSON.parse(localStorage.getItem('focopro_misturadas')); const h = JSON.parse(localStorage.getItem('appEstudos_Historico')); l.ids.forEach(id => { h[id] = Object.assign(h[id] || {}, { tentativas: 1, ultimaData: Date.now(), acertos: 1 }); }); localStorage.setItem('appEstudos_Historico', JSON.stringify(h)); }""")
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600)
        except Exception: pass
    modo['ia'] = 'limite'
    abrir_bloco(pg)
    res['6_mudou_volta_botao'] = pg.locator('[data-bd="agora-ia"]').count()
    pg.click('[data-bd="agora-ia"]'); pg.wait_for_timeout(1800)
    res['6_erro_limite'] = pg.locator('.bd-agora-ia-erro').inner_text() if pg.locator('.bd-agora-ia-erro').count() else 'sem'
    # offline: sem botão, com aviso
    ctx.set_offline(True)
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(300)
    abrir_bloco(pg)
    res['7_offline'] = [pg.locator('[data-bd="agora-ia"]').count(), pg.locator('.bd-agora-ia-off').inner_text() if pg.locator('.bd-agora-ia-off').count() else 'sem']
    sec(pg, 'ag2-pc-offline')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
