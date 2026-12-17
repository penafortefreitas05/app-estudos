# v295: Laboratório de Português (reescrita Cebraspe).
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8865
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
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    for nome, vp in (('pc', {'width': 1280, 'height': 900}), ('cel', {'width': 390, 'height': 844})):
        ctx = b.new_context(service_workers='block', viewport=vp, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        abrir(pg)
        lab(pg, 'pt')
        r = {}
        r['botoes'] = pg.locator('.bc-lab-tipo button').all_inner_texts()
        r['topo_estoura'] = pg.evaluate("(() => { const t = document.querySelector('.bc-topo'); return t.scrollWidth - t.clientWidth; })()")
        r['abriu_tutorial'] = pg.locator('.es-palco .bc-rot').first.inner_text()
        tela(pg, f'lpt-{nome}-item')
        # responder o tutorial inteiro: 1º item certo (0), 2º errado de propósito
        respostas = [0, 0, 2, 0]
        for i, op in enumerate(respostas):
            pg.locator(f'.es-op[data-op="{op}"]').click(); pg.wait_for_timeout(250)
            if i == 1: r['explica_erro'] = pg.locator('.es-porque').inner_text()[:120]; tela(pg, f'lpt-{nome}-resposta')
            pg.locator('[data-acao="proximo"]').click(); pg.wait_for_timeout(300)
        r['placar'] = pg.locator('.es-placar').inner_text()
        r['itens_prova'] = pg.locator('.ip-item, .lp-item, [data-ip]').count()
        r['salvo'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_lab_pt_missoes') || '{}')")
        r['log'] = pg.evaluate("(JSON.parse(localStorage.getItem('focopro_lab_feitas_log') || '[]')).map(x => x.fonte + ':' + x.id)")
        h = pg.evaluate("document.querySelector('.es-palco').scrollHeight + 200"); pg.set_viewport_size({'width': vp['width'], 'height': max(h, vp['height'])}); pg.wait_for_timeout(300)
        tela(pg, f'lpt-{nome}-fim'); pg.set_viewport_size(vp)
        pg.locator('[data-acao="missoes"]').first.click(); pg.wait_for_timeout(300)
        r['lista'] = pg.locator('.bc-dialogo .bc-missao-item').all_inner_texts()[:3]
        tela(pg, f'lpt-{nome}-lista')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        # trocar para ES e voltar (casco comum)
        pg.locator('.bc-lab-tipo [data-ir="es"]').click(); pg.wait_for_timeout(1000)
        r['es_abriu'] = pg.locator('.bancada.es').count() == 1 and pg.locator('.bancada.pt').count() == 0
        pg.locator('.bc-lab-tipo [data-ir="pt"]').click(); pg.wait_for_timeout(1000)
        r['pt_voltou'] = pg.locator('.bancada.pt').count()
        res[nome] = r
        ctx.close()
finally:
    srv.terminate(); print(json.dumps(res, ensure_ascii=False, indent=1)); print('ERROS JS:', logs)
