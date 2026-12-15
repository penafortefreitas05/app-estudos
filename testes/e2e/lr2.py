# v287: Reestudar some quando o assunto foi estudado depois do último erro (cartões revisados ontem).
# Antes: Faixa nas Revisões, tela da limpeza, questões guardadas, volta pela abertura do assunto e pelo evento,
# erro de simulado em assunto não estudado, celular.
import json, time, subprocess, sys
from playwright.sync_api import sync_playwright
PORTA = 8847
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
RE = ('Redes & Segurança da Informação', 'Fundamentos de redes (OSI, TCP/IP, equipamentos, tipos de rede)'); DA = ('Direito Administrativo', 'Conceito, requisitos e atributos')
qs = []
for i in range(3): qs.append({"id": f"r{i}", "enunciado": f"Redes {i}", "pergunta": f"Redes {i}?", "alternativas": ["A","B","C","D"], "materia": RE[0], "assunto": RE[1], "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
for i in range(2): qs.append({"id": f"d{i}", "enunciado": f"Dir {i}", "pergunta": f"Dir {i}?", "alternativas": ["A","B","C","D"], "materia": DA[0], "assunto": DA[1], "banca": "T", "nivel": 1, "tags": [], "concursos": ["ti"], "tipo": "multipla_escolha"})
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
agora = int(time.time() * 1000); dois = agora - 2 * 86400000; ontem_ms = agora - 86400000; ontem = time.strftime('%Y-%m-%d', time.localtime(time.time() - 86400))
def trav(mat): return {"acertos": 0, "erros": 3, "tentativas": 3, "ultimaResposta": "errado", "ultimaConfianca": "certeza", "recentes": [0,0,0], "status": "erro", "revisaoEm": None, "travada": True, "ultimaData": dois, "materia": mat}
hist = {"r0": trav(RE[0]), "r1": trav(RE[0]), "d0": trav(DA[0])}
res = {}; logs = []
def tela(pg, nome, cheia=False): pg.wait_for_timeout(350); pg.screenshot(path=f'/tmp/teste/{nome}.png', full_page=cheia)
def abrir(pg, mem):
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,h,mem]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', JSON.stringify(h));
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('focopro_cartoes_memoria', JSON.stringify(mem));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, hist, mem])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def reest(pg):
    pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1200)
    l = pg.locator('#bd-h-reest')
    r = pg.locator('#bd-h-reest').locator('xpath=..').inner_text().replace('\n', ' | ') if l.count() else None
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    return r
def h_(pg): return pg.evaluate("JSON.parse(localStorage.getItem('appEstudos_Historico'))")
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 1280, 'height': 900}, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    # A. Sem estudo depois do erro: Reestudar aparece com os dois assuntos
    abrir(pg, {})
    res['A_reestudar'] = reest(pg)
    # B. Cartões de Redes revisados ontem (depois do erro): Redes sai; Dir. Adm. fica
    abrir(pg, {"card-rs-n1-025": {"n": 1, "prox": "2099-01-01", "visto": ontem, "hist": [{"d": ontem, "r": "lembrei"}], "em": ontem_ms}})
    res['B_reestudar'] = reest(pg)
    h = h_(pg)
    res['B_redes_liberadas'] = [h['r0'].get('travada'), h['r0'].get('revisaoEm') == time.strftime('%Y-%m-%d'), h['d0'].get('travada')]
    # C. Abrir os cartões de Dir. Adm. pela abertura hoje: Dir. Adm. também sai
    pg.evaluate("document.getElementById('btn-aprender-barra').click()"); pg.wait_for_timeout(2500)
    pg.locator('.at-materia, [data-acao="materia"]').filter(has_text='Direito').first.click(); pg.wait_for_timeout(400)
    pg.locator('.at-assunto').filter(has_text=DA[1]).first.click(); pg.wait_for_timeout(1200)
    pg.click('[data-ab="cartoes"]'); pg.wait_for_timeout(1000)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('.aprender-tela [data-acao=fechar]')?.click()"); pg.wait_for_timeout(400)
    res['C_reestudar'] = reest(pg)
    res['C_dir_liberada'] = h_(pg)['d0'].get('travada')
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
