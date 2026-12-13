# v277: medidas do Protocolo nos Relatórios. Cache v1 refeito da nuvem (inéditas e retenção), cartões,
# prova do mês (erro, salvar, comparar, apagar), inéditas por matéria, resposta offline conta no Dia, backup.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8835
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
            linhas.append({"questao_id": f"q{rnd.randint(1, 700)}", "materia": m, "acertou": ok, "confianca": conf,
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
    pg.locator('.rel-med').scroll_into_view_if_needed(); pg.wait_for_timeout(300)
    pg.locator('.rel-med').screenshot(path=f'/tmp/teste/{nome}.png')
def abrir(pg):
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(3500)
def esperado():
    # a mesma conta em Python, para conferir o cache
    vista = {}; tot = {'iN': 0, 'iOk': 0, 'rN': 0, 'rOk': 0}
    for l in linhas:
        t = datetime.datetime.fromisoformat(l['created_at'].replace('Z', '+00:00')).astimezone()
        dia = t.date(); q = l['questao_id']
        if q not in vista: tot['iN'] += 1; tot['iOk'] += l['acertou']
        elif (dia - vista[q]).days >= 7: tot['rN'] += 1; tot['rOk'] += l['acertou']
        vista[q] = dia
    return tot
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
    # cache da v276 (v1), como está no aparelho dele hoje
    pg.evaluate("""(u) => localStorage.setItem('focopro_relatorio_dias', JSON.stringify({v:1, userId:u, cursor:'2026-12-12T20:00:00.000Z', atualizadoEm:1, dias:{'2026-12-12':{n:5,ok:3,cOk:0,cErr:0,dOk:0,dErr:0,m:{}}}}))""", UID)
    n_ped0 = len(pedidos)
    abrir(pg)
    rel_ped = [x for x in pedidos[n_ped0:] if 'materia' in x and 'confianca' in x]
    res['1_rebuild_sem_gte'] = bool(rel_ped) and 'gte' not in rel_ped[0]
    c = pg.evaluate("JSON.parse(localStorage.getItem('focopro_relatorio_dias'))")
    tot = {k: sum(x.get(k, 0) for x in c['dias'].values()) for k in ('iN', 'iOk', 'rN', 'rOk')}
    res['1_cache_v'] = c['v']; res['1_medidas_cache'] = tot; res['1_medidas_python'] = esperado()
    res['1_q_guardadas'] = len(c['q']); res['1_q_max_por_questao'] = max(len(v) for v in c['q'].values())
    res['1_tamanho_cache_kb'] = round(len(json.dumps(c)) / 1024, 1)
    res['2_cartoes'] = [x.replace('\n', ' | ') for x in pg.locator('.rel-med-c').all_inner_texts()]
    res['2_classes'] = pg.eval_on_selector_all('.rel-med-c', "els => els.map(e => e.className)")
    tela(pg, 'med-semana-topo'); secao(pg, 'med-semana')
    # prova do mês: erro, depois certo
    pg.click('[data-rel="prova-abrir"]'); pg.wait_for_timeout(300)
    pg.fill('input[name="nome"]', 'Bacen 2024 TI'); pg.fill('input[name="certos"]', '80'); pg.fill('input[name="errados"]', '50')
    pg.click('.rel-prova-form button[type="submit"]'); pg.wait_for_timeout(300)
    res['3_erro'] = pg.inner_text('.rel-prova-form [role="alert"]')
    res['3_valores_mantidos'] = [pg.input_value('input[name="nome"]'), pg.input_value('input[name="certos"]')]
    secao(pg, 'med-prova-erro')
    ontem = (hoje - datetime.timedelta(days=1)).isoformat()
    mes_passado = (hoje.replace(day=1) - datetime.timedelta(days=3)).isoformat()
    pg.fill('input[name="dia"]', mes_passado); pg.fill('input[name="certos"]', '62'); pg.fill('input[name="errados"]', '30')
    pg.click('.rel-prova-form button[type="submit"]'); pg.wait_for_timeout(400)
    res['3_periodo_apos_salvar_mes_passado'] = pg.inner_text('.rel-periodo')
    res['3_cartao_prova'] = pg.locator('.rel-med-c').nth(3).inner_text().replace('\n', ' | ')
    pg.click('[data-rel="prox"]'); pg.wait_for_timeout(300)
    res['3_semana_atual_falta_do_mes'] = pg.locator('.rel-med-c').nth(3).inner_text().replace('\n', ' | ')
    pg.click('[data-rel="prova-abrir"]'); pg.wait_for_timeout(200)
    pg.fill('input[name="dia"]', ontem if ontem[:7] == hoje.isoformat()[:7] else hoje.isoformat()); pg.fill('input[name="nome"]', 'Bacen 2024 TI (2ª vez)'); pg.fill('input[name="certos"]', '70'); pg.fill('input[name="errados"]', '25')
    pg.click('.rel-prova-form button[type="submit"]'); pg.wait_for_timeout(400)
    res['4_cartao_prova_comparada'] = pg.locator('.rel-med-c').nth(3).inner_text().replace('\n', ' | ')
    pg.locator('.rel-provas summary').click(); pg.wait_for_timeout(200)
    res['4_lista'] = pg.inner_text('.rel-provas ul').replace('\n', ' | ')
    secao(pg, 'med-prova-salva')
    # mês: inéditas por matéria
    pg.click('[data-rel="aba"][data-v="mes"]'); pg.wait_for_timeout(300)
    res['5_mes_niveis'] = pg.inner_text('.rel-med .rel-mats').replace('\n', ' | ')[:400]
    secao(pg, 'med-mes')
    # apagar a 2ª prova (dois toques)
    pg.locator('.rel-provas summary').click(); pg.wait_for_timeout(200)
    pg.locator('[data-rel="prova-apagar"]').first.click(); pg.wait_for_timeout(200)
    res['6_confirma'] = pg.locator('[data-rel="prova-apagar"]').first.inner_text()
    pg.locator('[data-rel="prova-apagar"]').first.click(); pg.wait_for_timeout(200)
    res['6_restam'] = len(pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('focopro_provas_mes')))"))
    res['6_backup_tem_provas'] = pg.evaluate("import('./js/lab-backup.js').then(m => Boolean(m.lerProgressoLab()['focopro_provas_mes']))")
    pg.click('[data-rel="fechar"]')
    # offline: 2 respostas novas (inéditas) contam no Dia de hoje
    ctx.set_offline(True)
    pg.click('.home-explorar'); pg.wait_for_timeout(900)
    for t in ('Entendi', 'Pular', 'Ok'):
        try: pg.get_by_text(t, exact=True).first.click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
    hist_antes = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('appEstudos_Historico')||'{}')).length")
    pg.locator('.opcao-item[data-letra="B"]:visible').first.click(); pg.locator('.btn-responder[data-confianca="certeza"]:visible').first.click(); pg.wait_for_timeout(1000)
    c2 = pg.locator('.card-questao:visible').nth(1); c2.locator('.opcao-item[data-letra="A"]').click(); c2.locator('.btn-responder[data-confianca="certeza"]').click(); pg.wait_for_timeout(1000)
    for t in ('Não sabia', 'Pular'):
        try: pg.get_by_text(t, exact=True).first.click(timeout=600)
        except Exception: pass
    r = pg.evaluate("(d) => JSON.parse(localStorage.getItem('focopro_retratos'))[d].resp", hoje.isoformat())
    res['7_hist_antes'] = hist_antes
    res['7_retrato_hoje'] = {k: r.get(k) for k in ('n', 'iN', 'iOk', 'rN', 'rOk')}
    abrir(pg); pg.click('[data-rel="aba"][data-v="dia"]'); pg.wait_for_timeout(300)
    res['7_cartoes_hoje'] = [x.replace('\n', ' | ') for x in pg.locator('.rel-med-c').all_inner_texts()][:2]
    secao(pg, 'med-dia-offline')
    pg.click('[data-rel="fechar"]')
    ctx.set_offline(False)
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(500)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(2500)
    tela(pg, 'med-semana-pc')
    pg.click('[data-rel="prova-abrir"]'); pg.wait_for_timeout(300); secao(pg, 'med-form-pc')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
