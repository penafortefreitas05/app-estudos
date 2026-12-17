# v288: metas da semana no Bloco do dia. Proposta (trocar, tirar, confirmar), andamento, Estudar, seletor com 'Da sua semana', celular.
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8848
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
RE = ('Redes & Segurança da Informação', 'Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)'); DA = ('Direito Administrativo', 'Conceito, requisitos e atributos'); SG = ('Banco de Dados & Dados', 'Conceitos de SGBD')
qs = []
def Q(pref, mat, ass, n):
    for i in range(n): qs.append({"id": f"{pref}{i}", "enunciado": f"{pref} {i}", "pergunta": f"{pref} {i}?", "alternativas": ["A","B","C","D"], "materia": mat, "assunto": ass, "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
Q('r', *RE, 6); Q('d', *DA, 4); Q('s', *SG, 4)
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
agora = int(time.time() * 1000)
def reg(mat, ult, dias_atras):
    return {"acertos": 1 if ult == 'certo' else 0, "erros": 0 if ult == 'certo' else 1, "tentativas": 1, "ultimaResposta": ult, "ultimaConfianca": "certeza", "recentes": [1 if ult == 'certo' else 0], "status": 'acerto' if ult == 'certo' else 'erro', "revisaoEm": None, "ultimaData": agora - dias_atras * 86400000, "materia": mat}
hist = {"r0": reg(RE[0], "errado", 3), "r1": reg(RE[0], "errado", 3), "r3": reg(RE[0], "errado", 2), "r2": reg(RE[0], 'certo', 3), "s0": reg(SG[0], 'errado', 5)}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(400); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg, extra='{}'):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.clear(); localStorage.setItem('focopro_metas_aberta', new Date().toLocaleDateString('sv-SE')); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('appEstudos_AprenderAprendidos', JSON.stringify({'Redes & Segurança da Informação|Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)': {data: '2026-12-01', nivel: 0}}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def bloco(pg): pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1800)
def metas(pg): return pg.locator('.bd-metas').inner_text().replace('\n', ' | ') if pg.locator('.bd-metas').count() else None
def guardada(pg): return pg.evaluate("Object.values(JSON.parse(localStorage.getItem('focopro_semana_metas') || '{}'))")
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg)
    # 1. Proposta: no topo do Bloco
    bloco(pg)
    res['1_primeira_secao'] = pg.evaluate("document.querySelector('.bd-corpo > section')?.className")
    res['1_proposta'] = metas(pg)
    res['1_novos'] = pg.locator('.ms-proposta .ms-item .ms-nome b').all_inner_texts()
    res['1_saber'] = pg.locator('.ms-saber li').all_inner_texts()[:4]
    res['1_nada_guardado'] = guardada(pg)
    tela(pg, 'mt-proposta-pc', True)
    # 2. Trocar o primeiro assunto pelo seletor (aparece a lista)
    pg.locator('[data-bd="mt-trocar"]').first.click(); pg.wait_for_timeout(500)
    res['2_seletor'] = pg.locator('.sa-overlay').count()
    pg.locator('.sa-item').filter(has_text='Conceitos de SGBD').first.click(); pg.wait_for_timeout(500)
    res['2_trocado'] = pg.locator('.ms-proposta .ms-item .ms-nome b').all_inner_texts()
    res['2_rascunho'] = [[x['confirmada'], [n['assunto'][:20] for n in x['novos']]] for x in guardada(pg)]
    # 3. Tirar um reforço e confirmar
    n_ref = pg.locator('[data-bd="mt-tirar"]').count()
    if n_ref > 1: pg.locator('[data-bd="mt-tirar"]').first.click(); pg.wait_for_timeout(400)
    res['3_reforco'] = [n_ref, pg.locator('[data-bd="mt-tirar"]').count()]
    pg.click('[data-bd="mt-confirmar"]'); pg.wait_for_timeout(600)
    res['3_confirmada'] = [x['confirmada'] for x in guardada(pg)]
    res['3_andamento'] = metas(pg)
    tela(pg, 'mt-confirmada-pc', True)
    # 4. Fixa: reabrir o Bloco mostra a mesma semana
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400); bloco(pg)
    res['4_igual'] = metas(pg) == res['3_andamento']
    # 4b. Recolher: fica recolhida ao reabrir no mesmo dia
    pg.click('.ms-sum'); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); bloco(pg)
    res['4b_recolhida'] = pg.evaluate("document.querySelector('.ms-det') && !document.querySelector('.ms-det').open")
    tela(pg, 'mt-recolhida-pc')
    pg.click('.ms-sum'); pg.wait_for_timeout(300)
    # 5. Seletor de assunto do bloco: "Da sua semana" no topo
    if pg.locator('[data-bd="escolher-bloco"]').count():
        pg.locator('[data-bd="escolher-bloco"]:visible').first.click(); pg.wait_for_timeout(500)
        res['5_topo_seletor'] = pg.locator('.sa-lista > *').first.inner_text() if pg.locator('.sa-lista > *').count() else None
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    else: res['5_topo_seletor'] = 'sem botão escolher-bloco hoje'
    # 6. Celular
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(400); bloco(pg)
    res['6_largura_ok'] = pg.evaluate("document.querySelector('.bd-tela').scrollWidth <= window.innerWidth + 1")
    tela(pg, 'mt-confirmada-cel')
    pg.locator('.bd-metas').screenshot(path='/tmp/teste/mt-cel-secao.png')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
