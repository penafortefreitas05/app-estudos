# v287: limpar a revisão. Faixa nas Revisões, tela da limpeza, questões guardadas, volta pela abertura do assunto e pelo evento,
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8846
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
hoje_ms = int(time.time() * 1000); ontem = time.strftime('%Y-%m-%d', time.localtime(time.time() - 86400)); hojed = time.strftime('%Y-%m-%d')
def reg(mat, st, rev, ult): return {"acertos": 1 if ult == 'certo' else 0, "erros": 0 if ult == 'certo' else 1, "tentativas": 1, "ultimaResposta": ult, "ultimaConfianca": "certeza", "recentes": [1 if ult == 'certo' else 0], "status": st, "revisaoEm": rev, "ultimaData": hoje_ms - 3 * 86400000, "materia": mat}
hist = {"d0": reg(DA[0], 'erro', hojed, 'errado'), "d1": reg(DA[0], 'acerto', ontem, 'certo'),
        "s0": reg(SG[0], 'erro', hojed, 'errado'), "s1": reg(SG[0], 'erro', hojed, 'errado'), "s2": reg(SG[0], 'acerto', ontem, 'certo')}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('appEstudos_AprenderAprendidos', JSON.stringify({'Banco de Dados & Dados|Conceitos de SGBD': {em: 1}}));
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
def revisoes(pg):
    pg.evaluate("document.querySelector('.menu-item[data-acao=\\'revisoes\\']').click()"); pg.wait_for_timeout(1200)
def hist_(pg): return pg.evaluate("JSON.parse(localStorage.getItem('appEstudos_Historico'))")
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg)
    # 1. Antes da limpeza: faixa convidando, nada guardado
    revisoes(pg)
    res['1_faixa'] = pg.locator('.rv-limpeza').inner_text().replace('\n', ' | ') if pg.locator('.rv-limpeza').count() else None
    tela(pg, 'lr-faixa-antes')
    # 2. Tela da limpeza
    pg.click('[data-rv="limpar"]'); pg.wait_for_timeout(700)
    res['2_abriu'] = [pg.locator('.lr-tela').count(), pg.locator('.rv-limpeza').count()]
    res['2_materias'] = pg.locator('.lr-materia-cab h3').all_inner_texts()
    res['2_itens'] = [x.replace('\n', ' / ') for x in pg.locator('.lr-item').all_inner_texts()]
    res['2_marcados'] = pg.evaluate("[...document.querySelectorAll('.lr-item input')].map(i => i.checked)")
    res['2_resumo'] = pg.locator('.lr-resumo').inner_text()
    tela(pg, 'lr-tela-pc', True)
    # marcar todos e desmarcar todos numa matéria
    pg.locator('.lr-materia').filter(has_text='Direito').locator('[data-lr="todos"]').click(); pg.wait_for_timeout(200)
    res['2_todos'] = [pg.evaluate("[...document.querySelectorAll('.lr-item input')].map(i => i.checked)"), pg.locator('.lr-resumo').inner_text()]
    pg.locator('.lr-materia').filter(has_text='Direito').locator('[data-lr="todos"]').click(); pg.wait_for_timeout(200)
    res['2_desmarcou'] = pg.locator('.lr-resumo').inner_text()
    # 3. Salvar: Dir. Adm. não estudado sai; SGBD (Aprendi) fica
    pg.click('.lr-btn-principal'); pg.wait_for_timeout(1500)
    res['3_toast'] = pg.locator('.toast, .notificacao').last.inner_text() if pg.locator('.toast, .notificacao').count() else None
    h = hist_(pg)
    res['3_dir_guardadas'] = [bool(h['d0'].get('guardadaEstudo')), h['d0'].get('revisaoEm'), bool(h['d1'].get('guardadaEstudo'))]
    res['3_sgbd_intactas'] = [h['s0'].get('revisaoEm') == hojed, 'guardadaEstudo' in h['s0']]
    res['3_voltou_revisoes'] = pg.locator('.rv-limpeza').count()
    res['3_faixa_depois'] = pg.locator('.rv-limpeza').inner_text().replace('\n', ' | ') if pg.locator('.rv-limpeza').count() else None
    tela(pg, 'lr-faixa-depois', True)
    res['3_lista_sem_dir'] = pg.evaluate("[...document.querySelectorAll('.rv-limpeza ~ * .ce-q-materia, .ce-item')].filter(x => x.innerText.includes('Direito Adm')).length")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('.ce-sair[data-rv=\"fechar\"]')?.click()"); pg.wait_for_timeout(400)
    # 4. Reabrir a limpeza lembra a escolha
    revisoes(pg); pg.click('[data-rv="limpar"]'); pg.wait_for_timeout(600)
    res['4_lembrou'] = pg.evaluate("[...document.querySelectorAll('.lr-item')].map(i => [i.querySelector('.lr-nome').innerText.slice(0,12), i.querySelector('input').checked])")
    pg.click('.lr-tela [data-lr="fechar"]'); pg.wait_for_timeout(400)
    res['4_cancelar'] = pg.locator('.lr-tela').count()
    pg.evaluate("document.querySelector('.ce-sair[data-rv=\"fechar\"]')?.click()"); pg.wait_for_timeout(400)
    # 5. Estudar o assunto pela abertura: as questões voltam (erro hoje)
    assunto(pg, *DA)
    pg.click('[data-ab="cartoes"]'); pg.wait_for_timeout(1200)
    h = hist_(pg)
    res['5_voltaram'] = ['guardadaEstudo' in h['d0'], h['d0'].get('status'), h['d0'].get('revisaoEm') == hojed, 'guardadaEstudo' in h['d1'], h['d1'].get('revisaoEm')]
    res['5_estudados'] = pg.evaluate("Object.values(JSON.parse(localStorage.getItem('focopro_assuntos_estudados'))).map(x => [x.k, x.sim])")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('.aprender-tela [data-acao=\"fechar\"]')?.click()"); pg.wait_for_timeout(400)
    # 6. Desmarcar SGBD pela limpeza e conferir a contagem de guardadas na faixa
    revisoes(pg); pg.click('[data-rv="limpar"]'); pg.wait_for_timeout(600)
    pg.locator('.lr-item').filter(has_text='SGBD').locator('input').uncheck(); pg.wait_for_timeout(200)
    res['6_resumo'] = pg.locator('.lr-resumo').inner_text()
    pg.click('.lr-btn-principal'); pg.wait_for_timeout(1500)
    res['6_faixa'] = pg.locator('.rv-limpeza').inner_text().replace('\n', ' | ') if pg.locator('.rv-limpeza').count() else None
    res['6_placar_erros'] = pg.evaluate("document.body.innerText.includes('Guardada')")
    pg.evaluate("document.querySelector('.ce-sair[data-rv=\"fechar\"]')?.click()"); pg.wait_for_timeout(400)
    # 7. Celular
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(400)
    revisoes(pg); tela(pg, 'lr-faixa-cel')
    pg.click('[data-rv="limpar"]'); pg.wait_for_timeout(600)
    res['7_cel_largura_ok'] = pg.evaluate("document.querySelector('.lr-tela').scrollWidth <= window.innerWidth + 1")
    res['7_rodape_fixo'] = pg.evaluate("getComputedStyle(document.querySelector('.lr-rodape')).position")
    tela(pg, 'lr-tela-cel')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
