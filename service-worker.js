// ============================================================
// service-worker.js - Cache dos arquivos do app (FocoPro)
// ============================================================
// Regra de segurança: só arquivos do PRÓPRIO site entram no cache.
// Respostas da API do Supabase (questões, histórico, login) nunca são guardadas:
// antes, o banco inteiro e o histórico ficavam no cache do navegador mesmo após o logout.
//
// Como as atualizações chegam (item 16b do roadmap):
//   - O app abre direto do cache (instantâneo, funciona sem internet).
//   - O navegador confere este arquivo a cada abertura. Se o CACHE_NAME mudou, a versão nova
//     baixa TODOS os arquivos de uma vez em segundo plano e o app mostra "Nova versão disponível".
//   - Tocar em "Atualizar" (ou fechar e abrir o app) troca para a versão nova inteira.
// POR ISSO: a cada publicação que muda qualquer arquivo do site, suba o número do CACHE_NAME.
// Sem isso, quem já tem o app continua na versão antiga.

const CACHE_NAME = 'focopro-v297';

// Vídeos "Aprenda em 1 min": cache PRÓPRIO, fora do CACHE_NAME. Quem baixa é a página (botão "Baixar para ver
// sem internet"); aqui o service worker só (1) preserva esse cache nas atualizações e (2) serve os vídeos
// baixados com suporte a Range (o Chrome do Android pede o vídeo por faixas e precisa de resposta 206).
const PREFIXO_VIDEOS = 'focopro-videos';
// v235 (auditoria L2): o motor do Laboratório SQL fica num cache PRÓPRIO, com a versão no nome, que as
// atualizações do app não apagam. Ele é baixado junto na instalação; assim o SQL funciona sem internet
// mesmo logo depois de uma versão nova (no navio, por exemplo).
const CACHE_SQL = 'focopro-sqljs-1.14.2';
const ARQUIVOS_SQL = ['./js/vendor/sqljs-1.14.2/worker.sql-wasm.js', './js/vendor/sqljs-1.14.2/sql-wasm.wasm'];
const CACHE_VIDEOS = 'focopro-videos-v1';

const RECURSOS_ESTATICOS = [
    './',
    './index.html',
    './manifest.json',
    './css/style.css',
    './css/aprender.css',
    './css/bloco.css',
    './js/app.js',
    './js/menu.js',
    './js/aprender-app.js',
    './js/reportar-questao.js',
    './js/importar-questoes.js',
    './js/modo-foco.js',
    './js/ui.js',
    './js/util.js',
    './js/retrato.js',
    './js/jogo/plantao.js',
    './js/jogo/extras-redes.js',
    './js/jogo/acoes.js',
    './js/jogo/treino.js',
    './css/jogo.css',
    './js/relatorios.js',
    './js/relatorios-tela.js',
    './js/sugestao-simulado.js',
    './js/causas-erro.js',
    './js/chamado-erro.js',
    './js/equilibrio.js',
    './js/medidas.js',
    './js/progressao.js',
    './js/memoria-cartoes.js',
    './js/misturadas.js',
    './js/agora.js',
    './js/sincronia.js',
    './js/regra-simulado.js',
    './js/abertura-assunto.js',
    './js/assuntos-estudados.js',
    './js/limpar-revisao.js',
    './js/semana-metas.js',
    './js/aprender-materias.js',
    './js/painel-prova.js',
    './js/questoes-prova.js',
    './js/simulado.js',
    './js/storage.js',
    './js/notifications.js',
    './js/api.js',
    './js/auth.js',
    './js/supabase.js',
    './js/pwa.js',
    './js/video-aprenda.js',
    './js/feed-videos.js',
    './data/videos.json',
    './js/registro-abertura.js',
    './js/revisao.js',
    './js/primeiros-passos.js',
    './js/aprender-tela.js',
    './js/meu-dia.js',
  './js/lab-feitas.js',
  './js/anotacoes.js',
  './js/dia.js',
    './js/conta.js', './js/personagem.js', './img/personagem.webp',
    './js/leitura.js',
    './js/seletor-assunto.js',
    './js/filtros-tela.js',
    './js/caderno-erros.js',
    './js/revisoes-tela.js',
    './js/bloco.js',
    './js/bloco-tela.js',
    './js/icones.js',
  './js/plano.js',
  './js/prioridade.js',
  './js/ordem-assuntos.js',
  './js/simulado-tela.js',
  './js/receita.js',
  './js/offline-pacote.js',
  './js/modelo-prova.js',
  './js/home-painel.js',
  './js/nivel-praticar.js',
  './js/lab-backup.js',
  './js/lab/ipv4.js',
  './js/lab/motor.js',
  './js/lab/bancada.js',
  './js/lab/missoes.js',
  './js/lab/so.js',
  './js/lab/so-missoes.js',
  './js/lab/escalonador.js',
  './js/lab/paginacao.js',
  './js/lab/deadlock.js',
  './js/lab/navegar.js',
  './js/lab/bd.js',
  './js/lab/itens-prova.js',
  './js/lab/bd-missoes.js',
  './js/lab/es.js',
  './js/lab/es-missoes.js',
  './js/lab/casos.js',
  './js/lab/pt.js',
  './js/lab/pt-missoes.js',
  './js/lab/rlm.js',
  './js/lab/rlm-missoes.js',
  './js/lab/rlm-logica.js',
  './js/lab/transacoes.js',
  './js/lab/normalizacao.js',
  './js/lab/bolso.js',
  './js/lab/bolso-missoes.js',
  './js/lab/bolso-bd.js',
  './js/lab/bolso-bd-missoes.js',
    './data/resumos-assunto.json',
    './data/aprender-assuntos.json',
    './data/aprender-cartoes.json',
    './js/laboratorio-sql.js',
    // O motor do laboratório SQL (js/vendor/sqljs-*) fica no CACHE_SQL (ver o topo): não entra aqui.
    './js/vendor/supabase-js-2.117.3.min.js',
    './icons/android-chrome-192x192.png',
    './icons/android-chrome-512x512.png',
    './icons/maskable-512x512.png',
    './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
    // cache: 'reload' = busca no servidor, ignorando o cache HTTP do navegador
    event.waitUntil(Promise.all([
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(RECURSOS_ESTATICOS.map((url) => new Request(url, { cache: 'reload' })))),
        // motor SQL: só baixa se ainda não estiver guardado; se falhar, não impede a instalação
        caches.open(CACHE_SQL).then(async (cache) => {
            for (const url of ARQUIVOS_SQL) { if (!(await cache.match(url))) await cache.add(url); }
        }).catch(() => {})
    ]));
    // Sem skipWaiting aqui: a versão nova espera o "Atualizar" (ou o app ser fechado),
    // para não trocar os arquivos no meio de um simulado.
});

// O botão "Atualizar" do aviso de versão nova manda esta mensagem
self.addEventListener('message', (event) => {
    if (event.data && event.data.tipo === 'ativar-versao-nova') self.skipWaiting();
});

// Apaga os caches de versões anteriores (inclusive o focopro-v4, que tinha dados da API), MENOS os de vídeos baixados
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((chaves) => Promise.all(
                chaves.filter((chave) => chave !== CACHE_NAME && chave !== CACHE_SQL && !chave.startsWith(PREFIXO_VIDEOS)).map((chave) => caches.delete(chave))
            ))
            .then(() => self.clients.claim())
    );
});

// Lê o cabeçalho Range ("bytes=0-", "bytes=100-200", "bytes=-500"). Devolve { inicio, fim } (fim inclusive),
// null se não há Range utilizável (responde o arquivo inteiro) ou 'invalido' se está fora do arquivo (416).
function lerRange(cabecalho, total) {
    if (!cabecalho) return null;
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(cabecalho).trim());
    if (!m || (m[1] === '' && m[2] === '')) return null;
    let inicio, fim;
    if (m[1] === '') { // últimos N bytes
        const n = Number(m[2]);
        if (!n) return 'invalido';
        inicio = Math.max(0, total - n); fim = total - 1;
    } else {
        inicio = Number(m[1]);
        fim = m[2] === '' ? total - 1 : Math.min(Number(m[2]), total - 1);
    }
    if (!(inicio >= 0) || inicio >= total || fim < inicio) return 'invalido';
    return { inicio, fim };
}

function ehVideo(url) {
    return /\/videos\/[^/]+\.(mp4|webm)$/i.test(url.pathname);
}

// Vídeo baixado: serve do cache (com Range). Vídeo não baixado: vai para a rede, sem guardar.
async function responderVideo(req) {
    const cache = await caches.open(CACHE_VIDEOS);
    const guardado = await cache.match(req.url, { ignoreSearch: true });
    if (!guardado) return fetch(req);
    const buf = await guardado.arrayBuffer();
    const total = buf.byteLength;
    const tipo = guardado.headers.get('Content-Type') || 'video/mp4';
    const r = lerRange(req.headers.get('range'), total);
    if (r === 'invalido') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
    if (!r) return new Response(buf, { status: 200, headers: { 'Content-Type': tipo, 'Content-Length': String(total), 'Accept-Ranges': 'bytes' } });
    const parte = buf.slice(r.inicio, r.fim + 1);
    return new Response(parte, {
        status: 206,
        headers: { 'Content-Type': tipo, 'Content-Length': String(parte.byteLength), 'Content-Range': `bytes ${r.inicio}-${r.fim}/${total}`, 'Accept-Ranges': 'bytes' }
    });
}

// Arquivos do próprio site: primeiro o cache (abre na hora), rede só se não estiver lá.
// Todo o resto (Supabase, fontes externas) passa direto, sem cache.
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    if (ehVideo(url)) { event.respondWith(responderVideo(req)); return; }

    if (url.pathname.includes('/js/vendor/sqljs-')) {
        event.respondWith(caches.open(CACHE_SQL).then(async (cache) => {
            const guardada = await cache.match(req, { ignoreSearch: true });
            if (guardada) return guardada;
            const r = await fetch(req);
            if (r && r.status === 200 && r.type === 'basic') cache.put(req, r.clone());
            return r;
        }));
        return;
    }

    // Abrir o app (qualquer endereço do site) = a página principal guardada
    const ehNavegacao = req.mode === 'navigate';

    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const guardada = ehNavegacao
                ? (await cache.match('./index.html')) || (await cache.match('./'))
                : await cache.match(req, { ignoreSearch: true });
            if (guardada) return guardada;

            const respostaRede = await fetch(req);
            if (respostaRede && respostaRede.status === 200 && respostaRede.type === 'basic') {
                cache.put(req, respostaRede.clone());
            }
            return respostaRede;
        })
    );
});