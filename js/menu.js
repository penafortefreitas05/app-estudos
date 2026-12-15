// ============================================================
// js/menu.js - Menu lateral, barra recolhível (computador), logo e as telas Revisões e Caderno
// ============================================================
// Saiu do app.js na refatoração parte 3 (12/2026), sem reescrever o código.
import { showToast } from './notifications.js';
import { lerBloco, usarUsuarioRetestes } from './bloco.js';
import { naFila, aplicarExclusoes } from './revisao.js';
import { varreduraFeita } from './assuntos-estudados.js';
import { salvarHistorico } from './storage.js';
import { atualizarPlacar } from './ui.js';
import { assuntosComCartoes } from './leitura.js';
import { abrirCaderno } from './caderno-erros.js';
import { marcarFeito } from './dia.js';
import { corrigirResposta, pedirExplicacaoIA } from './supabase.js';
import { baixarPacoteDoMenu, encerrarProva, foco, historico, mostrarEntradaVisitante, questoes, usuarioAtual } from './app.js';
import { entrarFoco } from './modo-foco.js';

// ==================== INÍCIO: 18. BARRA RECOLHÍVEL (computador) ====================
// Um clique recolhe a barra inteira (fica só a área das questões); o botão "F" traz de volta.
// O app lembra a escolha. No celular a barra já é uma gaveta (☰), então isto só vale no computador.
const CHAVE_BARRA_RECOLHIDA = "appEstudos_BarraRecolhida";
const btnRecolherBarra = document.getElementById("btn-recolher-barra");
const btnAbrirBarra = document.getElementById("btn-abrir-barra");

function aplicarBarraRecolhida(recolhida) {
    document.body.classList.toggle("barra-recolhida", recolhida);
    if (btnAbrirBarra) btnAbrirBarra.hidden = !recolhida;
    try { localStorage.setItem(CHAVE_BARRA_RECOLHIDA, recolhida ? "1" : "0"); } catch (e) { /* segue */ }
}
try { aplicarBarraRecolhida(localStorage.getItem(CHAVE_BARRA_RECOLHIDA) === "1"); } catch (e) { /* segue aberta */ }
if (btnRecolherBarra) btnRecolherBarra.addEventListener("click", () => aplicarBarraRecolhida(true));
if (btnAbrirBarra) btnAbrirBarra.addEventListener("click", () => aplicarBarraRecolhida(false));
// ==================== FIM: 18. BARRA RECOLHÍVEL ====================


// Tela Revisões (30/11/2026): questões para revisar, erros, certeza/dúvida, justificativa e exclusão do banco de revisão
async function abrirRevisoesApp() {
    { const t = document.getElementById("menu-toggle"); if (t) t.checked = false; }
    if (!usuarioAtual) { mostrarEntradaVisitante(); return; }
    if (!questoes.length) { showToast("As revisões abrem quando as questões carregarem. Isso precisa de internet ou do pacote offline.", "info", 5000); return; }
    usarUsuarioRetestes(usuarioAtual.id); // justificativas dos erros são guardadas por conta
    const { abrirRevisoes } = await import('./revisoes-tela.js');
    abrirRevisoes({
        questoes, historico, naFila,
        // v247: o Bloco do dia saiu das Revisões e foi para o Aprender (cartão "Continuar aprendendo")
        aoRefazer: (lista) => {
            encerrarProva();
            entrarFoco(lista, { silencioso: true, titulo: "Revisões" });
            const principal = document.querySelector(".main-content");
            if (principal) principal.scrollTo({ top: 0, behavior: "smooth" });
        },
        aoMudar: () => { salvarHistorico(historico); atualizarPlacar(historico, questoes); },
        // v287: limpar a revisão (só assuntos estudados)
        limpeza: {
            feita: varreduraFeita(),
            guardadas: Object.values(historico).filter(h => h && h.guardadaEstudo).length,
            aoLimpar: abrirLimparRevisaoApp
        }
    });
}

// v287: tela "Limpar a revisão". Ao salvar, reaplica a regra (o evento focopro:estudado faz isso) e volta às Revisões.
export async function abrirLimparRevisaoApp() {
    if (!usuarioAtual || !questoes.length) return;
    const { abrirLimparRevisao } = await import('./limpar-revisao.js');
    abrirLimparRevisao({
        questoes, historico,
        aoSalvar: (r) => {
            aplicarExclusoes(historico);
            salvarHistorico(historico);
            atualizarPlacar(historico, questoes);
            showToast(r.assuntos ? `Limpeza salva: ${r.guardar} ${r.guardar === 1 ? 'questão saiu' : 'questões saíram'} da revisão. Voltam quando você estudar o assunto.` : 'Limpeza salva: nada saiu da revisão.', 'sucesso', 5000);
            abrirRevisoesApp();
        }
    });
}

// Caderno de erros. soAssunto: { materia, assunto } do bloco do dia (abre só com os erros dele).
export async function abrirCadernoApp(soAssunto = null) {
    { const t = document.getElementById("menu-toggle"); if (t) t.checked = false; }
    if (!usuarioAtual) { mostrarEntradaVisitante(); return; }
    if (!questoes.length) { showToast("O caderno abre quando as questões carregarem. Isso precisa de internet.", "info", 5000); return; }
    usarUsuarioRetestes(usuarioAtual.id); // diagnósticos dos erros são guardados por conta
    let cartoesAssuntoCache = new Map();
    try { cartoesAssuntoCache = new Map((await assuntosComCartoes()).map(a => [`${a.materia}|${a.assunto}`, a.cartoes])); } catch (e) { /* sem cartões: fica sem a linha de conceito */ }
    abrirCaderno({
        questoes, historico, naFila, soAssunto,
        aoProximaEtapa: () => { const b = lerBloco(); marcarFeito(b ? 'erros-bloco' : 'caderno'); document.getElementById('btn-bloco-dia')?.click(); },
        cartoesDoAssunto: (mat, ass) => cartoesAssuntoCache.get(`${mat}|${ass}`) || [],
        pedirIA: pedirExplicacaoIA,
        // Ver a resposta certa e o comentário antes de refazer; funciona sem internet se o pacote offline estiver baixado
        pedirGabarito: async (q, letra) => {
            try {
                const r = await corrigirResposta(q, letra || 'A'); // só para ler o gabarito: não grava nada
                return { ok: true, gabarito: r.gabarito };
            } catch (e) {
                return { ok: false, message: e && e.semGabarito ? 'Esta questão está sem gabarito cadastrado.' : 'Não consegui buscar a resposta agora. Ela precisa de internet ou do pacote offline baixado.' };
            }
        },
        aoRefazer: (qOuLista) => {
            const lista = Array.isArray(qOuLista) ? qOuLista : [qOuLista];
            encerrarProva();
            // Refazer abre sempre no Modo Foco: uma questão por vez, só as da lista
            entrarFoco(lista, { silencioso: true, titulo: "Caderno de erros" });
            const principal = document.querySelector(".main-content");
            if (principal) principal.scrollTo({ top: 0, behavior: "smooth" });
        }
    });
}

// ==================== INÍCIO: 19. MENU LATERAL ====================
// Cada item aciona o botão que já existe (Meu dia, Simulado, Aprender, Foco, Revisar). Assim a lógica
// continua num lugar só. "Questões" volta para a lista; "Desempenho" abre a gaveta de números.
(function iniciarMenuLateral() {
    const menu = document.getElementById("menu-lateral");
    if (!menu) return;
    const fecharGaveta = () => { const t = document.getElementById("menu-toggle"); if (t) t.checked = false; };

    menu.addEventListener("click", async (e) => {
        const item = e.target.closest(".menu-item");
        if (!item) return;
        const alvo = item.dataset.alvo ? document.getElementById(item.dataset.alvo) : null;
        if (alvo) {
            alvo.click();
            fecharGaveta();
            return;
        }
        if (item.dataset.acao === "pacote-offline") {
            baixarPacoteDoMenu(item);
            return;
        }
        if (item.dataset.acao === "anotacoes") {
            import('./anotacoes.js').then(m => m.abrirAnotacoes()).catch(() => showToast("Não deu para abrir as Anotações. Atualize o app e tente de novo."));
            { const mt = document.getElementById('menu-toggle'); if (mt) mt.checked = false; }
            return;
        }
        if (item.dataset.acao === "relatorios") {
            import('./relatorios-tela.js').then(m => m.abrirRelatorios()).catch(() => showToast("Não deu para abrir os Relatórios. Atualize o app e tente de novo."));
            { const mt = document.getElementById('menu-toggle'); if (mt) mt.checked = false; }
            return;
        }
        if (item.dataset.acao === "bolso") {
            import('./lab/bolso.js').then(m => m.abrirBolso()).catch(() => showToast("Não deu para abrir as Missões de bolso. Atualize o app e tente de novo."));
            { const mt = document.getElementById('menu-toggle'); if (mt) mt.checked = false; }
            return;
        }
        if (item.dataset.acao === "laboratorio") {
            import('./lab/bancada.js').then(m => m.abrirBancada()).catch(() => showToast("Não deu para abrir o Laboratório. Confira a conexão e tente de novo."));
            return;
        }
        if (item.dataset.acao === "caderno") {
            abrirCadernoApp();
            return;
        }
        if (item.dataset.acao === "revisoes") {
            abrirRevisoesApp();
            return;
        }
        if (item.dataset.acao === "questoes") {
            // Sai do Foco, se estiver nele, e volta ao topo da lista
            const foco = document.getElementById("btn-modo-foco");
            if (foco && foco.getAttribute("aria-pressed") === "true") foco.click();
            const principal = document.querySelector(".main-content");
            if (principal) principal.scrollTo({ top: 0, behavior: "smooth" });
            fecharGaveta();
        }
    });

    // Item ativo: Foco enquanto o modo estiver ligado; senão, Questões
    const botaoFoco = document.getElementById("btn-modo-foco");
    const marcar = () => {
        const emFoco = botaoFoco && botaoFoco.getAttribute("aria-pressed") === "true";
        menu.querySelectorAll(".menu-item").forEach(i => i.classList.remove("ativo"));
        const ativo = menu.querySelector(emFoco ? "#menu-foco" : "[data-acao=questoes]");
        if (ativo) ativo.classList.add("ativo");
    };
    if (botaoFoco) new MutationObserver(marcar).observe(botaoFoco, { attributes: true, attributeFilter: ["aria-pressed"] });
})();
// ==================== FIM: 19. MENU LATERAL ====================


// ---------- 20. LOGO = recarregar (como F5) ----------
(function ligarLogoRecarregar() {
    const marca = document.querySelector(".marca");
    const marcaMobile = document.querySelector(".top-bar-brand");
    if (!marca) return;
    marca.setAttribute("role", "link");
    marca.setAttribute("tabindex", "0");
    marca.setAttribute("title", "Recarregar");
    const recarregar = () => window.location.reload();
    marca.addEventListener("click", recarregar);
    marca.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); recarregar(); } });
    if (marcaMobile) {
        marcaMobile.addEventListener("click", recarregar);
        marcaMobile.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); recarregar(); } });
    }
})();
