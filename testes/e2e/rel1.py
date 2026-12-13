# Relatórios (IA analista, fatia 2): abre pelo menu, lê a nuvem (simulada), Dia/Semana/Mês, toque na barra,
# offline com o que ficou guardado + respostas deste aparelho, segunda abertura só busca do último dia.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8832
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
def todo(pg, nome):
    h = pg.evaluate("document.querySelector('.rel').scrollHeight"); pg.set_viewport_size({'width': pg.viewport_size['width'], 'height': min(h, 3200)}); pg.wait_for_timeout(300)
    pg.screenshot(path=f'/tmp/teste/{nome}.png'); pg.set_viewport_size({'width': pg.viewport_size['width'], 'height': 900})
def abrir(pg):
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(3000)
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
    # um retrato "de ontem" com atributos, para o bloco de atributos ter início e fim
    ontem = (hoje - datetime.timedelta(days=1)).isoformat()
    pg.evaluate("""(d) => { const r = JSON.parse(localStorage.getItem('focopro_retratos')||'{}'); r[d] = {v:1, dia:d, resp:{n:0,ok:0}, porMateria:{}, atributos:{logica:48, precisao:55, estrategia:null, analise:40, consistencia:70}, tipo:'erros', resultado:{respondidas:30}, missoes:{lab:2,bolso:1}, atualizadoEm:1}; localStorage.setItem('focopro_retratos', JSON.stringify(r)); }""", ontem)
    abrir(pg)
    c = pg.evaluate("JSON.parse(localStorage.getItem('focopro_relatorio_dias'))")
    res['1_cache_total'] = sum(x['n'] for x in c['dias'].values()); res['1_nuvem_total'] = len(linhas)
    res['1_pedido_1'] = 'gte' in pedidos[0] if pedidos else None
    res['1_estado'] = pg.inner_text('.rel-estado')
    res['1_periodo'] = pg.inner_text('.rel-periodo')
    res['1_nums'] = pg.inner_text('.rel-nums').replace('\n', ' | ')
    tela(pg, 'rel-semana'); todo(pg, 'rel-semana-inteira')
    pg.locator('.rel-col').nth(2).click(); res['2_toque_barra'] = pg.inner_text('.rel-leitura')
    pg.click('[data-rel="aba"][data-v="mes"]'); pg.wait_for_timeout(300)
    res['3_mes'] = pg.inner_text('.rel-periodo'); res['3_barras'] = pg.locator('.rel-col').count()
    res['3_forte_fraca'] = pg.locator('.rel-fx').all_inner_texts()
    res['3_atributos'] = pg.inner_text('.rel-ats').replace('\n', ' ')
    todo(pg, 'rel-mes-inteiro')
    pg.click('[data-rel="ant"]'); res['4_mes_ant'] = pg.inner_text('.rel-periodo'); res['4_nums'] = pg.inner_text('.rel-nums').replace('\n', ' | ')
    todo(pg, 'rel-novembro')
    res['4_prox_hab'] = pg.is_enabled('[data-rel="prox"]')
    pg.click('[data-rel="prox"]'); res['4_prox_desab_no_atual'] = pg.is_disabled('[data-rel="prox"]')
    pg.click('[data-rel="aba"][data-v="dia"]'); res['5_dia'] = pg.inner_text('.rel-periodo')
    pg.click('[data-rel="ant"]'); res['5_ontem'] = pg.inner_text('.rel-periodo'); res['5_nums'] = pg.inner_text('.rel-nums').replace('\n', ' | ')
    todo(pg, 'rel-dia-ontem')
    pg.click('[data-rel="fechar"]'); res['6_fechou'] = pg.locator('.rel').count() == 0
    # responde 2 questões hoje, offline; reabre: conta do aparelho
    ctx.set_offline(True)
    pg.click('.home-explorar'); pg.wait_for_timeout(900)
    for t in ('Entendi', 'Pular', 'Ok'):
        try: pg.get_by_text(t, exact=True).first.click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
    pg.locator('.opcao-item[data-letra="B"]:visible').first.click(); pg.locator('.btn-responder[data-confianca="certeza"]:visible').first.click(); pg.wait_for_timeout(1000)
    c2 = pg.locator('.card-questao:visible').nth(1); c2.locator('.opcao-item[data-letra="A"]').click(); c2.locator('.btn-responder[data-confianca="certeza"]').click(); pg.wait_for_timeout(1000)
    n_ped = len(pedidos)
    abrir(pg); pg.click('[data-rel="aba"][data-v="dia"]')
    res['7_offline_estado'] = pg.inner_text('.rel-estado'); res['7_offline_hoje'] = pg.inner_text('.rel-nums').replace('\n', ' | ')
    res['7_sem_pedido_offline'] = len(pedidos) == n_ped
    tela(pg, 'rel-offline-hoje')
    pg.click('[data-rel="fechar"]')
    ctx.set_offline(False); pg.wait_for_timeout(500)
    abrir(pg)
    res['8_segundo_pedido_incremental'] = pedidos[-1].split('created_at=gte.')[1][:30] if 'gte' in pedidos[-1] else pedidos[-1][:60]
    res['8_total_igual'] = sum(x['n'] for x in pg.evaluate("JSON.parse(localStorage.getItem('focopro_relatorio_dias'))")['dias'].values())
    pg.click('[data-rel="fechar"]')
    # computador
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(500)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(1500)
    tela(pg, 'rel-semana-pc')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
