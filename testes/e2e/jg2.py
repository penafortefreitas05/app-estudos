# v297: Plantão de TI 2.0 (cap. 1: ferramentas, consertar agindo, replay) e treino de mira.
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8867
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
def jogo(pg): pg.evaluate("import('./js/jogo/plantao.js').then(m => m.abrirPlantao())"); pg.wait_for_timeout(900)
def txt(pg, sel): return pg.locator(sel).first.inner_text().replace('\n', ' | ')
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    for nome, vp in (('cel', {'width': 390, 'height': 844}), ('pc', {'width': 1280, 'height': 900})):
        ctx = b.new_context(service_workers='block', viewport=vp, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        abrir(pg); jogo(pg)
        r = {}
        r['campanha_treino'] = txt(pg, '.pj-treino-entrada')
        tela(pg, f'jg2-{nome}-campanha')
        # chamado 1
        pg.click('[data-missao="b1-outra-rede"]'); pg.wait_for_timeout(700)
        r['regras'] = pg.locator('.pj-regras small').all_inner_texts()
        pg.click('[data-acao="investigar"]'); pg.wait_for_timeout(500)
        r['abas'] = pg.locator('.pj-aba').all_inner_texts()
        r['ferramentas_PC3'] = [x.split('\n')[0] for x in pg.locator('.pj-painel .pj-acao').all_inner_texts()]
        pg.click('[data-pingde="PC3"]'); pg.wait_for_timeout(300)
        r['alvos'] = pg.locator('.pj-alvo').all_inner_texts()
        tela(pg, f'jg2-{nome}-ferramentas')
        pg.locator('.pj-alvo', has_text='192.168.10.20').click(); pg.wait_for_timeout(4500)
        r['ping'] = txt(pg, '.pj-term')[:160]
        r['relogio'] = txt(pg, '.pj-relogio')
        pg.locator('[data-cmd="ipconfig"][data-de="PC3"]').click(); pg.wait_for_timeout(500)
        r['ipconfig_PC3'] = txt(pg, '.pj-term')[:140]
        pg.click('[data-no="PC1"]'); pg.wait_for_timeout(300)
        pg.locator('[data-cmd="ipconfig"][data-de="PC1"]').click(); pg.wait_for_timeout(500)
        pg.locator('[data-no="SW-Escritorio"]').click(); pg.wait_for_timeout(300)
        r['ferramentas_SW'] = [x.split('\n')[0] for x in pg.locator('.pj-painel .pj-acao').all_inner_texts()]
        pg.locator('[data-aba="consertar"]').click(); pg.wait_for_timeout(300)
        r['portas_SW'] = pg.locator('.pj-porta').all_inner_texts()[:3]
        # consertar no PC3: primeiro o gateway (errado), depois o IP certo
        pg.click('[data-no="PC3"]'); pg.wait_for_timeout(300)
        pg.locator('[data-aba="consertar"]').click(); pg.wait_for_timeout(300)
        tela(pg, f'jg2-{nome}-consertar', True)
        pg.fill('#pj-v-gateway', '192.168.10.1'); pg.locator('[data-agir="gateway"]').click(); pg.wait_for_timeout(5000)
        r['erro'] = txt(pg, '.pj-erro')[:420]
        tela(pg, f'jg2-{nome}-erro', True)
        pg.click('[data-acao="fecharErro"]'); pg.wait_for_timeout(300)
        r['vidas'] = pg.locator('.pj-vida:not(.perdida)').count()
        r['gateway_desfeito'] = pg.locator('#pj-v-gateway').input_value() if pg.locator('#pj-v-gateway').count() else 'aba?'
        if not pg.locator('#pj-v-ip').count(): pg.locator('[data-aba="consertar"]').click(); pg.wait_for_timeout(200)
        pg.fill('#pj-v-ip', '192.168.10'); pg.locator('[data-agir="ip"]').click(); pg.wait_for_timeout(300)
        r['ip_invalido'] = txt(pg, '.pj-nota')
        r['vidas_depois_invalido'] = pg.locator('.pj-vida:not(.perdida)').count()
        pg.fill('#pj-v-ip', '192.168.10.13'); pg.press('#pj-v-ip', 'Enter'); pg.wait_for_timeout(8000)
        r['fechamento_tem_replay'] = pg.locator('.pj-replay').count()
        pg.locator('.pj-q').first.click(); pg.wait_for_timeout(400)
        r['causa'] = txt(pg, '.pj-causa')[:160]
        r['replay'] = pg.locator('.pj-linha-tempo li').all_inner_texts()
        r['curto'] = pg.locator('.pj-curto li').all_inner_texts()
        r['estrelas'] = pg.locator('.pj-res-topo .pj-est.on').count()
        tela(pg, f'jg2-{nome}-fim', True)
        r['salvo'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_lab_jogo_missoes') || '{}')['b1-outra-rede']")
        # chamado 3: porta do switch
        pg.click('[data-acao="campanha"]'); pg.wait_for_timeout(300)
        pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('focopro_lab_jogo_missoes')); p['b1-mascara'] = { feita: true, estrelas: 3 }; localStorage.setItem('focopro_lab_jogo_missoes', JSON.stringify(p)); })()")
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300); jogo(pg)
        pg.click('[data-missao="b1-porta"]'); pg.wait_for_timeout(500); pg.click('[data-acao="investigar"]'); pg.wait_for_timeout(300)
        pg.click('[data-no="SW-Escritorio"]'); pg.wait_for_timeout(300)
        pg.locator('[data-cmd="show interfaces status"]').click(); pg.wait_for_timeout(500)
        r['c3_status'] = txt(pg, '.pj-term')[:200]
        pg.locator('[data-aba="consertar"]').click(); pg.wait_for_timeout(300)
        pg.locator('[data-agir="ligar"][data-porta="Fa0/3"]').click(); pg.wait_for_timeout(8000)
        r['c3_resolveu'] = pg.locator('.pj-q').count() > 0; r['c3_tela'] = pg.locator('.pj-corpo').first.inner_text()[:300]; tela(pg, f'jg2-{nome}-c3')
        # chamado do capítulo 2 continua no formato antigo
        pg.click('[data-acao="campanha"]'); pg.wait_for_timeout(300)
        pg.click('[data-missao="b2-gateway"]'); pg.wait_for_timeout(400); pg.click('[data-acao="investigar"]'); pg.wait_for_timeout(300)
        r['c2_antigo'] = pg.locator('[data-acao="diagnosticar"]').count() == 1 and pg.locator('.pj-abas').count() == 0
        pg.click('[data-acao="campanha"]'); pg.wait_for_timeout(300)
        # treino de mira (só no celular: espera os 60 s)
        if nome == 'cel':
            pg.click('[data-acao="treino"]'); pg.wait_for_timeout(300)
            r['treino_q'] = txt(pg, '.pj-tr-q'); tela(pg, f'jg2-{nome}-treino')
            for i in range(4):
                pg.locator('[data-tr]:not([disabled])').first.click(); pg.wait_for_timeout(2400)
            pg.wait_for_timeout(57000)
            r['treino_fim'] = txt(pg, '.pj-res-tit')
            r['treino_salvo'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_lab_jogo_treino') || '{}')")
            tela(pg, f'jg2-{nome}-treino-fim', True)
            pg.click('[data-acao="campanha"]'); pg.wait_for_timeout(300)
            r['recorde_na_entrada'] = txt(pg, '.pj-treino-entrada')
        res[nome] = r
        ctx.close()
finally:
    srv.terminate(); print(json.dumps(res, ensure_ascii=False, indent=1)); print('ERROS JS:', logs)
