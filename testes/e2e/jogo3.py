# Ensaio do embarque (01/12): service worker de verdade, rede cortada, telas do navio no celular (412px)
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8842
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


def shot(pg, nome): pg.screenshot(path=f'/tmp/teste/pj-{nome}.png')

try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 900}, reduced_motion='reduce')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    ctx.route('**/*.supabase.co/**', lambda r: r.abort())
    pg.goto(URL); pg.wait_for_timeout(1200)
    ids = pg.evaluate("import('./js/lab/bolso-missoes.js').then(m => m.MISSOES_BOLSO.map(x => [x.id, x.diagnostico.certa, x.consertos.findIndex(c => c.certo)]))")
    ok = 0
    V2 = {'b1-outra-rede': ('PC3', 'ip', '192.168.10.13'), 'b1-mascara': ('PC2', 'mascara', '24'), 'b1-porta': ('SW-Escritorio', 'ligar', 'Fa0/3')}
    for mid, certa, fix in ids:
        try:
            pg.evaluate("document.querySelector('.pj') && document.querySelector('.pj').remove()")
            pg.evaluate(f"import('./js/jogo/plantao.js').then(m => m.abrirPlantao('{mid}'))"); pg.wait_for_selector('[data-acao=investigar]', timeout=5000)
            pg.click('[data-acao=investigar]'); pg.wait_for_timeout(150)
            if pg.locator('.pj-abas').count():
                # v297: capítulo no formato 2.0 (conserta agindo)
                no, campo, valor = V2[mid]
                pg.click(f'[data-no="{no}"]'); pg.wait_for_timeout(150)
                pg.click('[data-aba="consertar"]'); pg.wait_for_timeout(150)
                if campo == 'ligar': pg.click(f'[data-agir="ligar"][data-porta="{valor}"]')
                elif campo == 'mascara': pg.select_option('#pj-v-mascara', valor); pg.click('[data-agir="mascara"]')
                else: pg.fill(f'#pj-v-{campo}', valor); pg.click(f'[data-agir="{campo}"]')
                pg.wait_for_selector('.pj-q, .pj-res-tit', timeout=12000)
            else:
                pg.locator('.pj-acao, .pj-teste').first.click(); pg.wait_for_timeout(250)
                pg.click('[data-acao=diagnosticar]'); pg.wait_for_timeout(100)
                pg.click(f'[data-diag="{certa}"]'); pg.wait_for_timeout(100)
                pg.click('[data-acao=consertar]'); pg.wait_for_timeout(100)
                pg.click(f'[data-fix="{fix}"]'); pg.wait_for_selector('.pj-q, .pj-res-tit', timeout=8000)
            q = pg.locator('.pj-q')
            if q.count(): q.first.click(); pg.wait_for_timeout(100)
            t = pg.inner_text('.pj-res-tit'); est = pg.locator('.pj-est.grande.on').count()
            res[mid] = f'{t} · {est} estrelas'; ok += 1
        except Exception as e:
            res[mid] = 'FALHOU: ' + str(e).split(chr(10))[0][:140]
    res['TOTAL'] = f'{ok} de {len(ids)}'
    b.close()
finally:
    srv.terminate()
for k, v in res.items(): print(k, ':', v)
print('ERROS JS:', logs)
