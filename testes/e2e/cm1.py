# v280: Aprender 3.0. Primeira leitura grava a memória; cartão já lido volta como pergunta (virar, Lembrei/Quase/Não lembrei,
# teclado); "Cartões de hoje" no Aprender e no Bloco do dia; tela final; backup; offline; computador.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8837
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
def tela(pg, nome): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=False)
def mem(pg): return pg.evaluate("JSON.parse(localStorage.getItem('focopro_cartoes_memoria')||'{}')")
def vencer_tudo(pg):
    pg.evaluate("(() => { const m = JSON.parse(localStorage.getItem('focopro_cartoes_memoria')||'{}'); const d = new Date(Date.now() - 86400000); const ontem = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; Object.values(m).forEach(s => { s.prox = ontem; }); localStorage.setItem('focopro_cartoes_memoria', JSON.stringify(m)); })()")
ABRIR = "(async () => { const m = await import('./js/leitura.js'); const l = await m.assuntosComCartoes(); const a = l.find(x => x.assunto === 'Normalização'); m.abrirLeitura(a.cartoes, { titulo: a.assunto }); return a.cartoes.length; })()"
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
    # 1. primeira leitura: lê normalmente e grava a memória
    n = pg.evaluate(ABRIR); pg.wait_for_timeout(500)
    res['1_cartoes_no_assunto'] = n
    res['1_primeiro_e_leitura'] = [pg.locator('.lv-frente').count(), pg.locator('.leitura-resumo').count()]
    tela(pg, 'cm-leitura')
    k = 0
    while pg.locator('[data-acao="proximo"]').count() and not pg.locator('.leitura-fim').count() and k < 15:
        pg.click('[data-acao="proximo"]'); pg.wait_for_timeout(120); k += 1
    res['1_passos_ate_o_fim'] = k   # 6 cartões + o "Agora compare" 
    m = mem(pg)
    res['1_memoria'] = [len(m), sorted({v['n'] for v in m.values()}), sorted({v['prox'] for v in m.values()})]
    res['1_tela_final'] = pg.locator('.leitura-fim h3').inner_text()
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    # 2. reabrir no mesmo dia: os cartões já lidos viram pergunta
    pg.evaluate(ABRIR); pg.wait_for_timeout(500)
    res['2_frente'] = [pg.locator('.lv-frente').count(), pg.locator('.leitura-resumo').count(), pg.locator('.lv-frente').inner_text().replace('\n', ' | ')[:160]]
    tela(pg, 'cm-frente')
    pg.click('[data-acao="virar"]'); pg.wait_for_timeout(300)
    res['2_verso'] = [pg.locator('.leitura-resumo').count(), pg.locator('.lv-resp').all_inner_texts()]
    tela(pg, 'cm-verso')
    pg.click('[data-r="lembrei"]'); pg.wait_for_timeout(300)
    res['2_depois_lembrei_proximo_e_frente'] = [pg.inner_text('.leitura-contagem'), pg.locator('.lv-frente').count()]
    pg.keyboard.press('Space'); pg.wait_for_timeout(250)
    res['2_espaco_vira'] = pg.locator('.lv-resp').count()
    pg.keyboard.press('1'); pg.wait_for_timeout(250)
    pg.click('[data-acao="virar"]'); pg.wait_for_timeout(200); pg.click('[data-r="quase"]'); pg.wait_for_timeout(250)
    res['2_bolinhas'] = pg.eval_on_selector_all('.leitura-bola', "els => els.slice(0,4).map(e => e.className.replace('leitura-bola','').trim())")
    m = mem(pg)
    ns = [(v['n'], v['prox'], (v.get('hist') or [{}])[-1].get('r')) for v in m.values() if v.get('hist')]
    res['2_memoria_respondidos'] = sorted(ns)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    # 3. amanhã: Cartões de hoje no Aprender
    vencer_tudo(pg)
    pg.evaluate("document.getElementById('btn-aprender-barra').click()"); pg.wait_for_timeout(2500)
    res['3_aprender_abriu'] = pg.locator('.aprender-tela').count()
    res['3_cartoes_hoje'] = pg.locator('.at-hoje').inner_text().replace('\n', ' | ') if pg.locator('.at-hoje').count() else 'sem'
    tela(pg, 'cm-aprender-topo')
    pg.click('.at-hoje'); pg.wait_for_timeout(500)
    res['3_modo'] = [pg.inner_text('.leitura-faixa'), pg.inner_text('.leitura-contagem')]
    k = 0
    while pg.locator('[data-acao="virar"]').count() and k < 20:
        pg.click('[data-acao="virar"]'); pg.wait_for_timeout(120); pg.click('[data-r="lembrei"]'); pg.wait_for_timeout(150); k += 1
    res['3_fim'] = pg.locator('.leitura-fim').inner_text().replace('\n', ' | ')[:220]
    tela(pg, 'cm-hoje-fim')
    pg.click('.leitura-acoes [data-acao="fechar"]'); pg.wait_for_timeout(500)
    res['3_depois_volta_ao_aprender'] = [pg.locator('.aprender-tela').count(), pg.locator('.at-hoje-ok').inner_text() if pg.locator('.at-hoje-ok').count() else 'sem']
    # lista de assuntos mostra a memória
    pg.locator('.at-materia, [data-acao="materia"]').filter(has_text='Banco de Dados').first.click(); pg.wait_for_timeout(400)
    res['3_lista_assunto'] = [x.replace('\n', ' | ') for x in pg.locator('.at-assunto').all_inner_texts() if 'Normaliza' in x][:1]
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('.aprender-tela [data-acao=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    # 4. Bloco do dia, offline
    vencer_tudo(pg)
    ctx.set_offline(True)
    pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1500)
    res['4_bloco'] = pg.locator('.bd-cartoes').inner_text().replace('\n', ' | ') if pg.locator('.bd-cartoes').count() else 'sem'
    pg.locator('.bd-cartoes').scroll_into_view_if_needed(); pg.locator('.bd-cartoes').screenshot(path='/tmp/teste/cm-bloco.png')
    pg.click('[data-bd="cartoes-hoje"]'); pg.wait_for_timeout(600)
    res['4_abriu_revisao'] = pg.inner_text('.leitura-faixa')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
    res['4_bloco_volta'] = pg.locator('.bd-tela').count()
    res['5_backup'] = pg.evaluate("import('./js/lab-backup.js').then(m => Object.keys(m.lerProgressoLab()['focopro_cartoes_memoria'] || {}).length)")
    pg.evaluate("document.querySelector('.bd-tela [data-bd=\"fechar\"]')?.click()"); pg.wait_for_timeout(300)
    ctx.set_offline(False)
    # computador
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(400)
    pg.evaluate(ABRIR); pg.wait_for_timeout(600)
    tela(pg, 'cm-frente-pc')
    pg.click('[data-acao="virar"]'); pg.wait_for_timeout(300); tela(pg, 'cm-verso-pc')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
