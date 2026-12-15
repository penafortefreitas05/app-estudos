// ============================================================
// js/storage.js - Gerenciamento Híbrido (Local / Supabase)
// ============================================================

import { carregarHistoricoIncremental, carregarFavoritosEAnotacoes, enviarFilaFavoritosPendente, salvarFavoritoNaNuvem, salvarAnotacaoNaNuvem } from './supabase.js';
import { aplicarResposta, novoRegistro, normalizarRegistroAntigo, aplicarExclusoes, aplicarGuardadas } from './revisao.js';
import { diaLocal } from './util.js';

const CHAVE_HISTORICO = 'appEstudos_Historico';
const CHAVE_QUESTOES_IMPORTADAS = 'appEstudos_QuestoesImportadas';
const CHAVE_DIAS_ESTUDO = 'appEstudos_DiasEstudo';
// Resumo do histórico da nuvem já lido (uma entrada por questão) + até onde já foi lido.
// Ao abrir, o app só baixa as respostas novas desde então (antes baixava a vida inteira).
const CHAVE_CACHE_NUVEM = 'appEstudos_ResumoNuvem';
const VERSAO_CACHE_NUVEM = 3; // 3: regra da fila de 13/11 (refaz o resumo com a regra nova)

function lerCacheNuvem() {
    try {
        const c = JSON.parse(localStorage.getItem(CHAVE_CACHE_NUVEM) || 'null');
        // v2: o resumo guarda a letra errada de cada questão (Caderno de erros). Resumo antigo
        // (sem versão) é descartado uma vez: a próxima abertura online baixa tudo de novo.
        return (c && typeof c === 'object' && c.v === VERSAO_CACHE_NUVEM && c.mapa && typeof c.mapa === 'object') ? c : null;
    } catch (e) {
        return null;
    }
}

function gravarCacheNuvem(cache) {
    try {
        localStorage.setItem(CHAVE_CACHE_NUVEM, JSON.stringify(cache));
    } catch (e) { /* sem espaço: na próxima abertura baixa tudo de novo, sem perder nada */ }
}

// "Apagar TUDO" e logout de outra conta: o resumo guardado não vale mais
export function apagarCacheNuvem() {
    try { localStorage.removeItem(CHAVE_CACHE_NUVEM); } catch (e) { /* nada a apagar */ }
}

// ---------- Dias de estudo (para a sequência 🔥) ----------
// Guarda só as datas ("2026-10-25") em que pelo menos uma questão foi respondida.

// Data local no formato AAAA-MM-DD (fuso do aparelho, não UTC): vem de util.js
export { diaLocal };

export function carregarDiasDeEstudo() {
    try {
        const lista = JSON.parse(localStorage.getItem(CHAVE_DIAS_ESTUDO) || '[]');
        return new Set(Array.isArray(lista) ? lista : []);
    } catch (e) {
        return new Set();
    }
}

function gravarDiasDeEstudo(dias) {
    try {
        // Mantém só o último ano e pouco: suficiente para qualquer sequência real
        const lista = [...dias].sort().slice(-400);
        localStorage.setItem(CHAVE_DIAS_ESTUDO, JSON.stringify(lista));
    } catch (e) { /* sem localStorage: a sequência só não persiste */ }
}

function adicionarDias(novos) {
    const dias = carregarDiasDeEstudo();
    const antes = dias.size;
    novos.forEach(d => d && dias.add(d));
    if (dias.size !== antes) gravarDiasDeEstudo(dias);
}

// Chamada a cada questão respondida (modo estudo e simulado)
export function registrarDiaDeEstudo() {
    adicionarDias([diaLocal()]);
}

export function apagarDiasDeEstudo() {
    try { localStorage.removeItem(CHAVE_DIAS_ESTUDO); } catch (e) { /* nada a apagar */ }
}

/**
 * Converte a lista de linhas da tabela 'historico_respostas' do Supabase
 * no objeto consolidado usado pelo FocoPro
 */
function consolidarRegistrosNuvem(registrosNuvem, mapaNuvem = {}) {
    // As linhas chegam em ordem de data: cada resposta é reaplicada com a regra de revisão
    // espaçada (js/revisao.js), na data em que foi dada. Assim a agenda de revisão é a mesma
    // em qualquer aparelho. mapaNuvem: o resumo já guardado (só as linhas novas são aplicadas).
    if (!Array.isArray(registrosNuvem)) return mapaNuvem;

    registrosNuvem.forEach(reg => {
        const id = String(reg.questao_id || "").trim();
        if (!id) return;
        if (!mapaNuvem[id]) mapaNuvem[id] = novoRegistro();
        aplicarResposta(mapaNuvem[id], {
            acertou: Boolean(reg.acertou),
            confianca: reg.confianca || 'certeza',
            momento: reg.created_at ? new Date(reg.created_at).getTime() : Date.now(),
            letra: reg.resposta_usuario || null
        });
        // U9: o gabarito revelado nesta resposta (se o servidor já mandava a coluna) viaja
        // com o histórico — assim outro aparelho não precisa corrigir de novo pra mostrá-lo.
        if (reg.gabarito) mapaNuvem[id].gabaritoRevelado = String(reg.gabarito).toUpperCase();
    });

    return mapaNuvem;
}

// Lê o histórico (Une LocalStorage + Tabela historico_respostas do Supabase)
export async function carregarHistorico({ semNuvem = false } = {}) {
    let historicoLocal = {};

    // 1. Carrega do LocalStorage imediatamente
    try {
        const salvo = localStorage.getItem(CHAVE_HISTORICO);
        if (salvo) {
            const dados = JSON.parse(salvo);
            if (dados && typeof dados === 'object' && !Array.isArray(dados)) {
                historicoLocal = dados;
            }
        }
    } catch (e) {
        console.warn('Histórico local vazio ou ilegível:', e);
    }

    // 1a. Históricos de antes da revisão espaçada ganham agenda (erros entram na revisão de hoje)
    Object.values(historicoLocal).forEach(normalizarRegistroAntigo);
    aplicarExclusoes(historicoLocal); // questões tiradas da revisão continuam fora

    // 1b. Dias de estudo a partir da última resposta de cada questão (cobre históricos antigos)
    adicionarDias(Object.values(historicoLocal).map(h => (h && h.ultimaData) ? diaLocal(h.ultimaData) : null));

    // 2. Se o usuário estiver logado, busca na nuvem só o que é novo e mescla
    // (favoritos/anotações saem na mesma hora, em paralelo — ver etapa 3)
    // semNuvem: abriu sem internet. Nenhuma chamada ao Supabase (ela ficaria esperando ~30 s).
    const promessaFavoritos = semNuvem ? Promise.resolve(null) : carregarFavoritosEAnotacoes().catch(err => {
        console.warn("Favoritos/anotações: usando só o que está neste aparelho:", err.message);
        return null;
    });

    try {
        const cacheAnterior = lerCacheNuvem();
        const resultado = semNuvem ? null : await carregarHistoricoIncremental(cacheAnterior);
        if (resultado) {
            const { modo, linhas, total, userId } = resultado;
            // Cada resposta na nuvem tem data: recupera os dias de estudo, de qualquer aparelho
            adicionarDias(linhas.map(reg => reg.created_at ? diaLocal(reg.created_at) : null));

            const base = modo === 'incremental' ? cacheAnterior.mapa : {};
            const historicoNuvem = consolidarRegistrosNuvem(linhas, base);
            const ultima = linhas.length ? linhas[linhas.length - 1].created_at : null;
            const cursor = ultima || (modo === 'incremental' ? cacheAnterior.cursor : null);
            if (cursor) gravarCacheNuvem({ v: VERSAO_CACHE_NUVEM, userId, cursor, total, mapa: historicoNuvem });
            else apagarCacheNuvem(); // nuvem vazia

            Object.entries(historicoNuvem).forEach(([qId, dadosNuvem]) => {
                const local = historicoLocal[qId];
                if (!local) {
                    historicoLocal[qId] = { ...dadosNuvem };
                } else {
                    // A nuvem é a fonte (tem a data de cada resposta); o local só vence se tiver
                    // MAIS tentativas (respostas ainda na fila offline). Favorito e anotação são
                    // resolvidos à parte, na etapa 3 abaixo (carimbo de hora por campo); aqui só
                    // preserva o que já tinha localmente para não desaparecer antes dessa etapa.
                    const usarNuvem = (dadosNuvem.tentativas || 0) >= (local.tentativas || 0);
                    historicoLocal[qId] = {
                        ...(usarNuvem ? dadosNuvem : local),
                        anotacao: local.anotacao || dadosNuvem.anotacao || "",
                        favorito: Boolean(local.favorito),
                        favoritoEm: local.favoritoEm || 0,
                        anotacaoEm: local.anotacaoEm || 0,
                        ultimaEscolha: local.ultimaEscolha || dadosNuvem.ultimaEscolha || null,
                        // U9: qualquer um dos dois lados que já tiver o gabarito revelado basta
                        gabaritoRevelado: local.gabaritoRevelado || dadosNuvem.gabaritoRevelado || null
                    };
                }
            });

            aplicarExclusoes(historicoLocal); // a nuvem não sabe das exclusões: reaplica
            localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(historicoLocal));
        }
    } catch (err) {
        console.warn("Usando apenas histórico local:", err.message);
    }

    // 3. Favoritos e anotações da nuvem (U3): o campo (favorito OU anotação) com o carimbo
    // de hora mais novo vence — favoritar no celular e anotar no computador não se cancelam.
    const favoritosNuvem = await promessaFavoritos;
    if (favoritosNuvem) {
        Object.entries(favoritosNuvem).forEach(([qId, nuvem]) => {
            if (!historicoLocal[qId]) historicoLocal[qId] = novoRegistro();
            const local = historicoLocal[qId];

            if (nuvem.favoritoEm >= (local.favoritoEm || 0)) {
                local.favorito = nuvem.favorito;
                local.favoritoEm = nuvem.favoritoEm;
            }
            if (nuvem.anotacaoEm >= (local.anotacaoEm || 0)) {
                local.anotacao = nuvem.anotacao;
                local.anotacaoEm = nuvem.anotacaoEm;
            }
        });
        try { localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(historicoLocal)); } catch (e) { /* sem espaço: segue com o que está na memória */ }

        // 3b. A02: o que este aparelho tem de MAIS NOVO que a nuvem sobe agora (um por vez, em
        // segundo plano). Recupera favoritos e anotações feitos sem internet que nunca entraram
        // na fila. Depois de subir, os carimbos ficam iguais e nada é reenviado.
        const paraSubir = [];
        Object.entries(historicoLocal).forEach(([qId, local]) => {
            if (!local) return;
            const nuvem = favoritosNuvem[qId] || { favoritoEm: 0, anotacaoEm: 0 };
            if ((local.favoritoEm || 0) > nuvem.favoritoEm) paraSubir.push(() => salvarFavoritoNaNuvem(qId, local.favorito, local.favoritoEm));
            if ((local.anotacaoEm || 0) > nuvem.anotacaoEm) paraSubir.push(() => salvarAnotacaoNaNuvem(qId, local.anotacao, local.anotacaoEm));
        });
        if (paraSubir.length) (async () => { for (const subir of paraSubir) await subir(); })().catch(() => {});
    }

    aplicarExclusoes(historicoLocal);

    // 4. Reenvia favoritos/anotações que ficaram pendentes (sem internet no momento, etc.)
    if (!semNuvem) enviarFilaFavoritosPendente();

    return historicoLocal;
}

// Salva o histórico consolidado no LocalStorage instantaneamente
export function salvarHistorico(historico) {
    if (!historico || typeof historico !== 'object') return;
    // v287: resposta nova em assunto não estudado (ex.: erro de simulado) já sai da revisão ao salvar
    try { aplicarGuardadas(historico); } catch (e) { /* a regra nunca impede salvar */ }
    try {
        localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(historico));
    } catch (e) {
        console.error('Falha ao salvar no LocalStorage:', e);
    }
}

// O banco de questões agora vem só da nuvem. O antigo cache local de importações
// trazia de volta questões apagadas de propósito; esta função o remove do navegador.
export function limparCacheAntigoDeQuestoes() {
    try {
        localStorage.removeItem(CHAVE_QUESTOES_IMPORTADAS);
    } catch (e) {
        /* navegador sem acesso ao localStorage: nada a limpar */
    }
}