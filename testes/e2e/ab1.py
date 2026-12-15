# v286: Aprender 4.0, abertura do assunto. Assunto com conteúdo próprio (Dir. Adm.: em 1 minuto + esquema + confusões),
# assunto com resumo (BD: Conceitos de SGBD), botões (cartões, questões), Esc, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8845
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
DA = ('Direito Administrativo', 'Conceito, requisitos e atributos'); SG = ('Banco de Dados & Dados', 'Conceitos de SGBD')
qs = []
for i in range(7): qs.append({"id": f"d{i}", "enunciado": f"Dir {i}", "pergunta": f"Dir Adm {i}: qual a B?", "alternativas": ["A","B","C","D"], "materia": DA[0], "assunto": DA[1], "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
for i in range(5): qs.append({"id": f"s{i}", "enunciado": f"SGBD {i}", "pergunta": f"SGBD {i}: qual a B?", "alternativas": ["A","B","C","D"], "materia": SG[0], "assunto": SG[1], "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
dez = int((time.time() - 10 * 86400) * 1000)
hist = {"d0": {"acertos": 5, "erros": 0, "tentativas": 5, "ultimaResposta": "certo", "ultimaConfianca": "certeza", "recentes": [1], "status": "dominada", "ultimaData": dez, "materia": DA[0]},
        "d1": {"acertos": 4, "erros": 1, "tentativas": 5, "ultimaResposta": "certo", "ultimaConfianca": "certeza", "recentes": [1], "status": "dominada", "ultimaData": dez, "materia": DA[0]},
        "d2": {"acertos": 4, "erros": 0, "tentativas": 4, "ultimaResposta": "certo", "ultimaConfianca": "duvida", "recentes": [1], "status": "aprendendo", "ultimaData": dez, "materia": DA[0]}}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('focopro_cartoes_memoria', JSON.stringify({'card-dad-n1-001': {n: 1, prox: '2099-01-01', visto: '2026-12-13', hist: [], em: 1}}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def assunto(pg, mat, nome):
    if not pg.locator('.aprender-tela').count():
        pg.evaluate("document.getElementById('btn-aprender-barra').click()"); pg.wait_for_timeout(2500)
    if pg.evaluate("(document.querySelector('.aprender-tela') || {dataset: {}}).dataset.vista === 'materia'"): pg.click('.at-voltar'); pg.wait_for_timeout(300)   # v291: dentro de uma matéria, volta ao início
    pg.locator('.at-materia, [data-acao="materia"]').filter(has_text=mat.split(' ')[0]).first.click(); pg.wait_for_timeout(400)
    pg.locator('.at-assunto').filter(has_text=nome).first.click(); pg.wait_for_timeout(1200)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg)
    # 1. Dir. Adm.: abertura com conteúdo próprio
    assunto(pg, *DA)
    res['1_abriu'] = pg.locator('.ab-tela').count()
    res['1_secoes'] = pg.locator('.ab-tela .ab-h').all_inner_texts()
    res['1_blocos'] = pg.locator('.ab-bloco b').all_inner_texts()
    res['1_cartoes'] = [x for x in pg.locator('.ab-cartoes li').all_inner_texts()]
    res['1_numeros'] = pg.locator('.ab-lista').inner_text().replace('\n', ' | ')
    res['1_botoes'] = pg.locator('.ab-acoes button').all_inner_texts()
    res['1_foco_no_comecar'] = pg.evaluate("document.activeElement && document.activeElement.dataset.ab")
    tela(pg, 'ab-dir-pc'); tela(pg, 'ab-dir-pc-inteira', True)
    # 2. Começar → cartões; Esc volta ao Aprender
    pg.click('[data-ab="cartoes"]'); pg.wait_for_timeout(800)
    res['2_leitura'] = [pg.locator('.ab-tela').count(), pg.locator('.leitura').count(), (pg.locator('.leitura-conceito').first.inner_text() if pg.locator('.leitura-conceito').count() else '')]
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    res['2_volta_ao_aprender'] = [pg.locator('.leitura').count(), pg.locator('.aprender-tela').count()]
    # 3. Esc na abertura fecha só ela
    assunto(pg, *DA)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    res['3_esc'] = [pg.locator('.ab-tela').count(), pg.locator('.aprender-tela').count()]
    # 4. Já sei → questões
    assunto(pg, *DA)
    pg.click('[data-ab="questoes"]'); pg.wait_for_timeout(1500)
    res['4_foco'] = [pg.evaluate("document.body.classList.contains('modo-foco')"), pg.locator('.aprender-tela').count()]
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    # 5. BD: assunto com resumo, sem esquema
    assunto(pg, *SG)
    res['5_secoes'] = pg.locator('.ab-tela .ab-h').all_inner_texts()
    res['5_minuto'] = pg.locator('.ab-minuto').inner_text()[:80] if pg.locator('.ab-minuto').count() else None
    res['5_conceitos'] = pg.locator('.ab-conceitos li').count()
    tela(pg, 'ab-sgbd-pc', True)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # 6. celular
    pg.evaluate("document.querySelector('.aprender-tela [data-acao=\"fechar\"]')?.click()"); pg.wait_for_timeout(400)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(400)
    assunto(pg, *DA)
    res['6_cel_largura_ok'] = pg.evaluate("document.querySelector('.ab-tela').scrollWidth <= window.innerWidth + 1")
    res['6_cel_botao_fixo'] = pg.evaluate("getComputedStyle(document.querySelector('.ab-acoes')).position")
    tela(pg, 'ab-dir-cel'); tela(pg, 'ab-dir-cel-inteira', True)
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
