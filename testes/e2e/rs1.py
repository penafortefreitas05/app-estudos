# v285: regra do simulado. Matéria que caiu 10+ pontos (8+ questões nos dois) aparece no "Agora" do Bloco do dia
# por 7 dias, com botão que abre o treino da matéria (assuntos fracos primeiro); aviso na tela de resultado;
# some depois de 7 dias e depois de 15 respostas da matéria.
import json, time, subprocess, sys, datetime
from playwright.sync_api import sync_playwright
PORTA = 8843
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORTA), '--bind', '127.0.0.1'], cwd='/home/claude/app-estudos', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = f'http://127.0.0.1:{PORTA}/'
CHAVE = 'sb-fghcoxferprkzsemicnw-auth-token'
UID = "00000000-0000-0000-0000-000000000001"
sessao = {"access_token": "x.y.z", "refresh_token": "r", "expires_at": int(time.time()) + 86400, "expires_in": 3600, "token_type": "bearer", "user": {"id": UID, "email": "t@e.com"}}
ES = 'Engenharia de Software & Agilidade'; RD = 'Redes & Segurança da Informação'; BD = 'Banco de Dados & Dados'
ASS = {ES: ['Scrum', 'Testes', 'UML', 'Requisitos'], RD: ['IP', 'DNS'], BD: ['SQL', 'Normalização']}
qs = []; n = 0
for m, lista in ASS.items():
    for a in lista:
        for k in range(6):
            n += 1; qs.append({"id": f"q{n}", "enunciado": f"Questão {n}", "pergunta": f"{m[:5]} {a} {n}: qual a B?", "alternativas": ["A","B","C","D"], "materia": m, "banca": "T", "nivel": 1 + k % 2, "tags": [], "concursos": ["ti"], "assunto": a, "tipo": "multipla_escolha"})
pacote = {"baixadoEm": "2026-12-01T12:00:00.000Z", "questoes": qs, "gabaritos": {q["id"]: "B" for q in qs}}
agora = datetime.datetime.now()
def iso(dias): return (agora - datetime.timedelta(days=dias)).astimezone(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
def sims(d_ult, d_ant):
    return [
        {"id": "s2", "em": iso(d_ult), "total": 24, "acertos": 13, "porMateria": {
            ES: {"t": 8, "a": 3, "m": {}, "s": {"Scrum": {"t": 3, "a": 0, "m": {}}, "Testes": {"t": 3, "a": 1, "m": {}}, "UML": {"t": 2, "a": 2, "m": {}}}},
            RD: {"t": 8, "a": 6, "m": {}, "s": {}}, BD: {"t": 8, "a": 4, "m": {}, "s": {}}}},
        {"id": "s1", "em": iso(d_ant), "total": 30, "acertos": 26, "porMateria": {ES: {"t": 10, "a": 9, "m": {}, "s": {}}, RD: {"t": 10, "a": 8, "m": {}, "s": {}}, BD: {"t": 10, "a": 9, "m": {}, "s": {}}}},
    ]
res = {}; logs = []
def rota(r):
    if 'retratos_diarios' in r.request.url and r.request.method == 'POST': r.fulfill(status=201, body='[]', headers={'content-type': 'application/json'})
    else: r.abort()
def abrir(pg, simulados, retratos=None):
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate("""async ([k,s,pac,sim,ret]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('appEstudos_Historico', '{}');
        localStorage.setItem('appEstudos_DicasVistas', JSON.stringify({'antes-de-responder':1,'depois-de-responder':1,'confianca':1,'primeira-resposta':1,'tres-numeros':1}));
        localStorage.setItem('appEstudos_PacoteOffline', JSON.stringify({em: pac.baixadoEm, n: pac.questoes.length}));
        localStorage.setItem('appEstudos_Simulados', JSON.stringify(sim)); if (ret) localStorage.setItem('focopro_retratos', JSON.stringify(ret));
        await new Promise((ok,no)=>{const r=indexedDB.open('focopro-offline',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv');
          r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put(pac,'pacote');t.oncomplete=()=>ok();t.onerror=()=>no(t.error)};}); }""", [CHAVE, sessao, pacote, simulados, retratos])
    pg.reload(); pg.wait_for_timeout(4500)
    for t in ('Descartar', 'Pular', 'Entendi'):
        try: pg.get_by_text(t, exact=True).click(timeout=600); pg.wait_for_timeout(250)
        except Exception: pass
def bloco(pg): pg.evaluate("document.getElementById('btn-bloco-dia').click()"); pg.wait_for_timeout(1500)
def agora_txt(pg): return [x.replace('\n', ' | ')[:170] for x in pg.locator('.bd-agora-principal, .bd-agora-extra').all_inner_texts()]
def dia(d): x = agora - datetime.timedelta(days=d); return x.strftime('%Y-%m-%d')
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    for nome, vp in (('cel', {'width': 412, 'height': 900}), ('pc', {'width': 1280, 'height': 900})):
        ctx = b.new_context(service_workers='block', viewport=vp, timezone_id='America/Sao_Paulo'); ctx.route('**/*.supabase.co/**', rota)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        # 1. simulado há 2 dias: ES caiu 52 (90 → 38), BD caiu 40, Redes caiu 5 (fora)
        abrir(pg, sims(2, 9)); bloco(pg)
        a = agora_txt(pg); res[f'1_{nome}_agora'] = a
        res[f'1_{nome}_tem_ES_e_nao_Redes'] = [any('Recuperar Engenharia de Software: caiu 52' in x for x in a), any('Recuperar Redes' in x for x in a)]
        pg.locator('.bd-agora').screenshot(path=f'/tmp/teste/rs-agora-{nome}.png')
        # 2. botão abre o treino: 15 questões de ES, Scrum e Testes primeiro
        btn = pg.locator('.bd-agora [data-bd="agora-ir"]').filter(has_text='Treinar Engenharia')
        res[f'2_{nome}_botao'] = btn.count()
        btn.first.click(); pg.wait_for_timeout(1500)
        res[f'2_{nome}_foco'] = pg.evaluate("document.body.classList.contains('modo-foco')")
        perg = pg.locator('.card-questao:visible').all_inner_texts()
        res[f'2_{nome}_questoes'] = [len(perg), sorted({x.split(':')[0].split('\n')[-1][:12] for x in perg})[:6]]
        res[f'2_{nome}_primeira'] = (perg[0].split(':')[0].split('\n')[-1] if perg else '')[:30]
        pg.screenshot(path=f'/tmp/teste/rs-treino-{nome}.png')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        # 3. tela de resultado do simulado: aviso das quedas
        pg.evaluate("""async (sim) => { const m = await import('./js/simulado-tela.js'); m.abrirResultado({ total: 24, acertos: 13, brancos: 0, segundos: 1500, porMateria: sim[0].porMateria, certoErrado: {t:0,a:0,e:0}, erradas: [] }, [sim[1]], {}); }""", sims(0, 7))
        pg.wait_for_timeout(600)
        res[f'3_{nome}_aviso'] = pg.locator('.sm-queda').inner_text().replace('\n', ' | ') if pg.locator('.sm-queda').count() else None
        pg.locator('.sm-queda').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        pg.locator('.sm-queda').screenshot(path=f'/tmp/teste/rs-resultado-{nome}.png')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        # 4. simulado há 8 dias: não vale mais
        abrir(pg, sims(8, 15)); bloco(pg)
        res[f'4_{nome}_8dias_sem_queda'] = not any('Recuperar' in x for x in agora_txt(pg))
        # 5. treinou 15 de ES depois do simulado (retrato de ontem): ES sai, BD fica
        ret = {dia(1): {"v": 1, "dia": dia(1), "resp": {"n": 15, "ok": 12}, "porMateria": {ES: {"n": 15, "ok": 12}}, "atualizadoEm": 1}}
        abrir(pg, sims(2, 9), ret); bloco(pg)
        a = agora_txt(pg); res[f'5_{nome}_depois_treino'] = [any('Recuperar Engenharia' in x for x in a), any('Recuperar Banco de Dados: caiu 40' in x for x in a)]
        ctx.close()
    b.close()
finally:
    srv.terminate()
print(json.dumps(res, ensure_ascii=False, indent=1))
print('ERROS JS:', logs)
