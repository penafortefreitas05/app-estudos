# v288: metas da semana no Bloco do dia. Proposta (trocar, tirar, confirmar), andamento, Estudar, seletor com 'Da sua semana', celular.
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8861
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
def bloco2(pg): pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1800)
def caixa(pg, sel): return pg.evaluate(f"(() => {{ const r = document.querySelector('{sel}')?.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width)] : null; }})()")
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    abrir(pg); bloco2(pg)
    if pg.locator('[data-bd="mt-confirmar"]').count(): pg.click('[data-bd="mt-confirmar"]'); pg.wait_for_timeout(600)
    # 1. duas colunas no PC
    a, bb = caixa(pg, '.bd-col-a'), caixa(pg, '.bd-col-b')
    res['1_colunas_pc'] = {'a': a, 'b': bb, 'lado_a_lado': bool(a and bb and bb[0] > a[0] + a[2] and abs(bb[1] - a[1]) < 5)}
    res['1_ordem_a'] = pg.eval_on_selector_all('.bd-col-a > *', "els => els.map(e => e.className.replace('bd-sec ', ''))")
    res['1_ordem_b'] = pg.eval_on_selector_all('.bd-col-b > *', "els => els.map(e => e.className.replace('bd-sec ', ''))")
    # 2. sem repetição: nada de "Passos de hoje", Misturadas/Cartões/"Revisar hoje" em seção própria
    res['2_titulos'] = pg.locator('.bd-tela h3').all_inner_texts()
    txt = pg.locator('.bd-corpo').inner_text()
    res['2_revisar_hoje_vezes'] = txt.count('Revisar hoje')
    res['2_misturadas_vezes'] = txt.count('Misturadas do dia')
    # 3. um azul sólido visível (o do Agora)
    res['3_azuis'] = pg.evaluate("""[...document.querySelectorAll('.bd-tela button')].filter(b => b.offsetParent && getComputedStyle(b).backgroundColor === 'rgb(37, 99, 235)').map(b => b.textContent.trim())""")
    # 4. botões visíveis com 44 px ou mais
    res['4_baixos'] = pg.evaluate("""[...document.querySelectorAll('.bd-tela button, .bd-tela summary')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim().slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().height))""")
    # 5. texto visível menor que 13 px
    res['5_menor_13'] = pg.evaluate("""(() => { const s = new Set(); const w = document.createTreeWalker(document.querySelector('.bd-tela'), NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const t = w.currentNode; if (!t.textContent.trim()) continue; const e = t.parentElement; if (!e.offsetParent && e.tagName !== 'SUMMARY') continue;
          const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) s.add(e.parentElement.className.split(" ")[0] + ">" + e.tagName + "." + e.className.split(' ')[0] + ' ' + f); } return [...s]; })()""")
    # 6. metas: recolhidas; o atalho do cabeçalho abre
    res['6_topo'] = pg.locator('.bd-topo-metas').inner_text().replace('\n', ' | ')
    res['6_recolhida'] = pg.evaluate("!document.querySelector('.ms-det').open")
    pg.click('[data-bd="ms-ir"]'); pg.wait_for_timeout(800)
    res['6_abriu'] = pg.evaluate("document.querySelector('.ms-det').open")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); bloco2(pg)
    res['6_aberta_ao_voltar'] = pg.evaluate("document.querySelector('.ms-det').open")
    # 7. passos: abrir, marcar um, continuam abertos depois de redesenhar
    pg.click('.bd-passos-det > summary'); pg.wait_for_timeout(300)
    pg.locator('.bd-check:not([disabled])').last.click(); pg.wait_for_timeout(500)
    res['7_passos_abertos'] = pg.evaluate("document.querySelector('.bd-passos-det').open")
    res['7_estado'] = pg.locator('.bd-tipo-estado').inner_text()
    pg.locator('.bd-check:not([disabled])').last.click(); pg.wait_for_timeout(400)
    tela(pg, 'bl-pc-passos', True)
    # 8. decisões: estudo aberto e reteste de hoje ficam no alto da coluna principal
    pg.evaluate("""(() => { localStorage.setItem('focopro_estudo_aberto', JSON.stringify({materia:'Banco de Dados & Dados', assunto:'Conceitos de SGBD', dia: new Date().toLocaleDateString('sv-SE'), em: Date.now()})); })()""")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); bloco2(pg)
    pg.click('[data-bd="novo-reteste"]'); pg.wait_for_timeout(300)
    res['8_form_na_col_b'] = pg.locator('.bd-col-b .bd-form').count()
    pg.click('[data-bd="cancelar-reteste"]'); pg.wait_for_timeout(300)
    res['8_ordem_a'] = pg.eval_on_selector_all('.bd-col-a > *', "els => els.map(e => e.className.replace('bd-sec ', ''))")[:3]
    h = pg.evaluate("document.querySelector('.bd-corpo').scrollHeight + 200"); pg.set_viewport_size({'width': 1280, 'height': h}); pg.wait_for_timeout(400)
    tela(pg, 'bl-pc-decisao')
    pg.set_viewport_size({'width': 1280, 'height': 900})
    # 9. celular: uma coluna (contexto embaixo), cabeçalho com as metas
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(500)
    a, bb = caixa(pg, '.bd-col-a'), caixa(pg, '.bd-col-b')
    res['9_uma_coluna'] = bool(a and bb and bb[1] > a[1] and abs(bb[0] - a[0]) < 3)
    res['9_largura_sobra'] = pg.evaluate("document.querySelector('.bd-corpo').scrollWidth - document.querySelector('.bd-corpo').clientWidth")
    res['9_baixos'] = pg.evaluate("""[...document.querySelectorAll('.bd-tela button, .bd-tela summary')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim().slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().height))""")
    h = pg.evaluate("document.querySelector('.bd-corpo').scrollHeight + 200"); pg.set_viewport_size({'width': 390, 'height': h}); pg.wait_for_timeout(400)
    tela(pg, 'bl-cel')
    # 10. largura média (tablet): uma coluna, sem estourar
    pg.set_viewport_size({'width': 820, 'height': 900}); pg.wait_for_timeout(400)
    a, bb = caixa(pg, '.bd-col-a'), caixa(pg, '.bd-col-b')
    res['10_tablet_uma_coluna'] = bool(a and bb and bb[1] > a[1])
    ctx.close()
finally:
    srv.terminate(); print(json.dumps(res, ensure_ascii=False, indent=1)); print('ERROS JS:', logs)
