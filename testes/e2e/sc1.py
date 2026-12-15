# v284: sincronia do estado de estudo. Celular e computador com uma nuvem simulada (tabela estado_estudo + função
# sincronizar_estado, mesma regra do banco): memória dos cartões e prova do mês feitas no celular chegam no computador;
# apagar a prova no computador apaga no celular; sem rede nada quebra e sobe depois.
import json, time, subprocess, sys, datetime
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8841
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
UID = "00000000-0000-0000-0000-000000000001"
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": UID, "email": "t@e.com"}}
MATS = ['Português','Raciocínio Lógico & Matemática','Banco de Dados & Dados','Redes & Segurança da Informação']
qs = [{"id": f"q{n}", "enunciado": f"Questão {n}", "pergunta": f"Questão {n}: qual a B?", "alternativas": ["A","B","C","D"], "materia": MATS[n % len(MATS)], "banca":"T", "nivel": 1, "tags":[], "concursos":["ti"], "assunto": "A", "tipo": "multipla_escolha"} for n in range(1, 120)]
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
nuvem = {}; relogio = [0]; fora = [False]; res = {}; logs = []; chamadas = {'ler': 0, 'enviar': 0, 'lotes': []}
def ts(s): return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
def rota(r):
    u = r.request.url; m = r.request.method
    if 'estado_estudo' in u and m == 'GET':
        chamadas['ler'] += 1
        if fora[0]: return r.abort()
        q = unquote(u)
        gte = q.split('atualizado_em=gte.')[1].split('&')[0] if 'atualizado_em=gte.' in q else None
        sel = sorted([v for v in nuvem.values() if not gte or ts(v['atualizado_em']) >= ts(gte)], key=lambda v: v['atualizado_em'])
        a = int(q.split('offset=')[1].split('&')[0]) if 'offset=' in q else 0; n = int(q.split('limit=')[1].split('&')[0]) if 'limit=' in q else 1000
        r.fulfill(status=200, body=json.dumps(sel[a:a + n]), headers={'content-type': 'application/json'})
    elif 'rpc/sincronizar_estado' in u:
        chamadas['enviar'] += 1
        if fora[0]: return r.abort()
        itens = json.loads(r.request.post_data)['p_itens']; chamadas['lotes'].append(len(itens)); g = 0
        for x in itens:
            k = (x['chave'], x['item']); at = nuvem.get(k)
            if at and at['em'] > x['em']: continue
            relogio[0] += 1
            t = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(microseconds=relogio[0])).isoformat()
            nuvem[k] = {'chave': x['chave'], 'item': x['item'], 'dados': x.get('dados'), 'em': x['em'], 'atualizado_em': t}; g += 1
        r.fulfill(status=200, body=str(g), headers={'content-type': 'application/json'})
    elif m == 'POST' and ('retratos_diarios' in u):
        r.fulfill(status=201, body='[]', headers={'content-type': 'application/json'})
    else: r.abort()
def tela(pg, nome): pg.wait_for_timeout(400); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=False)
def ls(pg, k): return pg.evaluate(f"JSON.parse(localStorage.getItem('{k}')||'{{}}')")
def abrir_app(ctx):
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac]) => { if (!localStorage.getItem(k)) { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', '{}'); }
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote])
    pg.reload(); pg.wait_for_timeout(5000)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(300)
        except Exception: pass
    for _ in range(3):
        try: pg.locator('.dica-card button').first.click(timeout=400); pg.wait_for_timeout(200)
        except Exception: break
    return pg
def relatorios(pg):
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(3000)
def online(pg): pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(1500)
ABRIR = "(async () => { const m = await import('./js/leitura.js'); const l = await m.assuntosComCartoes(); const a = l.find(x => x.assunto === 'Normalização'); m.abrirLeitura(a.cartoes, { titulo: a.assunto }); return a.cartoes.length; })()"
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    cel = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}, timezone_id='America/Sao_Paulo')
    pc = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo')
    cel.route('**/*.supabase.co/**', rota); pc.route('**/*.supabase.co/**', rota)
    # 1. celular: abre (nuvem vazia), lê os cartões de Normalização e lança a prova do mês
    pg = abrir_app(cel)
    res['1_abriu_e_leu_a_nuvem'] = chamadas['ler'] >= 1
    pg.evaluate(ABRIR); pg.wait_for_timeout(500); k = 0
    while pg.locator('[data-acao="proximo"]').count() and not pg.locator('.leitura-fim').count() and k < 15:
        pg.click('[data-acao="proximo"]'); pg.wait_for_timeout(120); k += 1
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    relatorios(pg)
    pg.click('[data-rel="prova-abrir"]'); pg.wait_for_timeout(300)
    pg.fill('input[name="nome"]', 'Bacen 2024 TI'); pg.fill('input[name="certos"]', '70'); pg.fill('input[name="errados"]', '30')
    pg.click('.rel-prova-form button[type="submit"]'); pg.wait_for_timeout(400)
    pg.click('[data-rel="fechar"]'); pg.wait_for_timeout(300)
    mem_cel = ls(pg, 'focopro_cartoes_memoria'); prov_cel = ls(pg, 'focopro_provas_mes')
    res['1_celular_tem'] = [len(mem_cel), len(prov_cel)]
    online(pg)
    res['1_nuvem_recebeu'] = sorted({c for c, _ in nuvem}) and {c: sum(1 for x in nuvem if x[0] == c) for c in {c for c, _ in nuvem}}
    res['1_nuvem_igual_celular'] = all(nuvem[('cartoes', i)]['dados'] == v for i, v in mem_cel.items()) and all(nuvem[('provas', i)]['dados'] == v for i, v in prov_cel.items())
    n_env = chamadas['enviar']; online(pg)
    res['1_segunda_vez_nao_reenvia'] = chamadas['enviar'] == n_env
    # 2. computador: abre do zero e recebe tudo
    pg2 = abrir_app(pc)
    res['2_pc_recebeu_cartoes'] = ls(pg2, 'focopro_cartoes_memoria') == mem_cel
    res['2_pc_recebeu_prova'] = ls(pg2, 'focopro_provas_mes') == prov_cel
    relatorios(pg2)
    pg2.locator('.rel-provas summary').click(); pg2.wait_for_timeout(300)
    res['2_pc_lista_provas'] = pg2.locator('.rel-provas').inner_text().replace('\n', ' | ')[:200]
    pg2.locator('.rel-provas').scroll_into_view_if_needed(); tela(pg2, 'sc-pc-prova-chegou')
    # 3. computador apaga a prova; celular recebe o apagado
    pg2.locator('[data-rel="prova-apagar"]').first.click(); pg2.wait_for_timeout(200)
    pg2.locator('[data-rel="prova-apagar"]').first.click(); pg2.wait_for_timeout(400)
    res['3_pc_sem_prova'] = ls(pg2, 'focopro_provas_mes')
    online(pg2)
    res['3_nuvem_marcou_apagada'] = [v['dados'] for (c, _), v in nuvem.items() if c == 'provas']
    pg.reload(); pg.wait_for_timeout(5000)
    res['3_celular_sem_prova'] = ls(pg, 'focopro_provas_mes')
    res['3_celular_manteve_cartoes'] = ls(pg, 'focopro_cartoes_memoria') == mem_cel
    # 4. sem rede: celular marca cartão, nada quebra; rede volta, sobe e o computador recebe
    fora[0] = True
    pg.evaluate("(async () => { const m = await import('./js/memoria-cartoes.js'); const id = Object.keys(JSON.parse(localStorage.getItem('focopro_cartoes_memoria'))) [0]; const d = new Date(); m.responderCartao(id, 'lembrei', `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`); })()")
    online(pg)
    res['4_sem_rede_erro_na_tela'] = pg.locator('.toast-erro, .aviso-erro').count()
    fora[0] = False; online(pg)
    pg2.reload(); pg2.wait_for_timeout(5000)
    res['4_pc_recebeu_resposta_offline'] = ls(pg2, 'focopro_cartoes_memoria') == ls(pg, 'focopro_cartoes_memoria')
    res['4_niveis'] = sorted(v['n'] for v in ls(pg2, 'focopro_cartoes_memoria').values())
    # 5. computador: Aprender mostra os cartões que vieram do celular
    res['5_lotes'] = chamadas['lotes']; res['5_chamadas'] = [chamadas['ler'], chamadas['enviar']]
    pg2.evaluate("document.getElementById('menu-toggle').checked = false")
    tela(pg2, 'sc-pc-inicio')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
