# v279: Regra 3 (avançar ou repetir por assunto) no Bloco do dia. Cache v2 refeito sozinho ao abrir o Bloco com internet,
# estados por assunto conferidos com a conta em Python, botões Teoria/Praticar, marcas no seletor, resposta offline, computador.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8836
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
linhas.sort(key=lambda l: l['created_at'])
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
def tela(pg, nome): pg.wait_for_timeout(400); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=False)
def secao(pg, nome):
    pg.locator('.bd-focar').scroll_into_view_if_needed(); pg.wait_for_timeout(300)
    pg.locator('.bd-focar').screenshot(path=f'/tmp/teste/{nome}.png')
def abrir_bloco(pg):
    pg.evaluate("document.querySelector('.bd-tela')?.querySelector('[data-bd=\"fechar\"]')?.click()")
    pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(3500)
def esperado():
    # a Regra 3 em Python, com os mesmos dados (sem "não sabia": nenhum chamado marcado)
    assunto = {q['id']: (q['materia'], q['assunto']) for q in qs}
    vista = {}; dias = {}
    for l in linhas:
        t = datetime.datetime.fromisoformat(l['created_at'].replace('Z', '+00:00')).astimezone(); d = t.date(); q = l['questao_id']
        teste = q not in vista or (d - vista[q]).days >= 7
        vista[q] = d
        k = assunto[q]; x = dias.setdefault(k, {}).setdefault(d, [0, 0, 0])
        if teste: x[0] += 1; x[1] += l['acertou']
        if l['confianca'] == 'certeza' and not l['acertou']: x[2] += 1
    out = {}
    for k, por_dia in dias.items():
        ses = sorted([(d, v) for d, v in por_dia.items() if v[0] >= 3], reverse=True)
        if not ses: continue
        u = ses[0][1]; p = ses[1][1] if len(ses) > 1 else None
        pu = round(u[1] * 100 / u[0]); pp = round(p[1] * 100 / p[0]) if p else None
        cerr = u[2] + (p[2] if p else 0)
        if pu < 60: e = 'teoria'
        elif pu < 75: e = 'repete'
        elif cerr: e = 'repete'
        elif p is None or pp < 75: e = 'confirma'
        else: e = 'avanca'
        out[k] = e
    cont = {}
    for e in out.values(): cont[e] = cont.get(e, 0) + 1
    return cont
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}, timezone_id='America/Sao_Paulo')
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
    # cache da v277/v278 (v2), sem os assuntos
    pg.evaluate("""(u) => localStorage.setItem('focopro_relatorio_dias', JSON.stringify({v:2, userId:u, cursor:'2026-12-12T20:00:00.000Z', atualizadoEm:Date.now(), q:{}, dias:{'2026-12-12':{n:5,ok:3,cOk:0,cErr:0,dOk:0,dErr:0,iN:0,iOk:0,rN:0,rOk:0,m:{},im:{}}}}))""", UID)
    pg.evaluate("(() => { const t = JSON.parse(localStorage.getItem('focopro_lab_dia_tipo') || '{}'); t.escolhido = 'novo'; localStorage.setItem('focopro_lab_dia_tipo', JSON.stringify(t)); })()")
    n0 = len(pedidos)
    pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(300)
    res['1_antes_da_nuvem'] = pg.inner_text('.bd-focar').replace('\n', ' ')[:160]
    pg.wait_for_timeout(3500)
    c = pg.evaluate("JSON.parse(localStorage.getItem('focopro_relatorio_dias'))")
    res['1_refez_sozinho'] = [c['v'], len(pedidos) > n0, 'gte' not in [x for x in pedidos[n0:] if 'confianca' in x][0]]
    res['1_dias_com_ia'] = sum(1 for d in c['dias'].values() if d.get('ia'))
    cont_app = {e: int(x.split()[0]) for e, x in zip(
        pg.eval_on_selector_all('.bd-r3-n', "els => els.map(e => e.className.split('bd-r3-').pop())"),
        pg.locator('.bd-r3-n').all_inner_texts())}
    res['2_contagem_app'] = cont_app; res['2_contagem_python'] = esperado()
    res['2_primeiros'] = [x.replace('\n', ' | ')[:170] for x in pg.locator('.bd-focar .bd-focar-li').all_inner_texts()[:3]]
    res['2_botoes'] = pg.locator('.bd-focar [data-bd^="r3-"]').all_inner_texts()[:4]
    secao(pg, 'r3-bloco')
    # seletor de assunto com as marcas
    pg.locator('[data-bd="escolher-bloco"]').first.click(); pg.wait_for_timeout(500)
    res['3_marcas_no_seletor'] = pg.locator('.sa-r3').count()
    res['3_exemplo'] = pg.locator('.sa-item:has(.sa-r3)').first.inner_text().replace('\n', ' ')
    tela(pg, 'r3-seletor')
    pg.click('[data-sa="fechar"]'); pg.wait_for_timeout(300)
    # Praticar no primeiro "repetir" (ou Teoria no primeiro)
    alvo = pg.locator('.bd-focar [data-bd="r3-praticar"]').first if pg.locator('.bd-focar [data-bd="r3-praticar"]').count() else pg.locator('.bd-focar [data-bd="r3-ir"]').first
    qual = alvo.inner_text()
    alvo.click(); pg.wait_for_timeout(1500)
    res['4_clicou'] = qual; res['4_bloco_fechou'] = pg.locator('.bd-tela').count() == 0
    res['4_tela_depois'] = pg.evaluate("(document.querySelector('.titulo-secao, h2:not([hidden]), .at-titulo') || {}).innerText || ''")[:80]
    tela(pg, 'r3-depois-do-botao')
    # computador
    pg.goto(URL); pg.wait_for_timeout(3500)
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(400)
    for t in ('Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600)
        except Exception: pass
    pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1500)
    secao(pg, 'r3-bloco-pc')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
