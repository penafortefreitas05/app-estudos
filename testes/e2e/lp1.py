# Laboratório ligado à prova (13/12): bloco de itens C/E no fim da missão, em branco, chamado com causa,
# o laboratório por baixo não recebe o clique, item errado volta no fim da missão seguinte, bloco nos Relatórios.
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
res = {}; logs = []
def rota(r): r.abort()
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
    # monta o bloco do fim da missão bd-1 dentro de um painel de missão falso, com um "laboratório" ouvindo cliques
    pg.evaluate("""async () => { const L = await import('./js/lab/itens-prova.js');
        window.__labCliques = 0;
        const painel = document.createElement('div'); painel.className = 'bc-missao'; painel.id = 'painel-teste';
        painel.style.cssText = 'position:fixed;inset:0;z-index:5000;overflow:auto;background:#0b1220;padding:16px';
        painel.addEventListener('click', () => { window.__labCliques++; });
        painel.innerHTML = '<p class="bc-bom"><b>Missão concluída ✓</b></p>' + L.htmlItensProva('bd-1');
        document.body.appendChild(painel); }""")
    pg.wait_for_timeout(300)
    res['1_itens'] = pg.locator('#painel-teste .lp-item').count()
    pg.screenshot(path='/tmp/teste/lp-antes.png')
    it1 = pg.locator('#painel-teste .lp-item').nth(0)
    it1.locator('[data-lp="C"]').click(); pg.wait_for_timeout(200)       # gabarito Errado
    it1 = pg.locator('#painel-teste .lp-item').nth(0)
    res['2_resultado'] = it1.locator('.lp-res').inner_text()[:90]
    res['2_chamado'] = it1.locator('.lp-perg').inner_text()
    it1.locator('[data-lp-causa="esqueci"]').click(); pg.wait_for_timeout(200)
    it1 = pg.locator('#painel-teste .lp-item').nth(0)
    res['3_volta'] = it1.locator('.lp-volta').inner_text()
    it2 = pg.locator('#painel-teste .lp-item').nth(1)
    it2.locator('[data-lp="B"]').click(); pg.wait_for_timeout(200)
    it2 = pg.locator('#painel-teste .lp-item').nth(1)
    res['4_branco'] = [it2.locator('.lp-res').inner_text()[:40], it2.locator('.lp-perg').inner_text()]
    res['5_lab_nao_recebeu_clique'] = pg.evaluate("window.__labCliques")
    pg.screenshot(path='/tmp/teste/lp-depois.png', full_page=False)
    res['6_guardado'] = pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('focopro_lab_itens_prova')))")
    res['7_causa_geral'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_causas_erro'))['lab:bd-1#0'].ultima.causa")
    # o item errado volta daqui a 3 dias (esqueci) no fim de outra missão da área bd: simula a data
    res['8_volta_em'] = pg.evaluate("JSON.parse(localStorage.getItem('focopro_lab_itens_prova'))['bd-1#0'].voltaEm")
    res['9_volta_no_bloco'] = pg.evaluate("""async (d) => { const L = await import('./js/lab/itens-prova.js'); const h = L.htmlItensProva('bd-5', d); return h.includes('Voltando de antes') && h.includes('bd-1#0'); }""", res['8_volta_em'])
    pg.evaluate("document.getElementById('painel-teste').remove()")
    # Relatórios: bloco Laboratório na prova (aba Dia)
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(1500)
    pg.click('[data-rel="aba"][data-v="dia"]'); pg.wait_for_timeout(300)
    sec = pg.locator('.rel-sec', has_text='Laboratório na prova')
    res['10_relatorio'] = sec.inner_text().replace('\n', ' | ') if sec.count() else pg.inner_text('.rel-corpo')[:200]
    sec2 = pg.locator('.rel-sec', has_text='Por que você errou')
    res['11_causas_relatorio'] = sec2.inner_text().replace('\n', ' | ')[:160] if sec2.count() else None
    # de verdade, no Laboratório de BD (computador): missão bd-0 até o fim e o bloco aparece embaixo
    pg.set_viewport_size({'width': 1366, 'height': 900}); pg.wait_for_timeout(300)
    pg.evaluate("import('./js/lab/bd.js').then(m => m.abrirLabBD())"); pg.wait_for_timeout(2500)
    pg.locator('[data-acao="missoes"]').first.click(); pg.wait_for_timeout(400)
    pg.locator('[data-iniciar="0"]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-acao="tabelas"]').click(); pg.wait_for_timeout(800)
    for sql in ('SELECT * FROM empregado;', 'SELECT nome, salario FROM empregado WHERE departamento_id = 1;'):
        pg.fill('.bd-editor', sql); pg.locator('[data-acao="executar"]').click(); pg.wait_for_timeout(900)
    pg.locator('.bc-pergunta [data-resp="0"]').click(); pg.wait_for_timeout(600)
    res['12_bloco_real'] = pg.locator('.bc-missao .lp-bloco .lp-item').count()
    pg.locator('.bc-missao .lp-item').first.locator('[data-lp="E"]').click(); pg.wait_for_timeout(300)   # gabarito Certo
    res['13_real_ainda_aberto'] = pg.locator('.bc-missao .lp-bloco').count() == 1 and pg.locator('.bc-missao .lp-item.lp-feito').count() == 1
    pg.locator('.bc-missao .lp-bloco').scroll_into_view_if_needed(); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/teste/lp-real-bd.png')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
