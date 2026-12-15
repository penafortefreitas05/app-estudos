# v291: Aprender em níveis. Início (resumo, continuar, matérias, vídeos) → página da matéria (números, continuar,
# assuntos com busca e filtros) → abertura do assunto → cartões. Esc, celular, offline.
# Faixa nas Revisões, tela da limpeza, questões guardadas, volta pela abertura do assunto e pelo evento,
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8851
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
RE = ('Redes & Segurança da Informação', 'Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)'); DA = ('Direito Administrativo', 'Conceito, requisitos e atributos')
BD = ('Banco de Dados & Dados', 'Conceitos de SGBD'); BD2 = ('Banco de Dados & Dados', 'Normalização')
qs = []
def Q(pref, mat, ass, n):
    for i in range(n): qs.append({"id": f"{pref}{i}", "enunciado": f"{pref} {i}", "pergunta": f"{pref} {i}?", "alternativas": ["A","B","C","D"], "materia": mat, "assunto": ass, "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
Q('b', *BD, 6); Q('n', *BD2, 4); Q('r', *RE, 5)
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
agora = int(time.time() * 1000)
def reg(mat, ok): return {"acertos": 1 if ok else 0, "erros": 0 if ok else 1, "tentativas": 1, "ultimaResposta": 'certo' if ok else 'errado', "ultimaConfianca": "certeza", "recentes": [1 if ok else 0], "status": 'acerto' if ok else 'erro', "revisaoEm": None, "ultimaData": agora - 3 * 86400000, "materia": mat}
hist = {"b0": reg(BD[0], True), "b1": reg(BD[0], True), "b2": reg(BD[0], False), "r0": reg(RE[0], True)}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(400); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg, offline=False):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('appEstudos_AprenderAprendidos', JSON.stringify({'Redes & Segurança da Informação|Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)': {data: '2026-12-14', nivel: 0}}));
        localStorage.setItem('focopro_estudo_aberto', JSON.stringify({materia: 'Banco de Dados & Dados', assunto: 'Normalização', dia: new Date().toLocaleDateString('sv-SE'), em: Date.now()}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def aprender(pg): pg.evaluate("document.getElementById('btn-aprender-barra').click()"); pg.wait_for_timeout(2500)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1366, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg); aprender(pg)
    # 1. Início
    res['1_vista'] = pg.evaluate("document.querySelector('.aprender-tela').dataset.vista")
    res['1_resumo'] = pg.locator('.at-resumo').inner_text().replace('\n', ' | ')
    res['1_continuar'] = pg.locator('.at-continuar').inner_text().replace('\n', ' | ')
    res['1_materias'] = pg.locator('.at-materia .at-materia-texto').count()
    res['1_primeira'] = pg.locator('.at-materia').first.inner_text().replace('\n', ' | ')
    res['1_sem_rotina'] = pg.evaluate("['.at-plano', '.at-plano-area', '.at-nota'].map(s => document.querySelectorAll(s).length)")
    res['1_largura_ok'] = pg.evaluate("document.querySelector('.at-corpo').scrollWidth <= document.querySelector('.at-corpo').clientWidth + 1")
    tela(pg, 'ap-inicio-pc')
    pg.locator('.at-corpo').evaluate("e => e.scrollTop = 9999"); tela(pg, 'ap-inicio-pc-baixo')
    pg.locator('.at-corpo').evaluate("e => e.scrollTop = 0")
    # 2. Ajuda
    pg.click('[data-acao="ajuda"]'); pg.wait_for_timeout(200)
    res['2_ajuda'] = pg.evaluate("!document.querySelector('.at-ajuda').hidden")
    pg.click('[data-acao="ajuda"]'); pg.wait_for_timeout(200)
    # 3. Página da matéria
    pg.locator('.at-materia').filter(has_text='Banco de Dados').first.click(); pg.wait_for_timeout(800)
    res['3_vista'] = pg.evaluate("document.querySelector('.aprender-tela').dataset.vista")
    res['3_trilha'] = pg.locator('.at-trilha').inner_text().replace('\n', ' ')
    res['3_cab'] = pg.locator('.at-mat-cab').inner_text().replace('\n', ' | ')
    res['3_nums'] = pg.locator('.at-mat-nums').inner_text().replace('\n', ' | ')
    res['3_seguir'] = pg.locator('.at-mat-continuar').inner_text().replace('\n', ' | ')
    res['3_chips'] = pg.locator('.at-chips').inner_text().replace('\n', ' ')
    res['3_n_assuntos'] = pg.locator('.at-assunto').count()
    res['3_sgbd'] = pg.locator('.at-assunto').filter(has_text='Conceitos de SGBD').first.inner_text().replace('\n', ' | ')
    tela(pg, 'ap-materia-pc')
    # 4. Busca e filtro
    pg.fill('.at-busca', 'sql'); pg.wait_for_timeout(300)
    res['4_busca'] = pg.locator('.at-assunto').count()
    pg.fill('.at-busca', ''); pg.wait_for_timeout(200)
    pg.click('[data-filtro="feitos"]'); pg.wait_for_timeout(200)
    res['4_filtro_estudados'] = pg.locator('.at-assunto, .at-vazio').first.inner_text()
    pg.click('[data-filtro="todos"]'); pg.wait_for_timeout(200)
    # 5. Esc volta ao início; trilha volta também
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    res['5_esc_volta'] = pg.evaluate("document.querySelector('.aprender-tela') && document.querySelector('.aprender-tela').dataset.vista")
    pg.locator('.at-materia').filter(has_text='Redes').first.click(); pg.wait_for_timeout(500)
    pg.click('.at-voltar'); pg.wait_for_timeout(300)
    res['5_trilha_volta'] = pg.evaluate("document.querySelector('.aprender-tela').dataset.vista")
    # 6. Assunto → abertura → cartões
    pg.locator('.at-materia').filter(has_text='Banco de Dados').first.click(); pg.wait_for_timeout(500)
    pg.locator('.at-assunto').filter(has_text='Conceitos de SGBD').first.click(); pg.wait_for_timeout(1500)
    res['6_abertura'] = pg.locator('.ab-tela').count()
    if pg.locator('[data-ab="cartoes"]').count(): pg.click('[data-ab="cartoes"]'); pg.wait_for_timeout(1500)
    res['6_leitura'] = pg.locator('.leitura').count()
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    res['6_volta_para'] = pg.evaluate("document.querySelector('.aprender-tela') && document.querySelector('.aprender-tela').dataset.vista")
    # 8. Regras puras no navegador (estudado = Aprendi OU confirmado; abrir não conta)
    res['8_regras'] = pg.evaluate("""async () => {
        const T = await import('./js/aprender-tela.js'); const E = await import('./js/assuntos-estudados.js');
        const A = (materia, assunto) => ({ materia, assunto, cartoes: [{ id: assunto + '1' }, { id: assunto + '2' }] });
        const l = [A('X', 'um'), A('X', 'dois'), A('Y', 'tres')]; const ap = { 'X|um': { data: '2026-12-10', nivel: 0 } };
        const r = [T.estadoDe(l[0], ap), T.estadoDe(l[1], ap, E.lerEstudados())];
        E.confirmarEstudo('X', 'dois', 1000); r.push(T.estadoDe(l[1], ap, E.lerEstudados()), T.estadoDe(l[1], ap));
        E.abrirEstudo('Y', 'tres'); r.push(T.estadoDe(l[2], ap, E.lerEstudados()));
        r.push(JSON.stringify(T.progressoDaMateria(l.slice(0, 2), ap, E.lerEstudados())));
        r.push(T.filtrarAssuntos(l, 'feitos', '', ap, E.lerEstudados()).map(a => a.assunto).join(','));
        r.push(JSON.stringify(T.escolherContinuar(T.agruparPorMateria(l, ['Y', 'X']), { materia: 'X', assunto: 'um' }, ap, E.lerEstudados())));
        return r; }""")
    # 7. Celular
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(300)
    if not pg.locator('.aprender-tela').count(): aprender(pg)
    res['7_largura_ok'] = pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1 && document.querySelector('.at-corpo').scrollWidth <= document.querySelector('.at-corpo').clientWidth + 1")
    tela(pg, 'ap-inicio-cel')
    pg.locator('.at-materia').filter(has_text='Banco de Dados').first.click(); pg.wait_for_timeout(600)
    res['7_materia_largura_ok'] = pg.evaluate("document.querySelector('.at-corpo').scrollWidth <= document.querySelector('.at-corpo').clientWidth + 1")
    tela(pg, 'ap-materia-cel')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
