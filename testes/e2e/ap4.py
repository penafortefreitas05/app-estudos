# v292 (D2): tela dos cartões em 3 colunas, mapa, faixa do esquema, Na prova; trilha da abertura.
# v291: Aprender em níveis. Início (resumo, continuar, matérias, vídeos) → página da matéria (números, continuar,
# assuntos com busca e filtros) → abertura do assunto → cartões. Esc, celular, offline.
# Faixa nas Revisões, tela da limpeza, questões guardadas, volta pela abertura do assunto e pelo evento,
# erro de simulado em assunto não estudado, celular.
import os, json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = int(os.environ.get('PORTA', '8854'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd=os.environ.get('RAIZ', '/home/claude/app-estudos'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
RE = ('Redes & Segurança da Informação', 'Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)'); DA = ('Direito Administrativo', 'Conceito, requisitos e atributos')
BD = ('Banco de Dados & Dados', 'Conceitos de SGBD'); BD2 = ('Banco de Dados & Dados', 'Normalização')
qs = []
def Q(pref, mat, ass, n):
    for i in range(n): qs.append({"id": f"{pref}{i}", "enunciado": f"{pref} {i}", "pergunta": f"{pref} {i}?", "alternativas": ["A","B","C","D"], "materia": mat, "assunto": ass, "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
import json as _j
_vis = []
for x in _j.load(open('/home/claude/app-estudos/data/aprender-cartoes.json')):
    if (x['materia'], x['assunto']) not in _vis: _vis.append((x['materia'], x['assunto']))
for k, (m, a) in enumerate(_vis): Q(f'x{k}_', m, a, 3)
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
        localStorage.setItem('appEstudos_AprenderAprendidos', JSON.stringify({'Redes & Segurança da Informação|Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)': {data: '2026-12-14', nivel: 0}, 'Banco de Dados & Dados|Normalização': {data: '2026-12-10', nivel: 1}, 'Banco de Dados & Dados|Modelagem de dados (MER e relacional)': {data: '2026-12-08', nivel: 0}, 'Português|Crase': {data: '2026-12-01', nivel: 0}, 'Direito Administrativo|Conceito, requisitos e atributos': {data: '2026-12-12', nivel: 0}}));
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
    for nome, vp in (('pc', {'width': 1366, 'height': 900}), ('cel', {'width': 390, 'height': 844})):
        ctx = b.new_context(service_workers='block', viewport=vp, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
        pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        abrir(pg); aprender(pg)
        pg.locator('.at-materia').filter(has_text='Direito').first.click(); pg.wait_for_timeout(600)
        pg.locator('.at-assunto').filter(has_text='Conceito, requisitos').first.click(); pg.wait_for_timeout(1500)
        res[f'{nome}_trilha'] = pg.locator('.ab-trilha').inner_text().replace('\n', ' ') if pg.locator('.ab-trilha').count() else None
        pg.screenshot(path=f"/tmp/teste/d2-abertura-{nome}.png", full_page=True)
        pg.click('[data-ab="cartoes"]'); pg.wait_for_timeout(1500)
        if pg.locator('.video-tela').count(): pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
        res[f'{nome}_d2'] = pg.evaluate("document.querySelector('.leitura').classList.contains('lv-d2')")
        res[f'{nome}_colunas'] = pg.evaluate("getComputedStyle(document.querySelector('.lv-grade')).display + ' | ' + getComputedStyle(document.querySelector('.lv-grade')).gridTemplateColumns")
        res[f'{nome}_mapa_visivel'] = pg.evaluate("getComputedStyle(document.querySelector('.lv-mapa')).display")
        res[f'{nome}_mapa'] = pg.locator('.lv-mapa-item').all_inner_texts()[:7]
        res[f'{nome}_esquema'] = pg.locator('.lv-faixa-esq').inner_text().replace('\n', ' ') if pg.locator('.lv-faixa-esq').count() else None
        res[f'{nome}_prova'] = pg.locator('.lv-prova').inner_text().replace('\n', ' | ')[:300]
        pg.screenshot(path=f"/tmp/teste/d2-leitura-{nome}.png")
        # pula pelo mapa para o 3º cartão (no PC); no celular abre o painel
        if nome == 'pc':
            pg.locator('.lv-mapa-item').nth(2).click(); pg.wait_for_timeout(500)
            res['pc_pulou'] = [pg.locator('.lv-mapa-item.atual').inner_text(), pg.locator('.leitura-contagem').inner_text(), pg.locator('.lv-faixa-esq').inner_text().replace('\n', ' ') if pg.locator('.lv-faixa-esq').count() else None]
            pg.screenshot(path=f"/tmp/teste/d2-leitura3-{nome}.png")
        else:
            res['cel_painel_antes'] = pg.evaluate("getComputedStyle(document.querySelector('.lv-prova')).display")
            pg.click('.lv-prova-btn'); pg.wait_for_timeout(400)
            res['cel_painel_depois'] = pg.evaluate("getComputedStyle(document.querySelector('.lv-prova')).display")
            res['cel_largura_ok'] = pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            pg.screenshot(path=f"/tmp/teste/d2-leitura-painel-cel.png")
        # Praticar pelo painel: fecha a leitura sem Aprendi
        if pg.locator('.lv-p-btn').count():
            pg.locator('.lv-p-btn').click(); pg.wait_for_timeout(1500)
            res[f'{nome}_praticar'] = [pg.locator('.leitura').count(), pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('appEstudos_AprenderAprendidos')||'{}')).some(k => k.includes('Conceito, requisitos'))")]
        ctx.close()
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
