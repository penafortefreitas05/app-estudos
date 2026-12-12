# Protocolo FocoPro, Regra 1 (12/12): errou -> chamado "Por que você errou?" -> a causa refaz a agenda,
# continua valendo depois de recarregar (histórico refeito) e aparece nos Relatórios.
import json, time, subprocess, sys, datetime, random
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
PORTA = 8835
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
def abrir_questoes(pg):
    pg.click('.home-explorar'); pg.wait_for_timeout(900)
    for t in ('Entendi', 'Pular', 'Ok'):
        try: pg.get_by_text(t, exact=True).first.click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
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
    abrir_questoes(pg)
    c1 = pg.locator('.card-questao:visible').first
    qid = c1.get_attribute('data-id')
    c1.locator('.opcao-item[data-letra="A"]').click(); c1.locator('.btn-responder[data-confianca="certeza"]').click(); pg.wait_for_timeout(1500)
    res['1_chamado'] = c1.locator('.ch-chamado').inner_text().replace('\n', ' | ') if c1.locator('.ch-chamado').count() else None
    res['1_aviso'] = c1.locator('.aviso-confianca').inner_text() if c1.locator('.aviso-confianca').count() else None
    antes = pg.evaluate(f"JSON.parse(localStorage.getItem('appEstudos_Historico'))['{qid}'].revisaoEm")
    c1.locator('.ch-chamado').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
    c1.screenshot(path='/tmp/teste/ch-antes.png')
    c1.locator('.ch-causa[data-causa="esqueci"]').click(); pg.wait_for_timeout(500)
    depois = pg.evaluate(f"JSON.parse(localStorage.getItem('appEstudos_Historico'))['{qid}'].revisaoEm")
    hoje_iso = datetime.date.today()
    res['2_agenda'] = [antes, depois, (hoje_iso + datetime.timedelta(days=3)).isoformat()]
    res['2_conserto'] = c1.locator('.ch-conserto').inner_text()
    res['2_causa_salva'] = pg.evaluate(f"JSON.parse(localStorage.getItem('focopro_causas_erro'))['{qid}'].ultima.causa")
    c1.screenshot(path='/tmp/teste/ch-depois.png')
    c1.locator('.ch-causa[data-causa="nao_sabia"]').click(); pg.wait_for_timeout(400)
    res['3_troca'] = [pg.evaluate(f"JSON.parse(localStorage.getItem('appEstudos_Historico'))['{qid}'].revisaoEm"), (hoje_iso + datetime.timedelta(days=1)).isoformat(), pg.evaluate(f"JSON.parse(localStorage.getItem('focopro_causas_erro'))['{qid}'].hist.length")]
    c1.locator('.ch-causa[data-causa="li_errado"]').click(); pg.wait_for_timeout(400)
    # segundo erro, na dúvida: chamado sem prioridade alta
    c2 = pg.locator('.card-questao:visible').nth(1)
    c2.locator('.opcao-item[data-letra="C"]').click(); c2.locator('.btn-responder[data-confianca="duvida"]').click(); pg.wait_for_timeout(1500)
    res['4_duvida_tag'] = c2.locator('.ch-tag').inner_text()
    c2.locator('.ch-causa[data-causa="chute"]').click(); pg.wait_for_timeout(300)
    # acerto: sem chamado
    c3 = pg.locator('.card-questao:visible').nth(2)
    c3.locator('.opcao-item[data-letra="B"]').click(); c3.locator('.btn-responder[data-confianca="certeza"]').click(); pg.wait_for_timeout(1500)
    res['5_acerto_sem_chamado'] = c3.locator('.ch-chamado').count() == 0
    # recarrega: o histórico é refeito e a causa reaplicada
    pg.reload(); pg.wait_for_timeout(5000)
    res['6_depois_de_recarregar'] = [pg.evaluate(f"JSON.parse(localStorage.getItem('appEstudos_Historico'))['{qid}'].revisaoEm"), (hoje_iso + datetime.timedelta(days=3)).isoformat()]
    # Relatórios: bloco "Por que você errou"
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator('.menu-item[data-acao="relatorios"]').click(); pg.wait_for_timeout(1500)
    pg.click('[data-rel="aba"][data-v="dia"]'); pg.wait_for_timeout(300)
    sec = pg.locator('.rel-sec', has_text='Por que você errou')
    res['7_relatorio'] = sec.inner_text().replace('\n', ' | ') if sec.count() else None
    if sec.count(): sec.screenshot(path='/tmp/teste/ch-relatorio.png')
    res['8_backup_aceita'] = pg.evaluate("import('./js/lab-backup.js').then(m => Object.keys(m).join(','))")
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
