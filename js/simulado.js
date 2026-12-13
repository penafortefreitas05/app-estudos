// ============================================================
// js/simulado.js - Processamento de Simulados Blindado (FocoPro)
// ============================================================

import { formatarTempo, classificarStatus, atualizarPlacar, revelar } from './ui.js';
import { salvarHistorico, registrarDiaDeEstudo } from './storage.js';
import { salvarRespostasEmLote, corrigirResposta } from './supabase.js';
import { aplicarResposta, novoRegistro } from './revisao.js';
import { showToast } from './notifications.js';
import { icone } from './icones.js';
import { registrarMarca } from './simulado-tela.js';
import { registrarRespostaNoRetrato } from './retrato.js';
import { tipoPeloHistorico } from './medidas.js';
import { mostrarChamado } from './chamado-erro.js';
import { aplicarCausas } from './causas-erro.js';

// ---------- 1. CONTROLE DO TEMPO E CRONÔMETRO ----------
let timerInterval = null;

// v177: o tempo vem do relógio (hora de término), não de tiques. Com a tela bloqueada ou o app em
// segundo plano os tiques param, mas a hora de término não. `fimEm` (ms) permite retomar a prova
// guardada com o mesmo horário final.
let aoVoltarVisivel = null;
export function iniciarCronometro(minutos, displayElement, onFinishCallback, fimEm = null) {
    pararCronometro(displayElement);
    if (!displayElement) return;

    const fim = fimEm || (Date.now() + minutos * 60000);
    const restante = () => Math.max(0, Math.ceil((fim - Date.now()) / 1000));
    let acabou = false;
    const atualizar = () => {
        if (acabou) return;
        const t = restante();
        displayElement.textContent = `Tempo restante: ${formatarTempo(t)}`;
        if (t <= 0) {
            acabou = true;
            pararCronometro(displayElement);
            showToast("O tempo do simulado acabou!", "alerta");
            if (onFinishCallback) onFinishCallback();
        }
    };
    displayElement.hidden = false;
    displayElement.classList.add("ativo");
    atualizar();
    if (acabou) return;
    timerInterval = setInterval(atualizar, 1000);
    // Ao voltar para o app, confere na hora (não espera o próximo tique)
    aoVoltarVisivel = () => { if (!document.hidden) atualizar(); };
    document.addEventListener("visibilitychange", aoVoltarVisivel);
}

export function pararCronometro(displayElement) {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    if (aoVoltarVisivel) {
        document.removeEventListener("visibilitychange", aoVoltarVisivel);
        aoVoltarVisivel = null;
    }
    if (displayElement) {
        displayElement.innerText = "00:00";
        displayElement.classList.remove("ativo");
        displayElement.hidden = true;
    }
}

// ---------- 2. INJEÇÃO DO BOTÃO DE FINALIZAÇÃO ----------
export function adicionarBotaoFinalizar(container) {
    if (!container) return;
    const antigo = container.querySelector(".container-finalizar-simulado");
    if (antigo) antigo.remove();

    const div = document.createElement("div");
    div.className = "container-finalizar-simulado";
    div.style.margin = "2rem 0";
    div.style.textAlign = "center";
    div.innerHTML = `
        <button type="button" id="btn-finalizar-simulado" class="btn-primary btn-finalizar-simulado">
            ${icone('feito')}Finalizar simulado e ver resultado
        </button>
    `;
    container.appendChild(div);
}

// ---------- 3. PROCESSAMENTO E CONTABILIZAÇÃO EM LOTE ----------
// Assíncrona (U9): o gabarito de cada questão só vem do servidor na hora de finalizar,
// corrigido via RPC — nenhuma questão do simulado leva o gabarito consigo antes disso.
export async function finalizarSimulado(simulado, container, porId, historico, questoes, porTempo = false, buscarCard = null) {
    if (!simulado || simulado.finalizado) return;
    simulado.finalizado = true;

    const btnFinalizar = document.getElementById("btn-finalizar-simulado") || document.getElementById("btn-finalizar");
    if (btnFinalizar) {
        btnFinalizar.disabled = true;
        btnFinalizar.innerText = "Corrigindo...";
    }

    const totalQuestoes = simulado.ids ? simulado.ids.length : 0;
    if (totalQuestoes === 0) return;

    // 1ª passada: reúne o que cada questão tem (respondida ou não) sem corrigir ainda
    const itens = simulado.ids.map(id => {
        const idStr = String(id);
        const q = porId.get(idStr);
        if (!q) return null;

        const card = buscarCard ? buscarCard(idStr) : container.querySelector(`.card-questao[data-id="${CSS.escape(idStr)}"]`);
        const radioMarcado = card ? card.querySelector(".radio-opcao:checked") : null;
        const respostaDada = simulado.respostas[idStr] || simulado.respostas[q.id] || (radioMarcado ? radioMarcado.value : null);
        const temResposta = (respostaDada !== undefined && respostaDada !== null && String(respostaDada).trim() !== "");
        return { idStr, q, card, temResposta, letraDada: temResposta ? String(respostaDada).trim().toUpperCase() : null };
    }).filter(Boolean);

    // Corrige todas de uma vez, em paralelo (mesmo as não respondidas, só pra revelar o
    // gabarito delas no resultado). Corrigir é só leitura no servidor: nada foi salvo ainda.
    let falhaDeConexao = false;
    const correcoes = await Promise.all(itens.map(async it => {
        try {
            return await corrigirResposta(it.q, it.letraDada || "");
        } catch (erro) {
            console.warn(`[FocoPro] Não foi possível corrigir a questão ${it.idStr} agora:`, erro.message);
            if (!erro.semGabarito) falhaDeConexao = true;
            return null;
        }
    }));

    // Tudo ou nada: com falha de conexão, não aplica nenhuma correção (nota pela metade
    // seria enganosa). Respostas e marcações continuam na tela; dá pra tentar de novo.
    if (falhaDeConexao) {
        simulado.finalizado = false;
        // Tempo esgotado: trava as marcações, pra não dar pra mudar resposta enquanto espera
        if (porTempo) container.querySelectorAll(".radio-opcao").forEach(r => { r.disabled = true; });
        if (btnFinalizar) {
            btnFinalizar.disabled = false;
            btnFinalizar.innerHTML = `${icone("refazer")}Tentar corrigir de novo`;
        }
        showToast("Sem conexão com o servidor para corrigir o simulado. Suas respostas continuam aqui — confira a internet e toque em \"Tentar corrigir de novo\".", "erro", 8000);
        return;
    }

    let acertosSimulado = 0;
    let falhasDeCorrecao = 0;
    const porMateriaSim = {};
    const erradasSim = [];
    let brancosSim = 0; // só questões sem gabarito cadastrado (problema do dado)
    const certoErrado = { t: 0, a: 0, e: 0 }; // para a nota líquida (v163)
    const respostasParaNuvem = [];

    itens.forEach((it, i) => {
        const { idStr, q, card, temResposta, letraDada } = it;
        const resultado = correcoes[i];

        if (!resultado) {
            falhasDeCorrecao++;
            return; // sem gabarito: não pinta nada como certo
        }

        q.gabarito = resultado.gabarito; // fica em memória pra qualquer novo render usar
        // Marca escolhida no simulado: 'certeza', 'duvida' ou nenhuma ('sem': só tocou na alternativa)
        const marca = (simulado.confiancas && simulado.confiancas[idStr]) || 'sem';
        registrarMarca(porMateriaSim, { materia: q.materia || 'Geral', assunto: q.assunto || 'Sem assunto', temResposta, acertou: resultado.acertou, marca });
        if (!temResposta) brancosSim++;
        else if (!resultado.acertou) erradasSim.push(idStr);
        if (q.tipo === 'certo_errado') {
            certoErrado.t++;
            if (temResposta) certoErrado[resultado.acertou ? 'a' : 'e']++;
        }

        if (card && temResposta) {
            const acertou = resultado.acertou;
            // Sem marcação conta como dúvida na fila: só "Tenho certeza" ajuda a dominar a questão
            const confianca = marca === 'certeza' ? 'certeza' : 'duvida';
            if (acertou) acertosSimulado++;

            if (!historico[idStr]) historico[idStr] = novoRegistro();
            const h = historico[idStr];
            const agoraResp = Date.now();
            const tipoResp = tipoPeloHistorico(h, agoraResp); // medidas do Protocolo (antes de aplicar)
            aplicarResposta(h, { acertou, confianca, momento: agoraResp, letra: letraDada });
            h.gabaritoRevelado = resultado.gabarito; // sobrevive ao F5 e viaja pra nuvem (U9)
            registrarDiaDeEstudo();
            registrarRespostaNoRetrato({ materia: q.materia || 'Geral', assunto: q.assunto || null, acertou, confianca, origem: 'simulado', tipo: tipoResp }, agoraResp); // retrato diário
            respostasParaNuvem.push({
                questaoId: idStr,
                materia: q.materia || 'Geral',
                banca: q.banca || 'Não informada',
                acertou,
                respostaEscolhida: letraDada,
                momento: h.ultimaData,
                confianca,
                gabarito: resultado.gabarito
            });

            revelar(card, q, letraDada, { confianca });
            if (!acertou) {
                // Protocolo FocoPro, Regra 1: também no simulado, cada erro vira um chamado
                mostrarChamado(card, idStr, confianca, () => {
                    aplicarCausas({ [idStr]: historico[idStr] });
                    salvarHistorico(historico);
                });
            }

            const status = classificarStatus(idStr, historico);
            const badge = card.querySelector(".badge");
            if (badge) {
                badge.className = `badge ${status.classe}`;
                badge.innerText = status.texto;
            }
            const elTentativas = card.querySelector(".tentativas");
            if (elTentativas) elTentativas.innerText = `Tentativas: ${h.tentativas}`;
        } else if (card) {
            revelar(card, q, null);
        }
    });

    salvarHistorico(historico);
    atualizarPlacar(historico, questoes);

    // Antes, as respostas do simulado ficavam só neste aparelho
    salvarRespostasEmLote(respostasParaNuvem);

    if (btnFinalizar) btnFinalizar.innerHTML = `${icone("certo")}Simulado finalizado`;

    const taxa = totalQuestoes > 0 ? ((acertosSimulado / totalQuestoes) * 100).toFixed(1) : 0;
    // A página de resultado (js/simulado-tela.js) é aberta pelo app ao receber este evento
    document.dispatchEvent(new CustomEvent("focopro:simulado-finalizado", {
        detail: {
            total: totalQuestoes - falhasDeCorrecao,
            acertos: acertosSimulado,
            brancos: brancosSim,
            segundos: Math.max(0, Math.round((Date.now() - (simulado.inicio || Date.now())) / 1000)),
            porTempo,
            porMateria: porMateriaSim,
            certoErrado,
            erradas: erradasSim,
            semGabarito: falhasDeCorrecao
        }
    }));
    console.info(`[FocoPro] Simulado finalizado: ${acertosSimulado}/${totalQuestoes} (${taxa}%)`);
}
