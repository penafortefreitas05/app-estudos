# v290: abrir o Reestudar não conta; o Bloco pergunta no fim. Reforço de matéria inteira diz os assuntos.
# Faixa nas Revisões, tela da limpeza, questões guardadas, volta pela abertura do assunto e pelo evento,
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8850
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
RE = ('Redes & Segurança da Informação', 'Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)'); DA = ('Direito Administrativo', 'Conceito, requisitos e atributos')
ES = ('Engenharia de Software & Agilidade', 'Métodos ágeis (Scrum, Kanban, XP)')
qs = []
for i in range(3): qs.append({"id": f"e{i}", "enunciado": f"ES {i}", "pergunta": f"ES {i}?", "alternativas": ["A","B","C","D"], "materia": ES[0], "assunto": ES[1], "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
for i in range(2): qs.append({"id": f"r{i}", "enunciado": f"Redes {i}", "pergunta": f"Redes {i}?", "alternativas": ["A","B","C","D"], "materia": RE[0], "assunto": RE[1], "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
agora = int(time.time() * 1000); dois = agora - 2 * 86400000
def trav(mat): return {"acertos": 0, "erros": 3, "tentativas": 3, "ultimaResposta": "errado", "ultimaConfianca": "certeza", "recentes": [0,0,0], "status": "erro", "revisaoEm": None, "travada": True, "ultimaData": dois, "materia": mat}
hist = {"e0": trav(ES[0]), "e1": trav(ES[0])}
hoje = time.strftime('%Y-%m-%d'); seg = time.strftime('%Y-%m-%d', time.localtime(time.time() - ((time.localtime().tm_wday) * 86400)))
fim = time.strftime('%Y-%m-%d', time.localtime(time.time() + ((6 - time.localtime().tm_wday) * 86400)))
semana = {seg: {"semana": seg, "inicio": hoje, "fim": fim, "confirmada": True, "novos": [], "reforcar": [{"materia": RE[0], "assunto": None, "motivo": "atrasada", "texto": "atrasada pelo peso da prova", "erros": 0}], "questoes": {"meta": 20, "novas": 0}, "simulado": None, "em": 1}}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h,sem]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('focopro_semana_metas', JSON.stringify(sem));
        localStorage.setItem('focopro_lab_dia_tipo', JSON.stringify({dia: new Date().toLocaleDateString('sv-SE'), sugerido: 'erros', escolhido: 'erros', motivo: ''}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist, semana])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def bloco(pg): pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1500)
def fechar_tudo(pg):
    for _ in range(3): pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelectorAll('.aprender-tela [data-acao=fechar], .ab-tela [data-ab=fechar]').forEach(b => b.click())"); pg.wait_for_timeout(400)
def h_(pg): return pg.evaluate("JSON.parse(localStorage.getItem('appEstudos_Historico'))")
def passo_reest(pg): return pg.evaluate("(() => { const b = document.querySelector('.bd-check[data-id=reestudar]'); return b ? b.getAttribute('aria-pressed') : 'sem passo'; })()")
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg); bloco(pg)
    res['1_agora'] = pg.locator('.bd-agora').first.inner_text().replace('\n', ' | ')[:420]
    tela(pg, 'cf-agora-pc')
    # 2. Ler: abre o Aprender (abertura do assunto) e começa os cartões; volta sem confirmar
    pg.locator('.bd-agora .bd-agora-btn').first.click(); pg.wait_for_timeout(1800)
    res['2_abertura'] = pg.locator('.ab-tela h2, .ab-titulo').first.inner_text() if pg.locator('.ab-tela h2, .ab-titulo').count() else None
    if pg.locator('[data-ab="cartoes"]').count(): pg.click('[data-ab="cartoes"]'); pg.wait_for_timeout(1200)
    fechar_tudo(pg); bloco(pg)
    h = h_(pg)
    res['2_ainda_travadas'] = [h['e0'].get('travada'), h['e1'].get('travada')]
    res['2_passo'] = passo_reest(pg)
    res['2_confirmar'] = pg.locator('.bd-confirmar').inner_text().replace('\n', ' | ') if pg.locator('.bd-confirmar').count() else None
    tela(pg, 'cf-confirmar-pc')
    # 3. Agora não: some a pergunta, nada muda
    pg.click('[data-bd="conf-nao"]'); pg.wait_for_timeout(400)
    res['3_sumiu'] = pg.locator('.bd-confirmar').count()
    res['3_ainda_travada'] = h_(pg)['e0'].get('travada')
    # 4. Abre de novo e confirma
    pg.evaluate("localStorage.setItem('focopro_estudo_aberto', JSON.stringify({materia: %s, assunto: %s, dia: new Date().toLocaleDateString('sv-SE'), em: Date.now()}))" % (json.dumps(ES[0]), json.dumps(ES[1])))
    fechar_tudo(pg); bloco(pg)
    pg.click('[data-bd="conf-sim"]'); pg.wait_for_timeout(800)
    h = h_(pg)
    res['4_liberadas'] = [h['e0'].get('travada'), h['e0'].get('revisaoEm') == hoje]
    res['4_passo'] = passo_reest(pg)
    res['4_sem_pergunta'] = pg.locator('.bd-confirmar').count()
    # 5. Reforço de matéria inteira: quais assuntos
    res['5_foco'] = pg.locator('.ms-foco').first.inner_text().replace('\n', ' | ') if pg.locator('.ms-foco').count() else None
    pg.locator('.bd-metas').screenshot(path='/tmp/teste/cf-foco-pc.png')
    # 6. Celular
    pg.set_viewport_size({'width': 390, 'height': 844}); fechar_tudo(pg)
    pg.evaluate("localStorage.setItem('focopro_estudo_aberto', JSON.stringify({materia: %s, assunto: %s, dia: new Date().toLocaleDateString('sv-SE'), em: Date.now()}))" % (json.dumps(RE[0]), json.dumps(RE[1])))
    bloco(pg)
    res['6_largura_ok'] = pg.evaluate("document.querySelector('.bd-tela').scrollWidth <= window.innerWidth + 1")
    if pg.locator('.bd-confirmar').count(): pg.locator('.bd-confirmar').screenshot(path='/tmp/teste/cf-confirmar-cel.png')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
