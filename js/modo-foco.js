// ============================================================
// js/modo-foco.js - Modo Foco (U1): uma questão por vez, também usado pelo Simulado, Revisões e Aprender
// ============================================================
// Saiu do app.js na refatoração parte 3 (12/2026), sem reescrever o código.
import { showConfirmModal, showToast } from './notifications.js';
import { esc, renderizarQuestoes } from './ui.js';
import { cardExemplo, cardResumo } from './aprender-app.js';
import { icone } from './icones.js';
import { mostrarDica } from './primeiros-passos.js';
import { somarDias } from './revisao.js';
import { diaLocal } from './storage.js';
import { finalizarSimulado, pararCronometro } from './simulado.js';
import { agendarRetrato, aplicarFiltros, container, definirFoco, displayCronometro, encerrarProva, fecharPaineis, filtrarQuestoes, foco, guardarProva, historico, ordenarParaEstudo, porId, questoes, responder, simulado } from './app.js';

// ==================== INÍCIO: 12. MODO FOCO (U1) ====================
// Uma questão por vez, sem a barra de filtros. Usa a mesma lista que estaria na tela
// (filtros + ordem de estudo) ou a revisão do dia. Teclado:
//   A–E (ou 1–5) escolhe · Enter = "Tenho certeza" · Shift+Enter = "Na dúvida"
//   Enter de novo (depois de responder) ou → = próxima · ← = anterior · Esc = sair
// Cada card desenhado fica guardado (foco.cards): voltar para uma questão já respondida
// mostra ela como ficou, sem responder de novo.
const btnModoFoco = document.getElementById("btn-modo-foco");

export function entrarFoco(lista, opcoes = {}) {
    if (!lista || lista.length === 0) {
        showToast("Nenhuma questão com esses filtros para o Modo Foco.", "alerta");
        return;
    }
    if (simulado && !opcoes.simulado) {
        if (!simulado.finalizado) showToast("Simulado encerrado sem correção.", "alerta");
        encerrarProva();
    }
    definirFoco({
        simulado: Boolean(opcoes.simulado),
        lista: [...lista], indice: 0, cards: new Map(),
        titulo: opcoes.titulo || "", guiada: Boolean(opcoes.guiada),
        exemplos: opcoes.exemplos || new Set(), // ids mostrados como exemplo resolvido (Aprender)
        aprender: opcoes.aprender || null,      // { materia, nome } do assunto em estudo
        praticar: opcoes.praticar || null       // { materia, assunto, nivel }: lista por nível do Praticar
    });
    document.body.classList.add("modo-foco");
    document.body.classList.toggle("foco-simulado", Boolean(opcoes.simulado));
    // Aprender é um ambiente à parte (fundo índigo); Foco comum segue o fundo de sempre
    document.body.classList.toggle("modo-aprender", Boolean(opcoes.aprender));
    if (btnModoFoco) btnModoFoco.setAttribute("aria-pressed", "true");
    fecharPaineis();
    desenharFoco();
    if (!opcoes.silencioso) showToast("Modo Foco: uma questão por vez. Esc para sair.", "info", 2200);
}

export function sairFoco(opcoes = {}) {
    if (!foco) return;
    const idAtual = foco.lista[foco.indice] ? String(foco.lista[foco.indice].id) : "";
    definirFoco(null);
    document.body.classList.remove("modo-foco", "modo-aprender", "foco-simulado", "prova-ativa");
    if (btnModoFoco) btnModoFoco.setAttribute("aria-pressed", "false");
    if (opcoes.silencioso) return; // quem chamou vai desenhar outra coisa no lugar
    aplicarFiltros();
    // Volta a lista no ponto onde o foco parou, se a questão estiver no primeiro lote
    const card = idAtual && container.querySelector(`.card-questao[data-id="${CSS.escape(idAtual)}"]`);
    if (card) card.scrollIntoView({ block: "start" });
}

// Filtro mudou com o foco aberto (ex.: tocar numa matéria do painel): troca a fila e
// continua na mesma questão se ela ainda estiver na lista nova.
export function atualizarListaFoco(lista) {
    if (foco && foco.simulado) return; // o simulado em andamento mantém as questões sorteadas
    // Praticar do Aprender: a lista é só do nível que o cartão ensinou. Um filtro mexido com o
    // Foco aberto (ex.: tocar numa matéria no menu) não troca essa lista; ele vale ao sair do Foco.
    if (foco && foco.praticar) return;
    if (!lista.length) {
        sairFoco({ silencioso: true });
        renderizarQuestoes(container, [], historico, undefined, { paginar: true });
        showToast("Nenhuma questão com esses filtros.", "alerta");
        return;
    }
    const idAtual = foco.lista[foco.indice] ? String(foco.lista[foco.indice].id) : "";
    foco.lista = [...lista];
    const pos = foco.lista.findIndex(q => String(q.id) === idAtual);
    foco.indice = pos >= 0 ? pos : 0;
    desenharFoco();
}

export function cardDoFoco(q) {
    const id = String(q.id);
    if (!foco.cards.has(id) && q.resumo) {
        foco.cards.set(id, cardResumo(q.resumo));
    }
    if (!foco.cards.has(id) && foco.exemplos.has(id)) {
        foco.cards.set(id, cardExemplo(q));
    }
    if (!foco.cards.has(id)) {
        const temp = document.createElement("div");
        // Em branco: no foco a questão é sempre para responder agora (como na revisão)
        renderizarQuestoes(temp, [q], historico, "", { restaurarRespostas: false });
        const card = temp.firstElementChild;
        if (card) card.classList.add("card-foco");
        foco.cards.set(id, card);
    }
    return foco.cards.get(id);
}

// "Questão 2 de 4": conta só as questões de verdade (o resumo e o exemplo resolvido não entram)
function rotuloPosicaoFoco() {
    const atual = foco.lista[foco.indice];
    if (atual && foco.exemplos.has(String(atual.id))) return atual.resumo ? "Entenda em 1 minuto" : "Exemplo resolvido";
    const reais = foco.lista.filter(q => !foco.exemplos.has(String(q.id)));
    const numero = reais.indexOf(atual) + 1;
    return `Questão ${numero} de ${reais.length}`;
}

function desenharFoco() {
    if (!foco) return;
    const total = foco.lista.length;
    const fim = foco.indice >= total;

    const barra = document.createElement("div");
    barra.className = "foco-barra";
    barra.innerHTML = `
        <button type="button" class="btn-painel foco-anterior" ${foco.indice === 0 ? "disabled" : ""} aria-label="Questão anterior">←</button>
        <span class="foco-posicao" aria-live="polite">${foco.titulo ? `<span class="foco-titulo">${esc(foco.titulo)}</span>` : ""}${fim ? "Fim da lista" : rotuloPosicaoFoco()}${foco.simulado ? ` <span class="foco-marcadas">· ${marcadasNoSimulado()} respondidas</span>` : ""}</span>
        <button type="button" class="btn-painel foco-proxima" ${fim ? "disabled" : ""} aria-label="Próxima questão">→</button>
        <button type="button" class="btn-painel foco-sair">${icone("fechar")}${foco.simulado ? "Sair" : "Sair do foco"}</button>`;

    // Barrinha de avanço da lista: enche a cada questão e dá a vontade de chegar ao fim
    const avanco = document.createElement("div");
    avanco.className = "foco-avanco";
    avanco.setAttribute("aria-hidden", "true");
    avanco.innerHTML = `<span style="width:${total ? Math.round((fim ? total : foco.indice) * 100 / total) : 0}%"></span>`;

    const partes = [barra, avanco];
    // Modo Prova (v171): durante o simulado só a questão; faixa de números para pular entre elas
    document.body.classList.toggle("prova-ativa", Boolean(foco.simulado && simulado && !simulado.finalizado));
    if (foco.simulado && simulado) partes.splice(1, 1, faixaDaProva());
    if (fim) {
        partes.push(foco.simulado ? resumoSimulado() : resumoFoco());
    } else if (foco.simulado) {
        partes.push(cardDoFoco(foco.lista[foco.indice]));
        const rodape = document.createElement("div");
        rodape.className = "foco-rodape";
        rodape.innerHTML = simulado && simulado.finalizado
            ? `<button type="button" class="btn-primary btn-largo foco-proxima">Próxima questão →</button>`
            : `<button type="button" class="btn-primary btn-largo foco-proxima">Próxima questão →</button>
               <button type="button" class="btn-painel prova-revisar${paraRevisar(foco.lista[foco.indice]) ? " ativo" : ""}" aria-pressed="${paraRevisar(foco.lista[foco.indice])}">${icone("alerta")}${paraRevisar(foco.lista[foco.indice]) ? "Vou revisar depois ✓" : "Revisar depois"}</button>
               <button type="button" class="btn-link foco-finalizar">${icone("feito")}Finalizar simulado</button>
               <p class="foco-atalhos">Marque a alternativa e avance. A correção vem só no fim. Teclado: <kbd>A</kbd>–<kbd>E</kbd> escolhe · <kbd>Enter</kbd> registra sem marcação e avança · <kbd>Shift</kbd>+<kbd>Enter</kbd> na dúvida · <kbd>←</kbd> <kbd>→</kbd> navegam</p>`;
        partes.push(rodape);
    } else {
        partes.push(cardDoFoco(foco.lista[foco.indice]));
        const rodape = document.createElement("div");
        rodape.className = "foco-rodape";
        rodape.innerHTML = `
            <button type="button" class="btn-primary btn-largo foco-proxima">Próxima questão →</button>
            <p class="foco-atalhos">Teclado: <kbd>A</kbd>–<kbd>E</kbd> escolhe · <kbd>Enter</kbd> tenho certeza · <kbd>Shift</kbd>+<kbd>Enter</kbd> na dúvida · <kbd>→</kbd> próxima · <kbd>Esc</kbd> sai</p>`;
        partes.push(rodape);
    }
    container.classList.remove("home-piloto"); // v196: a Home nova só vale na lista; o Foco/simulado desenha aqui dentro
    container.replaceChildren(...partes);
    if (foco.aprender && !fim && !foco.exemplos.has(String(foco.lista[foco.indice].id))) mostrarDica("antes-de-responder");
    // Rola para o topo nos dois casos: no computador quem rola é a lista; no celular, a página
    container.scrollTop = 0;
    const mainContent = document.querySelector(".main-content");
    if (mainContent) mainContent.scrollTop = 0;
}

// Tela final: quantas desta sessão de foco foram respondidas e quantas certas
function resumoFoco() {
    let respondidas = 0, acertos = 0, voltamAmanha = 0;
    const amanha = somarDias(diaLocal(), 1);
    foco.cards.forEach((card, id) => {
        if (!card || card.dataset.respondida !== "1" || card.dataset.exemplo === "1") return;
        respondidas++;
        if (!card.querySelector(".opcao-item.incorreta")) acertos++;
        const h = historico[id];
        if (h && h.revisaoEm === amanha) voltamAmanha++;
    });
    // Diz o que acontece amanhã: era o elo que faltava entre a 1ª sessão e a revisão
    const textoAmanha = voltamAmanha
        ? `<p>${voltamAmanha === 1 ? "<strong>1 questão volta</strong>" : `<strong>${voltamAmanha} questões voltam</strong>`} amanhã em <strong>Revisar hoje</strong>: as que você errou ou acertou na dúvida.</p>`
        : (respondidas ? "<p>Nenhuma volta amanhã: você acertou todas com certeza.</p>" : "");
    const textoGuiada = foco.guiada && respondidas
        ? "<p>Amanhã é só abrir o app: primeiro a revisão, depois as questões novas, até bater a meta do dia.</p>"
        : "";
    if (foco.guiada && respondidas) setTimeout(() => mostrarDica("tres-numeros"), 400);
    const caixa = document.createElement("div");
    caixa.className = "foco-resumo";
    caixa.innerHTML = `
        <p class="foco-resumo-titulo">${foco.aprender ? `${icone("livro")}Fim do assunto` : `${icone("alvo")}Fim da lista`}</p>
        <p>${respondidas
            ? `Você respondeu <strong>${respondidas}</strong> nesta sessão e acertou <strong>${acertos}</strong> (${Math.round(acertos * 100 / respondidas)}%).`
            : "Nenhuma questão respondida nesta sessão."}</p>
        ${textoAmanha}${textoGuiada}
        <div class="foco-resumo-acoes">
            <button type="button" class="btn-painel foco-anterior">← Voltar para a última</button>
            <button type="button" class="btn-primary foco-sair">Sair do foco</button>
        </div>`;
    return caixa;
}

function paraRevisar(q) {
    return Boolean(q && simulado && simulado.revisar && simulado.revisar.has(String(q.id)));
}

// Faixa com o número de cada questão. Durante a prova: atual, respondida, em branco e "revisar".
// Depois de finalizar: certa, errada e em branco, para rever a correção pulando direto.
function faixaDaProva() {
    const faixa = document.createElement("nav");
    faixa.className = "prova-faixa";
    faixa.setAttribute("aria-label", "Questões do simulado");
    const corrigido = simulado && simulado.finalizado;
    faixa.innerHTML = foco.lista.map((q, i) => {
        const id = String(q.id);
        const respondida = Boolean(simulado.respostas[id]);
        let estado = respondida ? "respondida" : "branco";
        if (corrigido) {
            const card = foco.cards.get(id);
            estado = !respondida ? "branco" : (card && card.classList.contains("resp-certa") ? "certa" : "errada");
        }
        const revisar = !corrigido && paraRevisar(q);
        const nomeEstado = { respondida: "respondida", branco: "em branco", certa: "certa", errada: "errada" }[estado];
        return `<button type="button" class="prova-num ${estado}${revisar ? " revisar" : ""}${i === foco.indice ? " atual" : ""}" data-i="${i}" aria-label="Questão ${i + 1}, ${nomeEstado}${revisar ? ", para revisar depois" : ""}"${i === foco.indice ? ' aria-current="true"' : ""}>${i + 1}</button>`;
    }).join("");
    requestAnimationFrame(() => {
        const atual = faixa.querySelector(".prova-num.atual");
        if (atual && faixa.scrollTo) faixa.scrollTo({ left: atual.offsetLeft - faixa.clientWidth / 2 + atual.offsetWidth / 2 });
    });
    return faixa;
}

function marcadasNoSimulado() {
    if (!foco || !simulado) return 0;
    return foco.lista.filter(q => simulado.respostas[String(q.id)]).length;
}

// Tela final do simulado no Foco: antes de finalizar, quantas marcou; depois, como rever a correção
function resumoSimulado() {
    const total = foco.lista.length;
    const marcadas = marcadasNoSimulado();
    const caixa = document.createElement("div");
    caixa.className = "foco-resumo";
    caixa.innerHTML = simulado && simulado.finalizado
        ? `<p class="foco-resumo-titulo">${icone("feito")}Simulado finalizado</p>
           <p>Use <strong>←</strong> para rever a correção, questão a questão.</p>
           <div class="foco-resumo-acoes">
               <button type="button" class="btn-painel foco-anterior">← Voltar para a última</button>
               <button type="button" class="btn-primary foco-sair">Sair do simulado</button>
           </div>`
        : `<p class="foco-resumo-titulo">${icone("feito")}Fim do simulado</p>
           <p>Você respondeu <strong>${marcadas}</strong> de <strong>${total}</strong>${total - marcadas ? `; <strong>${total - marcadas}</strong> ficam em branco` : ""}.</p>
           ${simulado && simulado.revisar && simulado.revisar.size ? `<p><strong>${simulado.revisar.size}</strong> ${simulado.revisar.size === 1 ? "ficou" : "ficaram"} para revisar depois (bolinha amarela na faixa). Toque no número para ir até ela.</p>` : ""}
           <div class="foco-resumo-acoes">
               <button type="button" class="btn-painel foco-anterior">← Revisar respostas</button>
               <button type="button" class="btn-primary foco-finalizar">${icone("feito")}Finalizar simulado</button>
           </div>`;
    return caixa;
}

// Corrige o simulado do Foco: garante os cards de todas as questões (as não visitadas ficam em branco)
export async function finalizarSimuladoAtual(porTempo = false) {
    if (!simulado || simulado.finalizado) return;
    let buscarCard = null;
    if (foco && foco.simulado) {
        foco.lista.forEach(q => cardDoFoco(q));
        buscarCard = (id) => foco.cards.get(String(id)) || null;
    }
    await finalizarSimulado(simulado, container, porId, historico, questoes, porTempo, buscarCard);
    agendarRetrato(1000); // retrato diário: atributos depois do simulado
    if (simulado && simulado.finalizado) {
        pararCronometro(displayCronometro);
        if (foco && foco.simulado) irPara(foco.lista.length);
    }
}

export async function pedirFinalizarSimulado() {
    if (!simulado || simulado.finalizado) return;
    const total = simulado.ids.length;
    const brancas = foco && foco.simulado ? total - marcadasNoSimulado() : 0;
    if (brancas > 0) {
        const ok = await showConfirmModal({
            titulo: "Finalizar o simulado?",
            mensagem: `${brancas === 1 ? "Falta 1 questão" : `Faltam ${brancas} questões`} sem resposta. Elas contam como erro.`,
            textoConfirmar: "Finalizar", textoCancelar: "Voltar"
        });
        if (!ok) return;
    }
    finalizarSimuladoAtual(false);
}

// Sair do Foco; no simulado ainda não corrigido, confirma antes (as respostas se perdem)
async function pedirSaidaFoco() {
    if (!foco) return;
    if (foco.simulado && simulado && !simulado.finalizado) {
        const ok = await showConfirmModal({
            titulo: "Sair do simulado?",
            mensagem: "Suas respostas não serão corrigidas nem contadas.",
            textoConfirmar: "Sair", textoCancelar: "Continuar", corPerigo: true
        });
        if (!ok) return;
    }
    if (foco.simulado) encerrarProva();
    sairFoco();
}

export function irPara(indice) {
    if (!foco) return;
    // Simulado: a alternativa marcada na questão que está saindo fica registrada
    if (foco.simulado && simulado && !simulado.finalizado) {
        const atual = foco.lista[foco.indice];
        const cardAtual = atual && foco.cards.get(String(atual.id));
        const marcada = cardAtual && cardAtual.querySelector(".radio-opcao:checked");
        if (marcada && simulado.respostas[String(atual.id)] !== marcada.value) responder(cardAtual, null);
    }
    foco.indice = Math.max(0, Math.min(indice, foco.lista.length)); // == length é a tela final
    desenharFoco();
    guardarProva();
}

// Questão-irmã no foco: entra logo depois da atual (sai de onde estava, se já estava na fila)
export function colocarIrmaNoFoco(irma) {
    const id = String(irma.id);
    const atual = foco.lista[foco.indice];
    foco.lista = foco.lista.filter(q => String(q.id) !== id);
    const posAtual = foco.lista.indexOf(atual);
    foco.lista.splice(posAtual + 1, 0, irma);
    foco.indice = posAtual;
    foco.cards.delete(id); // sempre em branco, mesmo que já tenha aparecido antes
    showToast("A questão do mesmo assunto é a próxima (→).", "info", 1800);
    // Atualiza só a barra (contador), sem perder o feedback da questão atual
    const posicao = container.querySelector(".foco-posicao");
    if (posicao) posicao.textContent = rotuloPosicaoFoco();
}

// Ligado pelo app.js no mesmo ponto de antes (a ordem dos escutadores do container não muda)
export function ligarEventosFoco() {
if (btnModoFoco) {
    btnModoFoco.addEventListener("click", () => {
        if (foco) pedirSaidaFoco();
        else entrarFoco(ordenarParaEstudo(filtrarQuestoes()));
    });
}

if (container) {
    container.addEventListener("click", (e) => {
        if (!foco) return;
        if (e.target.closest(".foco-proxima")) irPara(foco.indice + 1);
        else if (e.target.closest(".foco-anterior")) irPara(foco.indice - 1);
        else if (e.target.closest(".foco-finalizar")) pedirFinalizarSimulado();
        else if (e.target.closest(".prova-num")) irPara(Number(e.target.closest(".prova-num").dataset.i));
        else if (e.target.closest(".prova-revisar")) {
            const q = foco.lista[foco.indice];
            if (!q || !simulado || simulado.finalizado) return;
            const id = String(q.id);
            if (simulado.revisar.has(id)) simulado.revisar.delete(id); else simulado.revisar.add(id);
            irPara(foco.indice); // redesenha a faixa e o botão, guardando a alternativa marcada
        }
        else if (e.target.closest(".foco-sair")) pedirSaidaFoco();
    });
}

// Modo Prova: fechar a aba ou recarregar no meio do simulado pede confirmação ao navegador
window.addEventListener("beforeunload", (e) => {
    if (simulado && !simulado.finalizado && foco && foco.simulado) { e.preventDefault(); e.returnValue = ""; }
});
}

function cardAtualDoFoco() {
    return foco ? container.querySelector(".card-questao.card-foco") : null;
}

// Marca a alternativa pela letra (A–E, ou C/E nas de Certo/Errado) ou pela posição (1–5)
function escolherAlternativa(card, tecla) {
    if (!card || card.dataset.respondida === "1") return false;
    const radios = [...card.querySelectorAll(".radio-opcao:not(:disabled)")];
    let alvo = radios.find(r => r.value === tecla.toUpperCase());
    if (!alvo && /^[1-9]$/.test(tecla)) alvo = radios[Number(tecla) - 1];
    if (!alvo) return false;
    alvo.checked = true;
    alvo.focus({ preventScroll: true });
    return true;
}

function responderPeloTeclado(card, naDuvida) {
    const botao = card.querySelector(`.btn-responder[data-confianca="${naDuvida ? "duvida" : "certeza"}"]`);
    if (botao && !botao.disabled) responder(card, botao);
}

// Ligado pelo app.js no mesmo ponto de antes (a ordem dos escutadores de teclado não muda)
export function ligarTecladoFoco() {
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const alvo = e.target;
    // Digitando (anotação, busca, login...) ou com um aviso aberto: o teclado é do campo
    if (alvo.closest && alvo.closest("textarea, select, [contenteditable='true'], input:not(.radio-opcao)")) return;
    if (document.querySelector(".modal-overlay.visible, .modal.visible, #modalImportar[style*='flex']")) return;

    // Item 23 (fora do foco): Enter numa alternativa focada responde aquela questão
    if (!foco) {
        if (e.key === "Enter" && alvo.classList && alvo.classList.contains("radio-opcao")) {
            const card = alvo.closest(".card-questao");
            if (card && !simulado) {
                e.preventDefault();
                responderPeloTeclado(card, e.shiftKey);
            }
        }
        return;
    }

    // Enter/Espaço num botão focado (ex.: "Entender meu erro com IA") fica com o botão.
    // Só se o botão estiver ativo: depois de um clique em "Tenho certeza" ou em "Outra do mesmo
    // assunto", o botão fica desativado e o navegador às vezes deixa o foco nele — antes, isso
    // engolia o Enter e o Foco não avançava.
    if (alvo.closest && alvo.closest("button:not(:disabled), a, summary") && (e.key === "Enter" || e.key === " ")) return;

    const card = cardAtualDoFoco();
    if (e.key === "Escape") {
        e.preventDefault();
        pedirSaidaFoco();
    } else if (e.key === "ArrowRight") {
        e.preventDefault();
        irPara(foco.indice + 1);
    } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        irPara(foco.indice - 1);
    } else if (e.key === "Enter" && foco.simulado) {
        e.preventDefault();
        if (!simulado || simulado.finalizado || !card) irPara(foco.indice + 1);
        else if (!card.querySelector(".radio-opcao:checked")) showToast("Escolha uma alternativa (A–E) antes de avançar.", "alerta", 1800);
        else { if (e.shiftKey) responderPeloTeclado(card, true); else responder(card, null); irPara(foco.indice + 1); }
    } else if (e.key === "Enter") {
        e.preventDefault();
        const corrigida = card && (card.dataset.exemplo === "1" || card.querySelector(".btn-refazer:not([hidden])"));
        if (card && card.dataset.respondida === "1" && !corrigida) return; // ainda corrigindo no servidor
        if (!card || corrigida) irPara(foco.indice + 1);
        else if (!card.querySelector(".radio-opcao:checked")) showToast("Escolha uma alternativa (A–E) antes de responder.", "alerta", 1800);
        else responderPeloTeclado(card, e.shiftKey);
    } else if (e.key.length === 1 && escolherAlternativa(card, e.key)) {
        e.preventDefault();
    }
});
}
// ==================== FIM: 12. MODO FOCO (U1) ====================
