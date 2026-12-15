# v289: como vai ser a semana (onde + prioridade): perguntas na proposta, metas da prioridade, Agora seguindo a semana, missões contadas.
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8849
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
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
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
def chip(pg, campo, valor): pg.click(f'[data-bd="ms-ctx"][data-campo="{campo}"][data-valor="{valor}"]'); pg.wait_for_timeout(500)
def agora_ids(pg): return pg.evaluate("[...document.querySelectorAll('.bd-agora [data-bd], .bd-agora button')].map(b => b.textContent.trim()).slice(0, 6)")
def titulo_agora(pg): return pg.locator('.bd-agora').first.inner_text().split('\n')[:4] if pg.locator('.bd-agora').count() else None
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg)
    bloco(pg)
    # 1. Perguntas na proposta: padrão casa + equilibrado
    res['1_pressed'] = pg.evaluate("[...document.querySelectorAll('.ms-chip[aria-pressed=true]')].map(b => b.dataset.campo + '=' + b.dataset.valor)")
    res['1_num'] = pg.locator('.ms-num').inner_text()
    tela(pg, 'ctx-proposta-pc', True)
    # 2. Só no celular: Laboratório desligado, meta de bolso
    chip(pg, 'onde', 'celular')
    res['2_lab_desligado'] = pg.evaluate("document.querySelector('[data-campo=foco][data-valor=lab]').disabled")
    res['2_extras'] = pg.locator('.ms-proposta .ms-h:has-text(\"Prioridade\") + .ms-lista').inner_text().replace('\n', ' | ') if pg.locator('.ms-proposta .ms-h:has-text(\"Prioridade\")').count() else None
    # 3. Navio + cartões
    chip(pg, 'onde', 'navio'); chip(pg, 'foco', 'cartoes')
    res['3_num_navio'] = pg.locator('.ms-num').inner_text()
    res['3_extras'] = pg.locator('.ms-proposta .ms-lista').last.inner_text().replace('\n', ' | ')
    # 4. Casa + Laboratório: aparece a escolha da área
    chip(pg, 'onde', 'casa'); chip(pg, 'foco', 'lab')
    res['4_areas'] = pg.evaluate("[...document.querySelectorAll('[data-campo=area]')].map(b => b.textContent.trim())")
    chip(pg, 'area', 'so')
    res['4_extras'] = pg.locator('.ms-proposta .ms-lista').last.inner_text().replace('\n', ' | ')
    tela(pg, 'ctx-proposta-lab-pc', True)
    pg.click('[data-bd="mt-confirmar"]'); pg.wait_for_timeout(700)
    res['5_contexto'] = pg.locator('.ms-contexto').inner_text() if pg.locator('.ms-contexto').count() else None
    res['5_agora'] = titulo_agora(pg)
    # 6. Missão de SO feita em outro aparelho (chega pela nuvem no espelho): conta na meta
    pg.evaluate("""() => { const d = new Date(); const dia = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
        localStorage.setItem('focopro_lab_feitas_mapa', JSON.stringify({['focopro_lab_so_missoes|so-1|' + dia]: {fonte: 'focopro_lab_so_missoes', id: 'so-1', dia, em: Date.now()}})); }""")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400); bloco(pg)
    res['6_extra'] = pg.locator('.bd-metas .ms-lista').first.inner_text().replace('\n', ' | ')
    tela(pg, 'ctx-confirmada-lab-pc', True)
    # 7. Ajustar a semana: muda para só no celular -> Agora sem Laboratório, com missões de bolso
    pg.evaluate("document.querySelector('.ms-ajustar').open = true"); pg.wait_for_timeout(200)
    pg.locator('.ms-ajustar [data-campo="onde"][data-valor="celular"]').click(); pg.wait_for_timeout(600)
    res['7_contexto'] = pg.locator('.ms-contexto').inner_text()
    res['7_agora'] = pg.locator('.bd-agora').first.inner_text().replace('\n', ' | ')[:400]
    # 8. Celular
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(300)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); bloco(pg)
    res['8_largura_ok'] = pg.evaluate("document.querySelector('.bd-tela').scrollWidth <= window.innerWidth + 1")
    pg.locator('.bd-metas').screenshot(path='/tmp/teste/ctx-cel-secao.png')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
