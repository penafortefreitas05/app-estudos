// ============================================================
// js/aprender-app.js - Aprender: tela de matérias e assuntos, modo leitura e o plano da semana
// ============================================================
// Saiu do app.js na refatoração parte 3 (12/2026), sem reescrever o código.
import { icone } from './icones.js';
import { esc, obterOpcoes, renderizarQuestoes, revelar, textoGabaritoDe } from './ui.js';
import { corrigirResposta } from './supabase.js';
import { situacaoDaSubida } from './nivel-praticar.js';
import { showToast } from './notifications.js';
import { diaLocal } from './storage.js';
import { descansa, venceHoje } from './revisao.js';
import { abrirAprender } from './aprender-tela.js';
import { TIPOS } from './dia.js';
import { ORDEM_MACROS } from './api.js';
import { obterPerfilAtivo } from './primeiros-passos.js';
import { lerRetestesLocal, totalRetestesVencidos } from './bloco.js';
import { prioridadesDeRecuperacao } from './prioridade.js';
import { MATERIAS_PARA_COMECAR, assuntoDoConcurso, atualizarSelectAssunto, checkFavoritas, configurarPerfil, definirRetestes, definirTag, definirTagSelecionada, encerrarProva, foco, historico, inputBusca, questoes, retestes, selectAno, selectBanca, selectMateria, selectNivel, selectStatus, tipoHoje } from './app.js';
import { entrarFoco, sairFoco } from './modo-foco.js';

// ==================== INÍCIO: 17. APRENDER (tela de matérias e assuntos + modo leitura) ====================
// A trilha antiga (exemplo resolvido + prova) foi removida em 05/11/2026. A tela fica em js/aprender-tela.js
// e a leitura dos cartões em js/leitura.js.

// Molde v2 (aprovado em 28/10): resumo + nao_confundir + palavras_chave + pegadinha.
// O campo "modelo" troca só os rótulos: "conceito" (matérias de TI) ou "regra" (Português, RLM).
// Textos no formato antigo (ideia_central/exemplo) continuam funcionando.
const ROTULOS_RESUMO = {
    conceito: { comparar: `${icone("ciclo")}Não confundir`, chave: `${icone("busca")}Palavras-chave`, pegadinha: `${icone("alerta")}Pegadinha` },
    regra: { comparar: `${icone("feito")}Certo × errado`, chave: `${icone("lampada")}Teste rápido`, pegadinha: `${icone("alerta")}Erro mais comum` }
};

export function cardResumo(r) {
    const card = document.createElement("article");
    card.className = "card-questao card-foco card-exemplo card-resumo";
    card.dataset.exemplo = "1";
    card.dataset.respondida = "1";
    const bloco = (rotulo, texto) => texto && String(texto).trim()
        ? `<div class="resumo-bloco"><p class="resumo-rotulo">${rotulo}</p><p>${esc(texto)}</p></div>` : "";
    const faixa = `<p class="exemplo-faixa">${icone("lampada")}Entenda em 1 minuto · leia e siga para o exemplo.</p>`;

    if (typeof r.resumo !== "string") {
        card.innerHTML = `${faixa}
            <p class="resumo-central">${esc(r.ideia_central)}</p>
            ${bloco("Exemplo", r.exemplo)}
            ${bloco(`${icone("alerta")}Pegadinha`, r.pegadinha)}`;
        return card;
    }

    const rotulos = ROTULOS_RESUMO[r.modelo] || ROTULOS_RESUMO.conceito;
    // A frase central vem em destaque; o "Ex.:" do resumo fica logo abaixo, em texto normal
    const corte = r.resumo.indexOf(" Ex.:");
    const central = corte > 0 ? r.resumo.slice(0, corte) : r.resumo;
    const exemplo = corte > 0 ? r.resumo.slice(corte + 1) : "";
    const pares = Array.isArray(r.nao_confundir) ? r.nao_confundir.filter(p => p && p.conceito) : [];
    const comparar = pares.length
        ? `<div class="resumo-bloco"><p class="resumo-rotulo">${rotulos.comparar}</p>
            <ul class="resumo-pares">${pares.map(p =>
                `<li><strong>${esc(p.conceito)}</strong> → ${esc(p.faz)}</li>`).join("")}</ul></div>`
        : "";
    card.innerHTML = `${faixa}
        <p class="resumo-central">${esc(central)}</p>
        ${exemplo ? `<p class="resumo-exemplo">${esc(exemplo)}</p>` : ""}
        ${comparar}
        ${bloco(rotulos.chave, r.palavras_chave)}
        ${bloco(rotulos.pegadinha, r.pegadinha)}`;
    return card;
}

// Exemplo resolvido: a questão com a resposta certa marcada e o comentário, sem botões de resposta.
// O gabarito vem do servidor só desta questão (U9: o app não recebe o banco com gabaritos).
export function cardExemplo(q) {
    const temp = document.createElement("div");
    renderizarQuestoes(temp, [q], historico, "", { restaurarRespostas: false });
    const card = temp.firstElementChild;
    if (!card) return card;
    card.classList.add("card-foco", "card-exemplo");
    card.dataset.exemplo = "1";
    card.dataset.respondida = "1";
    card.querySelectorAll(".radio-opcao").forEach(r => { r.disabled = true; });
    const botoes = card.querySelector(".botoes-resposta");
    if (botoes) botoes.hidden = true;
    const tentativas = card.querySelector(".tentativas");
    if (tentativas) tentativas.hidden = true;
    card.insertAdjacentHTML("afterbegin",
        `<p class="exemplo-faixa">${icone("livro")}Exemplo resolvido · leia com calma. Depois é a sua vez.</p>`);

    const fb = card.querySelector(".feedback-container");
    const gabaritoDiv = fb && fb.querySelector(".gabarito-resposta");
    if (fb) {
        fb.classList.remove("oculta");
        fb.classList.add("neutro");
        fb.style.display = "block";
    }
    if (gabaritoDiv) gabaritoDiv.textContent = "Carregando a resolução...";

    const letraQualquer = (obterOpcoes(q)[0] || {}).letra || "A";
    corrigirResposta(q, letraQualquer).then(({ gabarito }) => {
        q.gabarito = gabarito;
        revelar(card, q, gabarito);
        const div = card.querySelector(".gabarito-resposta");
        if (div) div.innerHTML = `<p class="cq-res-titulo">${icone("livro")}Resposta certa</p><p class="cq-res-gab"><strong>${esc(textoGabaritoDe(q))}</strong></p>`;
        card.classList.remove("resp-certa", "resp-errada");
        card.querySelectorAll(".opcao-marca").forEach(m => { m.textContent = m.closest(".correta") ? "Certa" : ""; });
        const refazer = card.querySelector(".btn-refazer");
        if (refazer) refazer.hidden = true;
    }).catch(() => {
        // Sem o gabarito, o comentário ainda ensina (ele explica cada alternativa)
        const div = card.querySelector(".gabarito-resposta");
        if (div) div.textContent = "Não foi possível carregar a resposta agora. Leia o comentário:";
        const explicacao = card.querySelector(".explicacao-texto");
        if (explicacao) explicacao.innerHTML = `<div class="cq-comentario"><strong>Comentário:</strong> ${esc(q.explicacao || "")}</div>`;
    });
    return card;
}

// Aprender 2.0: "Praticar" ao fim da leitura. Leva direto às questões do assunto no Modo Foco, com os
// outros filtros limpos para a lista não ficar vazia sem explicação.
// Praticar do Aprender: só o nível que o cartão ensinou. Começa no nível 1 (Iniciante); o nível 2
// entra pela regra de 13/11 (I1, v200, js/nivel-praticar.js): 85% de acerto com certeza, 6+ questões,
// 2 dias diferentes. Avançado e Especialista ficam de fora: cobram mais do que os cartões.
// No nível 2, as questões do nível 1 que você nunca respondeu vêm primeiro (não somem).
function nivelParaPraticar(doAssunto) {
    const n1 = doAssunto.filter(q => Number(q.nivel) === 1);
    const n2 = doAssunto.filter(q => Number(q.nivel) === 2);
    if (!n1.length) return n2.length ? 2 : null;
    return situacaoDaSubida(n1, historico).pronto && n2.length ? 2 : 1;
}

const NOMES_NIVEL_PRATICAR = { 1: "Iniciante", 2: "Intermediário" };
const nivelDoPraticar = (materia, assunto) => nivelParaPraticar(questoes.filter(q => q.materia === materia && q.assunto === assunto));

// Assunto sem questão para praticar: a tela final da leitura diz isso em vez de oferecer o botão.
// Sem questões carregadas (offline sem pacote) não dá para saber: não afirma nada.
function avisoSemQuestoes(materia, assunto) {
    if (!questoes.length || nivelDoPraticar(materia, assunto) !== null) return "";
    return questoes.some(q => q.materia === materia && q.assunto === assunto)
        ? "Este assunto ainda não tem questões de nível Iniciante ou Intermediário para praticar."
        : "Ainda não há questões deste assunto para praticar.";
}

export function praticarAssunto(materia, assunto) {
    const doAssunto = questoes.filter(q => q.materia === materia && q.assunto === assunto);
    if (!doAssunto.length) { showToast("Ainda não há questões deste assunto.", "info"); return; }
    const nivel = nivelParaPraticar(doAssunto);
    if (nivel === null) { showToast("Este assunto ainda não tem questões de nível Iniciante ou Intermediário.", "info", 4000); return; }
    encerrarProva();
    if (foco) sairFoco({ silencioso: true });
    if (selectBanca) selectBanca.value = "";
    if (selectAno) selectAno.value = "";
    if (selectNivel) selectNivel.value = "";
    if (selectStatus) selectStatus.value = "";
    if (checkFavoritas) checkFavoritas.checked = false;
    if (inputBusca) inputBusca.value = "";
    if (selectMateria) selectMateria.value = materia;
    definirTagSelecionada("");
    atualizarSelectAssunto();
    definirTag(assunto); // também chama aplicarFiltros (a lista fica pronta para quando sair do Foco)
    // Regra da fila (13/11): novas → vencidas hoje → erradas e dúvidas; Dominadas e acertos com
    // certeza dos últimos 7 dias ficam de fora (voltam pela checagem ou pelo filtro Situação).
    const hoje = diaLocal();
    const naoFeita = q => { const h = historico[String(q.id)]; return !h || !h.tentativas; };
    const lista = doAssunto.filter(q => Number(q.nivel) === nivel);
    // I1: no nível 2, as N1 nunca respondidas entram antes (eram escondidas quando o Praticar subia)
    const n1Novas = nivel === 2 ? doAssunto.filter(q => Number(q.nivel) === 1 && naoFeita(q)) : [];
    const vence = q => venceHoje(historico[String(q.id)], hoje);
    const ordenada = [
        ...n1Novas,
        ...lista.filter(naoFeita),
        ...lista.filter(q => !naoFeita(q) && vence(q)),
        ...lista.filter(q => !naoFeita(q) && !vence(q) && !descansa(historico[String(q.id)], hoje))
    ];
    if (!ordenada.length) {
        showToast(`Você já domina ou acertou há pouco todas as questões deste nível em ${assunto}. Elas voltam na checagem; siga para o próximo assunto.`, "info", 5000);
        return;
    }
    const nome = NOMES_NIVEL_PRATICAR[nivel];
    entrarFoco(ordenada, { silencioso: true, titulo: `Praticando: ${assunto} (${nome})`, praticar: { materia, assunto, nivel } });
    const extra = n1Novas.length ? ` (primeiro ${n1Novas.length} do Iniciante que você ainda não viu)` : "";
    showToast(`Praticando ${assunto}, nível ${nome}: ${ordenada.length} ${ordenada.length === 1 ? "questão" : "questões"}${extra}. Esc para sair.`, "info", 4000);
}

// "📖 Aprender": abre a tela nova (matérias → assuntos), em js/aprender-tela.js.
// Sem os cartões (primeira vez sem internet), avisa em vez de abrir vazio.
export async function abrirEscolhaAprender(opcoes = {}) {
    const abriu = await abrirAprender({
        tipoDoDiaHoje: () => { const t = tipoHoje(); return { ...t, info: TIPOS[t.tipo] }; },
        ordemMaterias: [...new Set([...MATERIAS_PARA_COMECAR, ...ORDEM_MACROS])],
        assuntoVisivel: assuntoDoConcurso(),
        perfil: obterPerfilAtivo(),
        aoConfigurarPlano: configurarPerfil,
        aoAbrirRevisao: () => { const b = document.getElementById("btn-modo-revisao"); if (b) b.click(); },
        aoAbrirCaderno: () => { const i = document.querySelector('.menu-item[data-acao="caderno"]'); if (i) i.click(); },
        aoAbrirSimulado: () => { const b = document.getElementById("btn-painel-simulado"); if (b) b.click(); },
        // v247: o Bloco do dia mora no cartão "Continuar aprendendo" (saiu das Revisões)
        aoBloco: () => document.getElementById('btn-bloco-dia')?.click(),
        retestesVencidos: () => { if (!retestes.length) definirRetestes(lerRetestesLocal()); return totalRetestesVencidos(retestes); },
        prioridades: () => prioridadesDeRecuperacao(questoes, historico),
        // Só há "Praticar" quando o assunto tem questão de nível Iniciante ou Intermediário
        temQuestoes: (materia, assunto) => nivelDoPraticar(materia, assunto) !== null,
        nivelPraticar: (materia, assunto) => NOMES_NIVEL_PRATICAR[nivelDoPraticar(materia, assunto)] || "",
        avisoSemQuestoes,
        aoPraticar: praticarAssunto,
        // v286: números do assunto na abertura (questões no banco, já feitas, respostas e acertos deste aparelho)
        numeros: (materia, assunto) => {
            const r = { total: 0, feitas: 0, respostas: 0, certas: 0 };
            questoes.forEach(q => {
                if (q.materia !== materia || q.assunto !== assunto) return;
                r.total++;
                const h = historico[String(q.id)];
                if (h && h.tentativas) { r.feitas++; r.respostas += Number(h.tentativas) || 0; r.certas += Number(h.acertos) || 0; }
            });
            return r;
        },
        materia: opcoes.materia,
        assunto: opcoes.assunto
    });
    if (!abriu) showToast("Os cartões do Aprender não carregaram. Abra o app com internet uma vez para baixá-los.", "info", 5000);
}
// ==================== FIM: 17. APRENDER ====================
