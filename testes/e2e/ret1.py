# Ensaio do embarque (01/12): service worker de verdade, rede cortada, telas do navio no celular (412px)
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8831
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": 1700000000, "expires_in": 3600, "token_type": "bearer", "user": {"id": "00000000-0000-0000-0000-000000000001", "email": "t@e.com"}}
MATS = ['Português','Raciocínio Lógico & Matemática','Direito Administrativo','Micro e Macroeconomia','Engenharia de Software & Agilidade','Desenvolvimento, POO & Linguagens','Arquitetura de TI & Nuvem','Sistemas Operacionais & Hardware','Redes & Segurança da Informação','Banco de Dados & Dados','Governança, Gestão & Projetos de TI']
qs=[]; n=0
for m in MATS:
    for i in range(40):
        n+=1; qs.append({"id": f"q{n}", "enunciado": f"Questão {n} de {m}", "pergunta": f"Questão {n} de {m}: qual a alternativa B?", "alternativas": ["A","B","C","D"], "materia": m, "banca":"T", "nivel": 1+(i%3), "tags":[], "concursos":["ti"], "assunto": f"Assunto {i%4}", "tipo": "multipla_escolha"})
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
ontem = int((time.time()-86400)*1000); hoje = datetime.date.today().isoformat()
hist = {f"q{k}": dict(acertos=0, erros=1, tentativas=1, recentes=[0], nivel=0, anotacao="", ultimaData=ontem, ultimaResposta='errado', ultimaConfianca='certeza', status='erro', revisaoEm=hoje) for k in range(1, 440, 9)}
tres = (datetime.date.today()-datetime.timedelta(days=3)).isoformat()
notas = json.load(open('/mnt/user-data/uploads/f1429004-focopro-aprender-2026-12-10.json'))['laboratorio']['focopro_notas_aulas']
labseed = {'p3-ligar': {'feita': True, 'acertou': True, 'em': hoje}, 'p1-ping': {'feita': True, 'acertou': True, 'em': tres}}
res = {}; logs=[]; posts=[]
def passo(nome, f):
    try: res[nome] = f()
    except Exception as e: res[nome] = 'FALHOU: ' + str(e).split('\n')[0][:160]
def menu(pg, sel):
    pg.evaluate("document.getElementById('menu-toggle').checked = true"); pg.wait_for_timeout(300)
    pg.locator(sel).first.click()

posts_ret=[]
def rota(r):
    if 'retratos_diarios' in r.request.url and r.request.method == 'POST':
        posts_ret.append(r.request.post_data); r.fulfill(status=201, body='[]', headers={'content-type':'application/json'})
    else: r.abort()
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
    for t in ('Descartar','Pular','Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    pg.wait_for_timeout(3500)
    r0 = pg.evaluate("JSON.parse(localStorage.getItem('focopro_retratos')||'{}')")
    res['1_foto_ao_abrir'] = {d: {'n': v['resp']['n'], 'atributos': v['atributos'], 'tipo': v['tipo']} for d, v in r0.items()}
    pg.click('.home-explorar'); pg.wait_for_timeout(900)
    for t in ('Entendi','Pular','Ok'):
        try: pg.get_by_text(t, exact=True).first.click(timeout=800); pg.wait_for_timeout(300)
        except Exception: pass
    pg.evaluate("document.querySelectorAll('.dica-card').forEach(e=>e.remove())")
    pg.locator('.opcao-item[data-letra="B"]:visible').first.click(); pg.locator('.btn-responder[data-confianca="certeza"]:visible').first.click(); pg.wait_for_timeout(1200)
    c2 = pg.locator('.card-questao:visible').nth(1)
    c2.locator('.opcao-item[data-letra="A"]').click(); c2.locator('.btn-responder[data-confianca="duvida"]').click(); pg.wait_for_timeout(9000)
    r1 = pg.evaluate("JSON.parse(localStorage.getItem('focopro_retratos')||'{}')")
    d = list(r1.values())[-1]
    res['2_resp'] = d['resp']; res['2_materias'] = d['porMateria']; res['2_origem'] = d['origem']
    res['3_envios'] = len(posts_ret)
    corpo_post = json.loads(posts_ret[-1]) if posts_ret else None
    res['3_ultimo_envio'] = [{k: (v if k != 'dados' else {'n': v['resp']['n']}) for k, v in linha.items() if k in ('dia','aparelho','dados')} for linha in corpo_post] if corpo_post else None
    res['3_pendentes_depois'] = pg.evaluate("(() => { const e = JSON.parse(localStorage.getItem('focopro_retratos_envio')||'{}'); const r = JSON.parse(localStorage.getItem('focopro_retratos')||'{}'); return Object.values(r).filter(x => x.atualizadoEm > (e[x.dia]||0)).length; })()")
    # sem rede: continua gravando, envia quando volta
    ctx.set_offline(True); n_antes = len(posts_ret)
    c3 = pg.locator('.card-questao:visible').nth(2)
    c3.locator('.opcao-item[data-letra="B"]').click(); c3.locator('.btn-responder[data-confianca="certeza"]').click(); pg.wait_for_timeout(9000)
    res['4_offline_n'] = list(pg.evaluate("JSON.parse(localStorage.getItem('focopro_retratos')||'{}')").values())[-1]['resp']['n']
    res['4_offline_envios'] = len(posts_ret) - n_antes
    ctx.set_offline(False); pg.wait_for_timeout(6000)
    res['5_pendentes_fim'] = pg.evaluate("(() => { const e = JSON.parse(localStorage.getItem('focopro_retratos_envio')||'{}'); const r = JSON.parse(localStorage.getItem('focopro_retratos')||'{}'); return Object.values(r).filter(x => x.atualizadoEm > (e[x.dia]||0)).length; })()")
    res['5_ultimo_corpo'] = [{'dia': l['dia'], 'aparelho': l['aparelho'], 'n': l['dados']['resp']['n'], 'tipo': l['dados']['tipo']} for l in json.loads(posts_ret[-1])] if posts_ret else None
    res['5_voltou_envios'] = len(posts_ret) - n_antes
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
