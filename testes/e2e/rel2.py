# Leitura da IA nos Relatórios (fatia 3), com a função analista-ia simulada.
# Base: rel1.py (fatia 2): abre pelo menu, lê a nuvem (simulada), Dia/Semana/Mês, toque na barra,
# offline com o que ficou guardado + respostas deste aparelho, segunda abertura só busca do último dia.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8833
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
UID = "00000000-0000-0000-0000-000000000001"
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": UID, "email": "t@e.com"}}
MATS = ['Português','Raciocínio Lógico & Matemática','Direito Administrativo','Redes & Segurança da Informação','Banco de Dados & Dados','Sistemas Operacionais & Hardware','Engenharia de Software & Agilidade']
qs = [{"id": f"q{n}", "enunciado": f"Questão {n}", "pergunta": f"Questão {n}: qual a B?", "alternativas": ["A","B","C","D"], "materia": MATS[n % len(MATS)], "banca":"T", "nivel": 1, "tags":[], "concursos":["ti"], "assunto": "A", "tipo": "multipla_escolha"} for n in range(1, 200)]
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
linhas.sort(key=lambda l: l['created_at'])
res = {}; logs = []; corpos_ia = []; modo = {'ia': 'ok'}
TEXTO = "Semana em andamento com **acerto de 58%**, praticamente igual à anterior.\n\nOs 12 erros com certeza pesam mais que o volume: passe por eles no **Caderno de erros** antes de abrir assunto novo."
def rota(r):
    u = r.request.url
    if '/functions/v1/analista-ia' in u:
        if r.request.method == 'OPTIONS': r.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}); return
        corpos_ia.append(json.loads(r.request.post_data))
        h = {'content-type': 'application/json', 'access-control-allow-origin': '*'}
        if modo['ia'] == 'limite': r.fulfill(status=429, body=json.dumps({'ok': False, 'code': 'daily_limit', 'message': 'Você já pediu 6 leituras novas hoje. Amanhã libera de novo; as que já foram feitas continuam abrindo.'}), headers=h)
        else: time.sleep(0.8); r.fulfill(status=200, body=json.dumps({'ok': True, 'texto': TEXTO, 'assinatura': 'a' * 64, 'criadoEm': '2026-12-12T13:40:00Z', 'deCache': False}), headers=h)
    elif 'relatorios_ia' in u:
        r.fulfill(status=200, body='[]', headers={'content-type': 'application/json'})
    elif 'historico_respostas' in u and r.request.method == 'GET':
        q = unquote(u)
        gte = q.split('created_at=gte.')[1].split('&')[0] if 'created_at=gte.' in q else None
        sel = [l for l in linhas if not gte or l['created_at'] >= gte.replace('+00:00', 'Z')]
        a = int(q.split('offset=')[1].split('&')[0]) if 'offset=' in q else 0; b = a + (int(q.split('limit=')[1].split('&')[0]) if 'limit=' in q else 1000) - 1  # o supabase-js pagina por offset/limit na URL
        r.fulfill(status=200, body=json.dumps(sel[a:b + 1]), headers={'content-type': 'application/json'})
    elif 'retratos_diarios' in u and r.request.method == 'POST':
        r.fulfill(status=201, body='[]', headers={'content-type': 'application/json'})
    else: r.abort()
def abrir(pg):
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(3000)
def todo(pg, nome):
    h = pg.evaluate("document.querySelector('.rel').scrollHeight"); pg.set_viewport_size({'width': pg.viewport_size['width'], 'height': min(h, 3400)}); pg.wait_for_timeout(300)
    pg.screenshot(path=f'/tmp/teste/{nome}.png'); pg.set_viewport_size({'width': pg.viewport_size['width'], 'height': 900})
def chaves(o, pref=''):
    out = []
    if isinstance(o, dict):
        for k, v in o.items(): out.append(pref + k); out += chaves(v, pref + k + '.')
    elif isinstance(o, list):
        for v in o: out += chaves(v, pref)
    return out
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    ctx.route('**/*.supabase.co/**', rota)
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', '{}'); localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    res['0_tipo_de_hoje'] = pg.evaluate("(JSON.parse(localStorage.getItem('focopro_lab_dia_tipo')||'null')||{}).sugerido")
    abrir(pg)
    res['1_botao'] = pg.inner_text('.rel-leit .rel-pedir') if pg.locator('.rel-leit .rel-pedir').count() else None
    tela_antes = pg.locator('.rel-leit').screenshot(path='/tmp/teste/ia-antes.png')
    pg.click('.rel-leit .rel-pedir'); pg.wait_for_timeout(300)
    res['2_carregando'] = pg.locator('.rel-ia-carregando').count() == 1
    pg.wait_for_timeout(1500)
    res['2_texto'] = pg.inner_text('.rel-ia-texto')[:80]
    res['2_negrito'] = pg.locator('.rel-ia-texto b').count()
    res['2_meta'] = pg.inner_text('.rel-leit .rel-ia-meta')
    c0 = corpos_ia[0]
    ks = set(chaves(c0))
    res['3_pacote_tipo'] = [c0['tipo'], c0['de'], c0['parcial'], c0['atual']['n']]
    res['3_sem_questao_ou_gabarito'] = not any(x in ' '.join(ks).lower() for x in ('questao', 'gabarito', 'enunciado', 'alternativ', 'resposta_usuario'))
    res['3_tamanho_bytes'] = len(json.dumps(c0))
    res['3_medidas_no_pacote'] = sorted((c0.get('medidas') or {}).keys())  # v278
    todo(pg, 'ia-semana')
    pg.click('[data-rel="fechar"]'); abrir(pg)
    res['4_reabre_sem_pedir'] = [len(corpos_ia), pg.locator('.rel-ia-texto').count(), pg.locator('.rel-leit .rel-pedir').count()]
    pg.click('[data-rel="aba"][data-v="dia"]'); pg.wait_for_timeout(300)
    res['5_dia_titulo'] = pg.inner_text('.rel-ia-tit')
    pg.click('.rel-leit .rel-pedir'); pg.wait_for_timeout(1800)
    cd = corpos_ia[-1]
    res['5_pacote_dia'] = {'tipo': cd['tipo'], 'de': cd['de'], 'hoje': cd.get('hoje'), 'atual_n(ontem)': cd['atual']['n'], 'ultimos7_n': (cd.get('ultimos7') or {}).get('n')}
    pg.click('[data-rel="ant"]'); res['5_ontem_sem_ia'] = pg.inner_text('.rel-leit .rel-vazio-sec')
    pg.click('[data-rel="aba"][data-v="mes"]'); modo['ia'] = 'limite'
    pg.click('.rel-leit .rel-pedir'); pg.wait_for_timeout(1500)
    res['6_erro_limite'] = pg.inner_text('.rel-ia-erro')
    res['6_botao_volta'] = pg.locator('.rel-leit .rel-pedir').count()
    pg.click('[data-rel="fechar"]')
    ctx.set_offline(True); abrir(pg)
    res['7_off_semana'] = [pg.locator('.rel-ia-texto').count(), pg.inner_text('.rel-leit .rel-ia-meta').replace('\n', ' ')]
    pg.click('[data-rel="aba"][data-v="mes"]')
    res['7_off_mes'] = pg.inner_text('.rel-leit .rel-ia-meta')
    pg.locator('.rel-leit').screenshot(path='/tmp/teste/ia-offline-mes.png')
    pg.click('[data-rel="aba"][data-v="semana"]'); pg.click('[data-rel="fechar"]')
    ctx.set_offline(False)
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(400)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(2500)
    pg.screenshot(path='/tmp/teste/ia-semana-pc.png')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
