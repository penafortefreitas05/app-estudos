# Sugestão do app no Simulado (12/12): cartão com as matérias estudadas desde o último simulado,
# cores na lista de matérias, botão "Usar sugestão", sem internet.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8834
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
def dia(n): return (hoje - datetime.timedelta(days=n)).isoformat()
R = 'Redes & Segurança da Informação'; BD = 'Banco de Dados & Dados'; ES = 'Engenharia de Software & Agilidade'; SO = 'Sistemas Operacionais & Hardware'; DIR = 'Direito Administrativo'; PT = 'Português'
def D(m): return {"n": sum(v[0] for v in m.values()), "ok": sum(v[1] for v in m.values()), "cOk": 0, "cErr": 0, "dOk": 0, "dErr": 0, "m": m}
cache = {"v": 1, "userId": UID, "cursor": dia(1) + "T20:00:00.000Z", "atualizadoEm": int(time.time() * 1000), "dias": {
    dia(30): D({DIR: [20, 12]}),
    dia(6): D({R: [12, 9]}), dia(4): D({R: [20, 18], ES: [9, 9]}), dia(3): D({SO: [12, 11], PT: [5, 5]}),
    dia(2): D({R: [24, 20], BD: [11, 6]}), dia(1): D({ES: [6, 6], PT: [2, 2]})}}
simulados = [{"id": "s1", "em": dia(8) + "T15:00:00.000Z", "total": 40, "acertos": 30, "porMateria": {}}]
def rota(r): r.abort()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    ctx.route('**/*.supabase.co/**', rota)
    pg.goto(URL); pg.wait_for_timeout(1500)
    pg.evaluate("""async ([k,s,pac,cache,sims]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', '{}'); localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('focopro_relatorio_dias', JSON.stringify(cache)); localStorage.setItem('appEstudos_Simulados', JSON.stringify(sims));
        localStorage.setItem('appEstudos_SimuladoRapido', JSON.stringify({qtd: 60, materias: ['Banco de Dados & Dados'], tempo: 'sugerido'}));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, cache, simulados])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
    pg.evaluate("document.getElementById('btn-painel-simulado').click()"); pg.wait_for_timeout(1200)
    if pg.locator('.sm-aba[data-v="rapido"]').count(): pg.click('.sm-aba[data-v="rapido"]'); pg.wait_for_timeout(400)
    res['1_cartao'] = pg.inner_text('.sm-sug').replace('\n', ' | ')
    res['1_marcas'] = pg.evaluate("[...document.querySelectorAll('.sm-mat')].map(b => (b.classList.contains('sm-mat-estudou') ? 'E:' : b.classList.contains('sm-mat-parada') ? 'P:' : '') + b.querySelector('.sm-mat-nome').innerText.replace(/\\n/g,' '))")
    pg.screenshot(path='/tmp/teste/sug-antes.png', full_page=False)
    pg.click('[data-sm="rp-sugestao"]'); pg.wait_for_timeout(500)
    res['2_escolhidas'] = pg.evaluate("[...document.querySelectorAll('.sm-mat.ativo')].map(b => b.querySelector('.sm-mat-nome').firstChild.textContent)")
    res['2_qtd'] = pg.inner_text('.sm-chip.ativo[data-sm="rp-qtd"]')
    res['2_botao'] = pg.inner_text('.sm-sug-usar')
    res['2_resumo'] = pg.inner_text('.sm-resumo')
    h = pg.evaluate("document.querySelector('.sm-corpo').scrollHeight"); pg.set_viewport_size({'width': 412, 'height': min(h + 120, 3000)}); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/teste/sug-aplicada.png'); pg.set_viewport_size({'width': 412, 'height': 900})
    pg.click('[data-sm="rp-mat"][data-v="Português"]'); pg.wait_for_timeout(300)
    res['3_mudou_volta_botao'] = pg.inner_text('.sm-sug-usar')
    pg.click('[data-sm="fechar"]'); pg.wait_for_timeout(300)
    ctx.set_offline(True)
    pg.evaluate("document.getElementById('btn-painel-simulado').click()"); pg.wait_for_timeout(1000)
    res['4_offline_cartao'] = pg.locator('.sm-sug').count() == 1 and 'Redes' in pg.inner_text('.sm-sug')
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
