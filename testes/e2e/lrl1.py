# v296: Laboratório de Raciocínio Lógico (tabela-verdade).
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8866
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
def lab(pg, area): pg.evaluate(f"import('./js/lab/navegar.js').then(m => m.irPara('{area}'))"); pg.wait_for_timeout(1200)
CERTOS = "import('./js/lab/rlm-missoes.js').then(async (mm) => { const L = await import('./js/lab/rlm-logica.js'); const et = mm.MISSOES_RLM[0].etapas[{i}]; const t = L.tabela([...(et.fixas || []), ...et.preencher]); return t.colunas.slice((et.fixas || []).length).map(c => c.valores); })"
def preencher(pg, i, errar=False):
    cols = pg.evaluate(CERTOS.replace('{i}', str(i)))
    for k, col in enumerate(cols):
        for r, val in enumerate(col):
            if errar and k == 0 and r == 0: val = not val
            for _ in range(1 if val else 2): pg.locator(f'[data-cel="{k}-{r}"]').click()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    for nome, vp in (('pc', {'width': 1280, 'height': 900}), ('cel', {'width': 390, 'height': 844})):
        ctx = b.new_context(service_workers='block', viewport=vp, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        abrir(pg); lab(pg, 'rlm')
        r = {}
        r['botoes'] = pg.locator('.bc-lab-tipo button').all_inner_texts()
        r['topo_estoura'] = pg.evaluate("(() => { const t = document.querySelector('.bc-topo'); return t.scrollWidth - t.clientWidth; })()")
        r['cabecalho'] = pg.locator('.rl-tab thead th').all_inner_texts()
        r['conferir_desligado_vazio'] = pg.locator('[data-acao="conferir"]').is_disabled()
        r['clique_vazio_V_F'] = []
        pg.locator('[data-cel="0-0"]').click(); r['clique_vazio_V_F'].append(pg.locator('[data-cel="0-0"]').inner_text())
        pg.locator('[data-cel="0-0"]').click(); r['clique_vazio_V_F'].append(pg.locator('[data-cel="0-0"]').inner_text())
        pg.locator('[data-acao="limpar"]').click()
        tela(pg, f'lrl-{nome}-vazia')
        # 1ª tabela certa
        preencher(pg, 0); pg.locator('[data-acao="conferir"]').click(); pg.wait_for_timeout(200)
        r['t1'] = pg.locator('.es-porque').inner_text()[:60]
        pg.locator('[data-acao="proximo"]').click()
        # 2ª tabela com um erro
        preencher(pg, 1, errar=True); pg.locator('[data-acao="conferir"]').click(); pg.wait_for_timeout(200)
        r['t2'] = pg.locator('.es-porque').inner_text()[:70]
        r['t2_vermelhas'] = pg.locator('.rl-cel.rl-x').count()
        r['t2_aria'] = pg.locator('.rl-cel.rl-x').first.get_attribute('aria-label')
        tela(pg, f'lrl-{nome}-erro')
        pg.locator('[data-acao="proximo"]').click()
        preencher(pg, 2); pg.locator('[data-acao="conferir"]').click(); pg.locator('[data-acao="proximo"]').click()
        tela(pg, f'lrl-{nome}-escolha')
        pg.locator('.es-op[data-op="0"]').click(); pg.locator('[data-acao="proximo"]').click(); pg.wait_for_timeout(300)
        r['placar'] = pg.locator('.es-placar').inner_text()
        r['rever'] = pg.locator('.es-palco .nf-regras li').all_inner_texts()
        r['itens_prova'] = pg.locator('.lp-item').count()
        r['salvo'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_lab_rlm_missoes') || '{}')")
        r['log'] = pg.evaluate("(JSON.parse(localStorage.getItem('focopro_lab_feitas_log') || '[]')).map(x => x.fonte + ':' + x.id)")
        h = pg.evaluate("document.querySelector('.rl-palco').scrollHeight + 250"); pg.set_viewport_size({'width': vp['width'], 'height': max(h, vp['height'])}); pg.wait_for_timeout(300)
        tela(pg, f'lrl-{nome}-fim'); pg.set_viewport_size(vp)
        # 8 linhas (missão 6) cabe no celular?
        pg.locator('[data-acao="missoes"]').first.click(); pg.wait_for_timeout(300)
        r['lista'] = pg.locator('.bc-dialogo .bc-missao-item').all_inner_texts()[:2]
        pg.locator('[data-iniciar="6"]').click(); pg.wait_for_timeout(300)
        r['m6_linhas'] = pg.locator('.rl-tab tbody tr').count()
        r['m6_rola'] = pg.evaluate("(() => { const d = document.querySelector('.rl-rolar'); return d.scrollWidth - d.clientWidth; })()")
        tela(pg, f'lrl-{nome}-8linhas')
        pg.locator('.bc-lab-tipo [data-ir="pt"]').click(); pg.wait_for_timeout(1000)
        r['troca_pt'] = pg.locator('.bancada.pt').count() == 1 and pg.locator('.bancada.rlm').count() == 0
        res[nome] = r
        ctx.close()
finally:
    srv.terminate(); print(json.dumps(res, ensure_ascii=False, indent=1)); print('ERROS JS:', logs)
