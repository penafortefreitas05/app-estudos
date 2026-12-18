// ============================================================
// js/app.js - Orquestrador Principal do FocoPro
// ============================================================

// ==================== INÍCIO: 1. IMPORTAÇÕES DE MÓDULOS ====================

// ==================== INÍCIO: SUBSTITUIR O IMPORT DE './ui.js' ====================
import { esc, obterOpcoes, preencherSelect, atualizarChipTag, atualizarPlacar, renderizarQuestoes, revelar, classificarStatus, obterCategoriaStatus, renderizarCoberturaEdital, preencherSelectAssunto, marcarMateriaAtiva, alternarDetalheGeral } from './ui.js';
import { montarBackupAprendidos, mesclarBackupAprendidos, assuntosComCartoes, lerAprendidos, ouvirMarcaAprendi } from './leitura.js';
import { abrirFiltros } from './filtros-tela.js';
import { explicacaoGuardada, registrarExplicacaoIA } from './caderno-erros.js';
import { icone, aplicarIcones } from './icones.js';
aplicarIcones();
import { salvarPacote, lerPacote, infoPacote, descreverPacote } from './offline-pacote.js';
import { lerProgressoLab, mesclarProgressoLab, contarMissoesLab } from './lab-backup.js';
import { modeloDoConcurso, quotasDoModelo, sortearPeloModelo } from './modelo-prova.js';
import { mostrarChamado } from './chamado-erro.js';
import { aplicarCausas } from './causas-erro.js';
import { abrirSimulado, abrirResultado, lerSimuladosLocais, guardarSimuladoLocal, mesclarSimulados, novoId } from './simulado-tela.js';
import { lerReceita, casarReceita, catalogoDe, montarPelaReceita } from './receita.js';
import { abrirBlocoDoDia } from './bloco-tela.js';
import { lerBloco, gravarBloco, limparBloco, suspenderBloco, resumoDoBloco, diagnosticadosHoje, totalRetestesVencidos, lerRetestesLocal, gravarRetestesLocal, mesclarRetestes, usarUsuarioRetestes, diaDeHoje, formatarDiaBR } from './bloco.js';
// ==================== FIM ====================

// ---------- 1.2 Supabase (banco e cliente) ----------
import { supabaseClient, salvarRespostaNoHistorico, enviarFilaPendente, enviarFilaFavoritosPendente, limparFilaPendente, carregarTodasQuestoes, apagarHistoricoDoUsuario, salvarFavoritoNaNuvem, salvarAnotacaoNaNuvem, apagarFavoritosDoUsuario, limparFilaFavoritosPendente, corrigirResposta, exportarBackupDoBanco, carregarRespostasRecentes, respostasPendentesNaFila, pedirExplicacaoIA, lerFilaDoDiaNuvem, gravarFilaDoDiaNuvem, lerPerfilNuvem, gravarPerfilNuvem, salvarSimuladoNuvem, listarSimuladosNuvem, baixarPacoteOffline, definirGabaritosOffline, definirUsuarioOffline, nuvemResponde, listarRetestesNuvem, listarAprendidosNuvem, gravarAprendidosNuvem, gravarRetesteNuvem, apagarRetesteNuvem, gravarRetratosNuvem, lerEstadoNuvem, enviarEstadoNuvem } from './supabase.js';

// ---------- 1.3 Autenticação ----------
import { criarConta, entrar, sair, enviarLinkRedefinicao, redefinirSenha } from './auth.js';

// ---------- 1.4 Armazenamento local (localStorage) ----------
import {
    carregarHistorico,
    salvarHistorico,
    limparCacheAntigoDeQuestoes,
    registrarDiaDeEstudo,
    apagarDiasDeEstudo,
    apagarCacheNuvem,
    diaLocal,
    carregarDiasDeEstudo
} from './storage.js';

// ---------- 1.45 Revisão espaçada ----------
import { resumirPorDia, renderizarMeuDia, juntarComPendentes, dadosLocaisMeuDia } from './meu-dia.js';
import { missoesPorDia, completarMapa } from './lab-feitas.js';
import { registrarRespostaNoRetrato, fotografarDia, retratosPendentes, marcarEnviados, idDoAparelho } from './retrato.js';
import { tipoPeloHistorico } from './medidas.js';
import { sincronizar } from './sincronia.js';
import { criarFiltroGuarda, ehEstudado, lerEstudados, idDoAssunto } from './assuntos-estudados.js';
import { lerMemoria } from './memoria-cartoes.js';
import { calcularAtributos } from './personagem.js';
import { numerosDoDia, tipoDeHoje, trocarTipo, situacaoDoDia, registrarResultadoDoDia, TIPOS, icTipo, MODELO_SEMANA, NOMES_DIA } from './dia.js';
import { totalParaRevisar as anotacoesVencidas, situacaoDoLote } from './anotacoes.js';
import { ontemDasLinhas, ontemLocal, focoPrioritario, totalRespondidas, htmlHomePainel, dadosDeSimulados, htmlExtrasMeuDia } from './home-painel.js';
import { renderizarDetalhesDaConta } from './conta.js';
import { separarBanco, ehDeProva } from './questoes-prova.js';
import { aplicarResposta, novoRegistro, venceHoje, descansa, formatarDiaCurto, atualizarFilaDoDia, filaDeHoje, naFila, TETO_DIARIO, filaGuardadaHoje, guardarFilaDoDia, ampliarFilaDoDia, extrasDisponiveis, relatorioVencidas, LOTE_EXTRA, assuntosParaReestudar, liberarTravadas, aplicarExclusoes, definirGuarda, aplicarGuardadas, liberarPorEstudo } from './revisao.js';

// ---------- 1.5 Simulado (cronômetro e finalização) ----------
import { iniciarCronometro, pararCronometro } from './simulado.js';

// ---------- 1.6 Notificações (toast e modal) ----------
import { showToast, showConfirmModal } from './notifications.js';
import {
    carregarPerfil,
    salvarPerfil,
    obterPerfilAtivo,
    abrirBoasVindas,
    mostrarDica,
    marcarTodasDicasComoVistas,
    dicasJaForamDecididas,
    atualizarMetaNaTela,
    metaBatidaAgora
} from './primeiros-passos.js';

// ---------- 1.7 API de questões ----------
import { normalizarQuestao, ORDEM_MACROS, NIVEIS } from './api.js';
import { abrirCadernoApp } from './menu.js';
import { abrirEscolhaAprender, praticarAssunto } from './aprender-app.js';
import { atualizarBotaoReportesAdmin } from './reportar-questao.js';
import './importar-questoes.js'; // só liga os botões do administrador
import { atualizarListaFoco, cardDoFoco, colocarIrmaNoFoco, entrarFoco, finalizarSimuladoAtual, irPara, ligarEventosFoco, ligarTecladoFoco, pedirFinalizarSimulado, sairFoco } from './modo-foco.js';

// Filtro de nível: mostra o nome ("Iniciante") e ordena 1→4
const OPCOES_SEM_CONTAGEM = { semContagem: true };
const OPCOES_SELECT_NIVEL = { rotulo: (v) => NIVEIS[v] || v, numerico: true, mostrarTotal: true };

// ==================== FIM: 1. IMPORTAÇÕES DE MÓDULOS ====================
// ---------- 2. ESTADO GLOBAL ----------
export let historico = {};
export let questoes = [];
// Home nova (piloto, v192): estado do painel; a lógica fica junto do cartão "Hoje"
const CHAVE_HOME_NOVA = "appEstudos_HomeNova";
let homeNovaLigada = false;
try { homeNovaLigada = localStorage.getItem(CHAVE_HOME_NOVA) !== "0"; } catch (e) { homeNovaLigada = true; } // v193: ligada por padrão; "0" = você desligou
// v265 (acabamento): tela de carregamento com a marca, no lugar do texto "Carregando questões..."
const HTML_CARREGANDO = `<div class="aviso-vazio carregando-marca" role="status"><span class="carregando-logo" aria-hidden="true">${icone("alvo")}</span><span>Preparando o seu treino…</span></div>`;
let exploracaoAberta = false;
// v259: lista aberta por um atalho (fila do dia, revisar uma matéria). Enquanto ela está na tela, responder
// não pode religar a Home nova (antes, a 1ª resposta escondia a lista e voltava para o início).
// Volta a false quando a lista normal é redesenhada (aplicarFiltros).
let listaEspecial = false;
let homeCache = null;           // { em, linhas } das respostas dos últimos 7 dias (nuvem)
let homeCarregando = false;
let homeSimulados = null;      // lista mesclada (aparelho + nuvem) dos simulados

export let porId = new Map();
export let questoesProva = [];   // v294: as de prova real da trilha (guardadas ou já respondidas)

// ---------- Concurso (trilha) ----------
// Cada questão diz a quais concursos serve (coluna 'concursos', text[]). Sem a coluna
// preenchida, a questão é do banco de TI (tudo o que existia antes da trilha). Cada pessoa
// escolhe o concurso em "Mais filtros" e vê só as questões dele; a escolha fica no aparelho.
const TRILHAS = ['ti', 'bacen', 'bnb'];
const CHAVE_TRILHA = 'focopro_trilha';
let ultimaListaDaNuvem = null;
function trilhaAtual() {
    try {
        const t = localStorage.getItem(CHAVE_TRILHA);
        return TRILHAS.includes(t) ? t : 'ti';
    } catch (e) { return 'ti'; }
}
function trilhasDe(q) {
    return Array.isArray(q.concursos) && q.concursos.length ? q.concursos : ['ti'];
}
let tagSelecionada = "";
export function definirTagSelecionada(v) { tagSelecionada = v; } // idem: usado pelos módulos que saíram do app.js
export let simulado = null;
export let foco = null; // Modo Foco (U1): { lista, indice, cards } — ver seção 12
export function definirFoco(v) { foco = v; } // idem: o Modo Foco (js/modo-foco.js) troca o foco por aqui
const ADMIN_UID = '82cc7c31-2be4-4aba-8eb9-80067f545f3e'; // mesmo UUID usado nas políticas de RLS da tabela questoes

export let usuarioAtual = null;

// Só serve para mostrar/esconder botões. Quem bloqueia de verdade é a RLS no Supabase.
export function ehAdministrador() {
    return Boolean(usuarioAtual && usuarioAtual.id === ADMIN_UID);
}

// ---------- 3. ELEMENTOS DO DOM ----------

export const container = document.getElementById("container-questoes");
export const selectBanca = document.getElementById("filtro-banca");
export const selectMateria = document.getElementById("filtro-materia");
const selectTag = document.getElementById("filtro-tag");
export const selectAno = document.getElementById("filtro-ano");
export const selectNivel = document.getElementById("filtro-nivel");
export const selectStatus = document.getElementById("filtro-status");
export const checkFavoritas = document.getElementById("filtro-favoritas");
export const inputBusca = document.getElementById("filtro-busca");
export const displayCronometro = document.getElementById("display-cronometro");


// ---------- 4. ELEMENTOS DINÂMICOS DA SIDEBAR ----------
const chipTag = document.createElement("div");
chipTag.className = "chip-tag";
chipTag.hidden = true;
if (container && container.parentNode) {
    container.parentNode.insertBefore(chipTag, container);
}

function criarBotaoSidebar(texto) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-sidebar";
    btn.innerHTML = `<span>${texto}</span>`;
    return btn;
}

// Gaveta "Ferramentas e Backup": só dois botões de histórico, os dois com nome claro.
// ("Importar Histórico" e "Zerar (local)" saíram: o primeiro sobrescrevia tudo sem aviso do
// que se perdia e o segundo parecia apagar tudo, mas só limpava o cache deste aparelho.)
const gavetaFerramentas = document.querySelector(".gaveta-ferramentas-conteudo");
const btnExportar = criarBotaoSidebar("Exportar meus dados (LGPD)");
btnExportar.title = "Baixa um arquivo com todo o seu histórico de estudo";
// Ficam antes do "Sair", que é sempre o último item de "Minha conta"
const antesDoSair = document.getElementById("btn-auth-acao");
if (gavetaFerramentas) gavetaFerramentas.insertBefore(btnExportar, antesDoSair);

// Backup das marcas "Aprendi" do Aprender (desde a v186 também ficam na nuvem; o arquivo é reserva)
const btnSalvarAprendidos = criarBotaoSidebar("Salvar meu progresso (Aprender e Laboratório)");
btnSalvarAprendidos.title = "Baixa um arquivo com os assuntos aprendidos e o progresso do Laboratório deste aparelho (funciona sem internet)";
const btnRestaurarAprendidos = criarBotaoSidebar("Restaurar progresso (Aprender e Laboratório)");
btnRestaurarAprendidos.title = "Lê um arquivo salvo antes e junta com o que já está neste aparelho";
if (gavetaFerramentas) {
    gavetaFerramentas.insertBefore(btnSalvarAprendidos, antesDoSair);
    gavetaFerramentas.insertBefore(btnRestaurarAprendidos, antesDoSair);
}
btnSalvarAprendidos.addEventListener("click", () => {
    const backup = montarBackupAprendidos();
    backup.laboratorio = lerProgressoLab(); // v235: o Laboratório vai junto (auditoria L1)
    const n = Object.keys(backup.aprendidos).length;
    const nLab = contarMissoesLab(backup.laboratorio);
    if (!n && !Object.keys(backup.laboratorio).length) { showToast("Ainda não há progresso do Aprender nem do Laboratório para salvar.", "info"); return; }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `focopro-aprender-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Progresso salvo: ${n} assunto(s) do Aprender e ${nLab} missão(ões) do Laboratório.`, "sucesso");
});
btnRestaurarAprendidos.addEventListener("click", () => {
    const entrada = document.createElement("input");
    entrada.type = "file";
    entrada.accept = "application/json,.json";
    entrada.addEventListener("change", async () => {
        const arquivo = entrada.files && entrada.files[0];
        if (!arquivo) return;
        try {
            const dados = JSON.parse(await arquivo.text());
            // v235: o arquivo pode trazer o Laboratório (este backup ou o backup do banco)
            const lab = dados && dados.laboratorio ? mesclarProgressoLab(dados.laboratorio) : { ok: false, chaves: 0 };
            const txtLab = lab.ok ? ` Laboratório: ${contarMissoesLab(dados.laboratorio)} missão(ões) no arquivo, juntadas às deste aparelho.` : '';
            if (!dados || !dados.aprendidos) {
                showToast(lab.ok ? `Progresso restaurado.${txtLab}` : "Esse arquivo não tem progresso do Aprender nem do Laboratório.", lab.ok ? "sucesso" : "erro");
                return;
            }
            const r = mesclarBackupAprendidos(dados);
            if (!r.ok) { showToast(r.erro + txtLab, lab.ok ? "info" : "erro"); return; }
            showToast(`Progresso restaurado: ${r.novos} novo(s), ${r.atualizados} atualizado(s).${txtLab}`, "sucesso");
        } catch (e) {
            showToast("Não consegui ler esse arquivo.", "erro");
        }
    });
    entrada.click();
});

// Registro de aberturas (A07): as últimas 20 aberturas do app, para diagnosticar "não abriu".
// Guardado por js/registro-abertura.js; aqui só o botão que mostra e copia. Nada pessoal.
const btnRegistroAbertura = criarBotaoSidebar("Registro de aberturas");
btnRegistroAbertura.title = "Mostra as últimas aberturas do app (data, internet, versão, etapa e erro) para copiar";
if (gavetaFerramentas) gavetaFerramentas.insertBefore(btnRegistroAbertura, antesDoSair);
btnRegistroAbertura.addEventListener("click", () => {
    const texto = window.FocoProRegistro ? window.FocoProRegistro.texto() : "Registro indisponível neste navegador.";
    const fundo = document.createElement("div");
    fundo.className = "modal-overlay visible";
    fundo.id = "modal-registro-abertura";
    fundo.innerHTML = `
        <div class="modal-card" style="max-width: 680px; max-height: 82vh; overflow-y: auto;">
            <h3 class="modal-titulo">Registro de aberturas</h3>
            <p class="modal-mensagem">As últimas aberturas do app neste aparelho, da mais nova para a mais antiga. Não tem dados pessoais.</p>
            <pre style="white-space: pre-wrap; word-break: break-word; font-size: 0.75rem; text-align: left; max-height: 45vh; overflow: auto; margin: 0 0 1rem;"></pre>
            <div class="modal-acoes">
                <button type="button" class="btn-secondary" data-acao="fechar">Fechar</button>
                <button type="button" class="btn-primary" data-acao="copiar">Copiar</button>
            </div>
        </div>`;
    fundo.querySelector("pre").textContent = texto;
    fundo.addEventListener("click", async (e) => {
        if (e.target === fundo || e.target.closest('[data-acao="fechar"]')) { fundo.remove(); return; }
        if (!e.target.closest('[data-acao="copiar"]')) return;
        try {
            await navigator.clipboard.writeText(texto);
            showToast("Registro copiado. Cole numa mensagem.", "sucesso");
        } catch (erro) {
            // Sem permissão de copiar: seleciona o texto para copiar à mão
            const faixa = document.createRange();
            faixa.selectNodeContents(fundo.querySelector("pre"));
            const selecao = window.getSelection();
            selecao.removeAllRanges();
            selecao.addRange(faixa);
            showToast("Texto selecionado: copie com o menu do aparelho.", "info", 5000);
        }
    });
    document.body.appendChild(fundo);
});

// Backup do banco de questões: só o admin vê (a RLS também barra os outros no servidor)
const btnBackupBanco = criarBotaoSidebar("Backup do banco e dos meus dados");
btnBackupBanco.title = "Baixa as questões, gabaritos e reportes e também o seu histórico, retestes, Aprendi, simulados, favoritos, fila e perfil num arquivo .json";
btnBackupBanco.hidden = true;
if (gavetaFerramentas) gavetaFerramentas.insertBefore(btnBackupBanco, antesDoSair);

// Botão "de verdade": apaga a nuvem inteira, não só o cache deste navegador
const btnApagarTudo = criarBotaoSidebar("Apagar TUDO (nuvem + local)");
btnApagarTudo.classList.add("danger");
if (gavetaFerramentas) gavetaFerramentas.insertBefore(btnApagarTudo, antesDoSair);
// ---------- 5. UTILITÁRIOS E VALIDAÇÃO ----------
function embaralharArray(array) {
    const a = [...array];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
// ==================== INÍCIO: COLAR DEPOIS DE embaralharArray ====================

// Distribui as questões (já embaralhadas/priorizadas) intercalando entre as matérias,
// para o simulado não vir concentrado numa matéria só quando o filtro é "Todas"
function distribuirPorMateria(pool, qtd) {
    const porMateria = new Map();
    pool.forEach(q => {
        const m = q.materia || "Geral";
        if (!porMateria.has(m)) porMateria.set(m, []);
        porMateria.get(m).push(q);
    });

    const materias = [...porMateria.keys()];
    const resultado = [];

    while (resultado.length < qtd) {
        let adicionouAlgum = false;
        for (const m of materias) {
            if (resultado.length >= qtd) break;
            const lista = porMateria.get(m);
            if (lista.length > 0) {
                resultado.push(lista.shift());
                adicionouAlgum = true;
            }
        }
        if (!adicionouAlgum) break; // esgotou as questões de todas as matérias
    }
    return resultado;
}

// Monta a lista final do simulado aplicando as opções marcadas pelo usuário:
// só novas, priorizar erros e/ou equilibrar por matéria.
function sortearSimulado(filtradas, qtd, historicoAtual, opcoes = {}) {
    let pool = filtradas;

    if (opcoes.somenteNovas) {
        pool = pool.filter(q => {
            const h = historicoAtual[String(q.id)];
            return !h || !h.tentativas;
        });
    }

    if (pool.length === 0) return [];

    if (opcoes.priorizarErros) {
        const comErro = [];
        const resto = [];
        pool.forEach(q => {
            const h = historicoAtual[String(q.id)];
            // Erros e tudo que vence hoje na revisão (inclui acertos na dúvida)
            if (h && (h.status === "erro" || venceHoje(h))) comErro.push(q);
            else resto.push(q);
        });
        pool = [...embaralharArray(comErro), ...embaralharArray(resto)];
    } else {
        pool = embaralharArray(pool);
    }

    if (opcoes.modelo) {
        return sortearPeloModelo(pool, qtd, opcoes.modelo);
    }
    if (opcoes.equilibrar) {
        return distribuirPorMateria(pool, qtd);
    }

    return pool.slice(0, qtd);
}
// ==================== FIM ====================

function mesclarQuestoes(...listas) {
    const mapa = new Map();
    let contador = 0;

    listas.forEach(lista => {
        if (!Array.isArray(lista)) return;
        lista.forEach(item => {
            if (!item || typeof item !== "object") return;
            const qNorm = normalizarQuestao({ ...item }, contador++);
            if (!qNorm.enunciado && !qNorm.pergunta) return;

            const idStr = String(qNorm.id);
            if (!mapa.has(idStr)) {
                mapa.set(idStr, qNorm);
            } else {
                const existente = mapa.get(idStr);
                mapa.set(idStr, {
                    ...existente,
                    ...qNorm,
                    enunciado: qNorm.enunciado || existente.enunciado,
                    pergunta: qNorm.pergunta || existente.pergunta,
                    explicacao: qNorm.explicacao || existente.explicacao || "",
                    ano: qNorm.ano || existente.ano || "",
                    orgao: qNorm.orgao || existente.orgao || null
                });
            }
        });
    });

    return Array.from(mapa.values());
}

// ==================== INÍCIO: SUBSTITUIR filtrarQuestoes E definirTag ====================
// ---------- 6. GERENCIAMENTO DE FILTROS ----------
export function filtrarQuestoes() {
    const banca = selectBanca ? selectBanca.value : "";
    const materia = selectMateria ? selectMateria.value : "";
    const termo = inputBusca ? inputBusca.value.trim().toLowerCase() : "";
    const tag = tagSelecionada.toLowerCase();
    const ano = selectAno ? selectAno.value : "";
    const nivel = selectNivel ? selectNivel.value : "";
    const statusFiltro = selectStatus ? selectStatus.value : "";
    const soFavoritas = checkFavoritas ? checkFavoritas.checked : false;

    return questoes.filter(q => {
        if (banca && (q.bancaExibida || q.banca) !== banca) return false;
        if (materia && q.materia !== materia) return false;
        // "tag" aqui é o assunto padronizado (U11), não mais a tag livre — ver js/api.js
        // (clicar numa #tag do card também cai aqui: vale a tag livre da questão)
        if (tag && String(q.assunto || "").toLowerCase() !== tag
            && !(q.tags || []).some(t => String(t).toLowerCase() === tag)) return false;
        if (ano && String(q.ano || "") !== ano) return false;
        if (nivel && String(q.nivel || "") !== nivel) return false;

        if (statusFiltro) {
            const categoria = obterCategoriaStatus(q.id, historico);
            if (categoria !== statusFiltro) return false;
        }

        if (soFavoritas) {
            const h = historico[String(q.id)];
            if (!h || !h.favorito) return false;
        }

        if (termo) {
            const textoOpcoes = obterOpcoes(q).map(op => op.texto).join(" ");
            const textoTags = (q.tags || []).join(" ");
            const alvoBusca = `${q.enunciado || q.pergunta || ""} ${textoOpcoes} ${textoTags} ${q.bancaExibida || q.banca || ""} ${q.orgao || ""}`.toLowerCase();
            if (!alvoBusca.includes(termo)) return false;
        }
        return true;
    });
}

// Reconstrói o filtro de assunto para a matéria escolhida. Se o assunto marcado não
// pertence à matéria nova, ele é desmarcado (senão a lista ficaria vazia sem explicação).
export function atualizarSelectAssunto() {
    const materia = selectMateria ? selectMateria.value : "";
    const aindaExiste = preencherSelectAssunto(selectTag, questoes, materia, ORDEM_MACROS, tagSelecionada);
    const ehTagLivre = tagSelecionada && questoes.some(q =>
        (!materia || q.materia === materia) &&
        (q.tags || []).some(t => String(t).toLowerCase() === tagSelecionada.toLowerCase()));
    if (tagSelecionada && !aindaExiste && !ehTagLivre) {
        tagSelecionada = "";
        atualizarChipTag(chipTag, tagSelecionada);
    }
}

export function definirTag(tag) {
    tagSelecionada = tag;
    atualizarChipTag(chipTag, tagSelecionada);
    if (selectTag && selectTag.value !== tag) selectTag.value = tag;
    aplicarFiltros();
}


// ==================== FIM ====================

// ---------- 6c. ORDEM DA LISTA ----------
// Primeiro o que vence hoje na revisão, depois as ainda não feitas (Iniciante primeiro),
// por último as já feitas.
// Sem matéria (ou assunto) escolhido, as matérias vêm MISTURADAS: alternar temas treina
// a reconhecer o tipo de questão, como na prova (interleaving). A mistura muda uma vez
// por dia, para a lista não pular de lugar a cada filtro ou busca.
function posicaoDoDia(id) {
    let hash = 2166136261; // FNV-1a
    const texto = `${diaLocal()}|${id}`;
    for (let i = 0; i < texto.length; i++) {
        hash ^= texto.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

export function ordenarParaEstudo(lista) {
    const hoje = diaLocal();
    const misturar = !(selectMateria && selectMateria.value) && !tagSelecionada;
    const grupo = (q) => {
        const h = historico[String(q.id)];
        if (venceHoje(h, hoje) && naFila(q.id)) return 0;
        if (!h || !h.tentativas) return 1;
        return descansa(h, hoje) ? 3 : 2; // Dominadas e acertos recentes com certeza vão para o fim
    };
    // Entre as ainda não feitas, o nível mais básico vem antes: Iniciante → Intermediário →
    // prova. Um iniciante não cai mais numa questão do BACEN na 1ª tela; quem quer prova
    // escolhe "Avançado" no filtro de nível. Dentro de cada nível, as matérias seguem misturadas.
    // Quem disse nas boas-vindas que já trabalha na área vê todos os níveis misturados.
    const porNivel = !(obterPerfilAtivo() && obterPerfilAtivo().experiencia === 'trabalho');
    const nivelDe = (q) => porNivel ? (Number(q.nivel) || 3) : 0;
    const chaves = new Map(lista.map(q => {
        const g = grupo(q);
        return [q, [g, g === 1 ? nivelDe(q) : 0, misturar ? posicaoDoDia(String(q.id)) : 0]];
    }));
    // sort estável: com uma matéria escolhida, cada grupo mantém a ordem do banco (em bloco)
    return [...lista].sort((a, b) => {
        const ka = chaves.get(a), kb = chaves.get(b);
        return (ka[0] - kb[0]) || (ka[1] - kb[1]) || (ka[2] - kb[2]);
    });
}

export function aplicarFiltros() {
    listaEspecial = false;
    // Trocar filtro, limpar filtros etc. redesenha a lista: o simulado em curso não sobrevive a isso.
    // Antes ele continuava "ativo" por trás (cronômetro correndo, respostas sumindo).
    if (simulado) {
        if (!simulado.finalizado) showToast("Simulado encerrado sem correção.", "alerta");
        encerrarProva();
    }
    const filtradas = ordenarParaEstudo(filtrarQuestoes());
    // Modo Foco (U1) ativo: a lista nova vira a fila do foco, sem sair dele
    if (foco) {
        atualizarListaFoco(filtradas);
    } else {
        const mensagem = algumFiltroAtivo()
            ? "Nenhuma questão com esses filtros."
            : "Nenhuma questão encontrada.";
        renderizarQuestoes(container, filtradas, historico, mensagem, { paginar: true });
        // Estado vazio que ensina: diz o próximo passo em vez de só "nada aqui"
        if (!filtradas.length && algumFiltroAtivo()) {
            const aviso = container.querySelector(".aviso-vazio");
            if (aviso) aviso.insertAdjacentHTML("beforeend",
                ` <button type="button" class="btn-link btn-limpar-vazio">Limpar filtros</button>`);
        }
    }
    atualizarPlacar(historico, questoes);
    atualizarBadgeFiltros();
    atualizarTituloDaBarra(filtradas);
    sincronizarFiltrosRapidos();
    marcarMateriaAtiva(selectMateria ? selectMateria.value : '');
    if (!foco) colocarCartaoHoje();
    desenharFaixaBloco();
}

// ==================== INÍCIO: 6c. BARRA DE CIMA (título, contagem e filtros rápidos) ====================
// Linha 1 diz onde você está ("Banco de Dados & Dados · 92 questões · 33 respondidas").
// Linha 2 tem nível e situação como botões. Eles não guardam estado: só mexem nos campos
// (selectNivel, selectStatus, checkFavoritas) e o resto do app continua lendo esses campos.
const LETRA_NIVEL_BARRA = { "1": "I", "2": "M", "3": "A", "4": "E" };
const STATUS_RAPIDOS = [
    { valor: "", texto: "Todas" },
    { valor: "nao-respondida", texto: "Não respondidas" },
    { valor: "acertei", texto: "Acertei" },
    { valor: "errei", texto: "Errei" }
];
const chipsNivel = document.getElementById("chips-nivel");
const chipsStatus = document.getElementById("chips-status");

function atualizarTituloDaBarra(filtradas) {
    const titulo = document.getElementById("barra-titulo");
    const contagem = document.getElementById("barra-contagem");
    if (!titulo || !contagem) return;
    titulo.textContent = (selectMateria && selectMateria.value) || "Todas as matérias";
    const respondidas = filtradas.filter(q => {
        const h = historico[String(q.id)];
        return h && Number(h.tentativas) > 0;
    }).length;
    const n = filtradas.length;
    contagem.textContent = `${n} ${n === 1 ? "questão" : "questões"} no banco · ${respondidas} já ${respondidas === 1 ? "respondida" : "respondidas"}`; // v246: deixa claro que são questões diferentes
}

function criarChip(classe, html, ativo, dados) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `chip-filtro ${classe}`;
    b.innerHTML = html;
    b.setAttribute("aria-pressed", String(ativo));
    if (dados.favoritas) { b.title = "Só favoritas"; b.setAttribute("aria-label", "Só favoritas"); }
    Object.entries(dados).forEach(([k, v]) => { b.dataset[k] = v; });
    return b;
}

// Nível e situação são botões que "rolam": cada toque passa para a próxima opção e volta ao começo.
// Aparece uma opção de cada vez (a barra fica enxuta); o campo escondido continua sendo a fonte.
function textoLimpo(o) { return o.textContent.replace(/^[^\p{L}]+/u, "").replace(/\s*\(\d+\)\s*$/, "").trim(); }

function sincronizarFiltrosRapidos() {
    // Nível: Todos os níveis → Iniciante → Intermediário → ... (some se houver um só)
    if (chipsNivel && selectNivel) {
        const niveis = [...selectNivel.options].filter(o => o.value);
        chipsNivel.hidden = niveis.length < 2;
        if (!chipsNivel.firstElementChild) {
            chipsNivel.replaceChildren(criarChip("chip-ciclo", "", false, { ciclo: "nivel" }));
        }
        const b = chipsNivel.firstElementChild;
        const atual = niveis.find(o => o.value === selectNivel.value);
        b.className = `chip-filtro chip-ciclo${atual ? ` nv-chip-btn nv-${atual.value}` : ""}`;
        b.innerHTML = atual
            ? `<b class="nv-letra nv-${atual.value}">${LETRA_NIVEL_BARRA[atual.value] || atual.value}</b>${esc(textoLimpo(atual))}<i class="ciclo-seta" aria-hidden="true">${icone("ciclo")}</i>`
            : `${icone("niveis")}Todos os níveis<i class="ciclo-seta" aria-hidden="true">${icone("ciclo")}</i>`;
        b.setAttribute("aria-pressed", String(Boolean(atual)));
        b.setAttribute("aria-label", `Nível: ${atual ? textoLimpo(atual) : "todos"}. Toque para trocar.`);
    }
    // Situação: Todas → Não respondidas → Acertei → Errei, e Favoritas à parte
    if (chipsStatus && selectStatus) {
        if (!chipsStatus.children.length) {
            chipsStatus.replaceChildren(
                criarChip("chip-status chip-ciclo", "", false, { ciclo: "status" }),
                criarChip("chip-status chip-favoritas", icone("estrela", "ic-amarelo"), false, { favoritas: "1" })
            );
        }
        const b = chipsStatus.querySelector("[data-ciclo]");
        const st = STATUS_RAPIDOS.find(x => x.valor === selectStatus.value) || STATUS_RAPIDOS[0];
        b.innerHTML = `${esc(st.valor ? st.texto : "Todas")}<i class="ciclo-seta" aria-hidden="true">${icone("ciclo")}</i>`;
        b.setAttribute("aria-pressed", String(Boolean(st.valor)));
        b.setAttribute("aria-label", `Situação: ${st.texto}. Toque para trocar.`);
        const fav = chipsStatus.querySelector("[data-favoritas]");
        if (fav) fav.setAttribute("aria-pressed", String(Boolean(checkFavoritas && checkFavoritas.checked)));
    }
}

if (chipsNivel && selectNivel) {
    chipsNivel.addEventListener("click", (e) => {
        if (!e.target.closest(".chip-filtro[data-ciclo]")) return;
        const valores = ["", ...[...selectNivel.options].filter(o => o.value).map(o => o.value)];
        const i = valores.indexOf(selectNivel.value);
        selectNivel.value = valores[(i + 1) % valores.length];
        selectNivel.dispatchEvent(new Event("change"));
    });
}
if (chipsStatus && selectStatus) {
    chipsStatus.addEventListener("click", (e) => {
        const b = e.target.closest(".chip-filtro");
        if (!b) return;
        if (b.dataset.favoritas) {
            if (checkFavoritas) { checkFavoritas.checked = !checkFavoritas.checked; checkFavoritas.dispatchEvent(new Event("change")); }
            return;
        }
        const i = STATUS_RAPIDOS.findIndex(x => x.valor === selectStatus.value);
        selectStatus.value = STATUS_RAPIDOS[(i + 1) % STATUS_RAPIDOS.length].valor;
        selectStatus.dispatchEvent(new Event("change"));
    });
}

// Barra fixa de filtros (celular): some ao rolar para baixo, volta ao rolar para cima.
(function barraFixaQueSome() {
    const barra = document.getElementById("barra-fixa");
    const rolagem = document.querySelector(".main-content");
    const topo = document.querySelector(".top-bar-mobile");
    if (!barra || !rolagem || !topo) return;
    const celular = window.matchMedia("(max-width: 768px)");
    let ultimo = 0;
    const ajustar = () => barra.style.setProperty("--topo-fixo", `${topo.offsetHeight}px`);
    ajustar();
    window.addEventListener("resize", ajustar);
    rolagem.addEventListener("scroll", () => {
        if (!celular.matches) { barra.classList.remove("recolhida"); return; }
        const y = rolagem.scrollTop;
        const dy = y - ultimo;
        if (Math.abs(dy) < 8) return;
        ultimo = y;
        const digitando = barra.contains(document.activeElement) && document.activeElement.matches("input");
        if (dy > 0 && y > 120 && !digitando) barra.classList.add("recolhida");
        else if (dy < 0 || y <= 120) barra.classList.remove("recolhida");
    }, { passive: true });
})();

// Tecla / abre a busca (fora do Modo Foco e sem estar digitando em outro campo)
document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || foco) return;
    if (e.target.closest && e.target.closest("textarea, select, input, [contenteditable='true']")) return;
    if (document.querySelector(".modal-overlay.visible, .modal.visible")) return;
    if (!inputBusca) return;
    e.preventDefault();
    inputBusca.focus();
    inputBusca.select();
});

const btnAprenderBarra = document.getElementById("btn-aprender-barra");
if (btnAprenderBarra) btnAprenderBarra.addEventListener("click", () => {
    if (!usuarioAtual) { mostrarEntradaVisitante(); return; }
    abrirEscolhaAprender();
});
// ==================== FIM: 6c. BARRA DE CIMA ====================

function algumFiltroAtivo() {
    return Boolean((selectBanca && selectBanca.value) || (selectMateria && selectMateria.value) ||
        tagSelecionada || (selectAno && selectAno.value) || (selectNivel && selectNivel.value) ||
        (selectStatus && selectStatus.value) || (checkFavoritas && checkFavoritas.checked) ||
        (inputBusca && inputBusca.value.trim()));
}

// ---------- 6a-1. REVISAR HOJE, SÓ DE UMA MATÉRIA ----------
// Mesma regra do botão "para revisar" (só o que vence hoje, questão em branco), limitada à matéria.
// As atrasadas vêm primeiro: a ordenação é pela data em que a revisão venceu.
function revisarHojeDaMateria(materia) {
    encerrarProva();
    const hoje = diaLocal();
    const paraHoje = questoes
        .filter(q => (q.materia || "Geral") === materia && naFila(q.id) && venceHoje(historico[String(q.id)], hoje))
        .sort((a, b) => historico[String(a.id)].revisaoEm.localeCompare(historico[String(b.id)].revisaoEm));
    if (paraHoje.length === 0) {
        showToast(`Nada para revisar hoje em ${materia}.`, "info", 4000);
        return;
    }
    if (foco) entrarFoco(paraHoje, { silencioso: true });
    else { listaEspecial = true; renderizarQuestoes(container, paraHoje, historico, "", { restaurarRespostas: false }); }
    const atrasadas = paraHoje.filter(q => historico[String(q.id)].revisaoEm < hoje).length;
    showToast(`${materia}: ${paraHoje.length} para revisar hoje${atrasadas ? ` (${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}, primeiro)` : ''}. Responda sem olhar o gabarito.`, "info");
    const mainContent = document.querySelector(".main-content");
    if (mainContent) mainContent.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- 6a. TOCAR NUMA MATÉRIA DO PAINEL DE DESEMPENHO = TREINAR ELA ----------
const dashboardMaterias = document.getElementById("dashboard-materias");
if (dashboardMaterias) {
    dashboardMaterias.addEventListener("click", (e) => {
        // Número amarelo (ou aviso "para revisar hoje"): revisão do dia só desta matéria
        const revisao = e.target.closest("[data-revisar-materia]");
        if (revisao) {
            revisarHojeDaMateria(revisao.dataset.revisarMateria);
            return;
        }
        // v191: o quadradinho "Geral" só abre o resumo (não filtra nenhuma matéria)
        if (e.target.closest(".materia-tile[data-geral]")) { alternarDetalheGeral(); return; }
        const item = e.target.closest(".materia-tile[data-materia]");
        if (!item || !selectMateria) return;
        const materia = item.dataset.materia;
        // Só filtra se a matéria existir no filtro (questões de outra lista não têm opção)
        if (![...selectMateria.options].some(opt => opt.value === materia)) return;
        encerrarProva();
        // Tocar de novo na matéria já ativa volta para todas as matérias
        const jaAtiva = selectMateria.value === materia;
        selectMateria.value = jaAtiva ? "" : materia;
        atualizarSelectAssunto();
        aplicarFiltros();
        const mainContent = document.querySelector(".main-content");
        if (mainContent) mainContent.scrollTo({ top: 0, behavior: "smooth" });
    });
}

// ---------- 6b. PAINÉIS DO TOPO (Filtros / Simulado) ----------
// Só um painel aberto por vez; tocar no mesmo botão fecha.
const paineisTopo = []; // o painel do simulado virou a página js/simulado-tela.js (os campos dele seguem escondidos e valendo)

function alternarPainel(alvo, abrir) {
    paineisTopo.forEach(p => {
        const deveAbrir = p === alvo && (abrir ?? p.painel.hidden);
        p.painel.hidden = !deveAbrir;
        p.botao.setAttribute("aria-expanded", String(deveAbrir));
    });
}

export function fecharPaineis() {
    alternarPainel(null, false);
}

paineisTopo.forEach(p => p.botao.addEventListener("click", () => alternarPainel(p)));

// ---------- Simulado em página inteira ----------
let modeloSimulado = null; // padrão da prova escolhido na tela do simulado (vale para o próximo sorteio)
function abrirTelaSimulado() {
    abrirSimulado({
        disponiveis: () => filtrarQuestoes().length,
        modelo: (() => { const m = modeloDoConcurso(trilhaAtual()); return m ? { nome: m.nome, quotas: (n) => quotasDoModelo(m, n) } : null; })(),
        aoFiltros: () => abrirFiltros({
            selects: { concurso: selectConcurso, materia: selectMateria, banca: selectBanca, ano: selectAno, tag: selectTag },
            contagem: () => ((document.getElementById("barra-contagem") || {}).textContent || "").split(" · ")[0],
            aoLimpar: () => { const b = document.getElementById("btn-todas"); if (b) b.click(); },
            aoFechar: () => setTimeout(abrirTelaSimulado, 200)
        }),
        aoComecar: (d) => {
            const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
            const marca = (id, v) => { const e = document.getElementById(id); if (e) e.checked = v; };
            modeloSimulado = d.modelo ? modeloDoConcurso(trilhaAtual()) : null;
            set("qtd-simulado", d.qtd);
            set("tempo-simulado", d.tempo || "");
            marca("check-equilibrar", d.equilibrar);
            marca("check-novas", d.somenteNovas);
            marca("check-priorizar-erros", d.priorizarErros);
            const b = document.getElementById("btn-simulado");
            if (b) b.click();
        },
        // Receita da sala de aula (Fase 2, v171): a prévia sorteia de verdade; o começo sorteia de novo
        dados: () => ({ questoes, historico }),
        // v294: questões de prova real (guardadas; só as de assunto estudado)
        provasReais: () => {
            const v = lerEstudados(), aprendidos = lerAprendidos();
            return { provas: questoesProva, treino: questoes, historico, estudado: (m, a) => ehEstudado(m, a, { v, aprendidos }), dia: diaLocal() };
        },
        aoProvaReal: (ids, titulo) => {
            const lista = ids.map((id) => porId.get(String(id))).filter(Boolean);
            if (!lista.length) return showToast('As questões de prova não estão no banco carregado. Tente de novo com internet.', 'alerta');
            entrarFoco(lista, { silencioso: true, titulo });
            showToast(`${titulo}: ${lista.length} ${lista.length === 1 ? 'questão' : 'questões'} no formato da prova. Esc para sair.`, 'info', 3500);
        },
        prepararReceita: (texto) => {
            const receita = casarReceita(lerReceita(texto), catalogoDe(questoes));
            return { receita, montagem: montarPelaReceita(questoes, receita, historico) };
        },
        aoComecarReceita: (receita, minutos, montagem) => {
            // v177: a prova usa o sorteio mostrado na prévia (antes sorteava de novo e o total podia mudar)
            const { questoes: lista } = (montagem && montagem.questoes && montagem.questoes.length) ? montagem : montarPelaReceita(questoes, receita, historico);
            iniciarSimuladoCom(lista, minutos, receita.nome ? `Simulado · ${receita.nome}` : "Simulado");
        },
        carregarHistorico: async () => {
            const locais = lerSimuladosLocais();
            const nuvem = usuarioAtual ? await listarSimuladosNuvem() : null;
            // O que só existe no aparelho (feito sem internet) sobe agora
            if (nuvem) {
                const ids = new Set(nuvem.map(r => r.id));
                locais.filter(r => !ids.has(r.id)).forEach(r => salvarSimuladoNuvem(r));
            }
            return mesclarSimulados(locais, nuvem);
        }
    });
}
const btnPainelSimulado = document.getElementById("btn-painel-simulado");
if (btnPainelSimulado) btnPainelSimulado.addEventListener("click", () => {
    if (!usuarioAtual) { mostrarEntradaVisitante(); return; }
    abrirTelaSimulado();
});

// Ao finalizar: guarda no aparelho e na nuvem e abre a página do resultado
document.addEventListener("focopro:simulado-finalizado", (e) => {
    const d = e.detail;
    if (!d || !d.total) return;
    const anteriores = mesclarSimulados(lerSimuladosLocais(), homeSimulados || []);   // v285: os do outro aparelho contam na regra do simulado
    const reg = { id: novoId(), em: new Date().toISOString(), total: d.total, acertos: d.acertos, brancos: d.brancos,
        segundos: d.segundos, porTempo: d.porTempo, concurso: trilhaAtual(), porMateria: d.porMateria, certoErrado: d.certoErrado };
    guardarSimuladoLocal(reg);
    if (homeSimulados) homeSimulados = mesclarSimulados([reg], homeSimulados);
    limparProvaGuardada();
    if (usuarioAtual) salvarSimuladoNuvem(reg);
    // v287: erros em assunto ainda não estudado ficam guardados (a tela do resultado avisa)
    const guardadosSim = (d.erradas || []).filter(id => { const q = porId.get(String(id)); return q && !ehEstudado(q.materia, q.assunto); }).length;
    abrirResultado(d, anteriores, {
        guardados: guardadosSim,
        aoRefazer: (ids) => {
            const lista = ids.map(id => porId.get(String(id))).filter(Boolean);
            encerrarProva();
            entrarFoco(lista, { silencioso: true, titulo: "Simulado: o que errei" });
        },
        aoCaderno: () => { const i = document.querySelector('.menu-item[data-acao="caderno"]'); if (i) i.click(); },
        aoNovo: abrirTelaSimulado
    });
});

// "Filtros": abre a tela de js/filtros-tela.js. Os <select> do painel antigo seguem escondidos e valendo.
const btnPainelFiltros = document.getElementById("btn-painel-filtros");
if (btnPainelFiltros) btnPainelFiltros.addEventListener("click", () => {
    fecharPaineis();
    abrirFiltros({
        selects: { concurso: selectConcurso, materia: selectMateria, banca: selectBanca, ano: selectAno, tag: selectTag },
        contagem: () => ((document.getElementById("barra-contagem") || {}).textContent || "").split(" · ")[0],
        aoLimpar: () => { const b = document.getElementById("btn-todas"); if (b) b.click(); }
    });
});

// Número no botão "Mais filtros" = quantos filtros do painel (matéria, banca, assunto, ano) estão ativos
function atualizarBadgeFiltros() {
    const badge = document.getElementById("badge-filtros");
    if (!badge) return;
    const ativos = [
        selectMateria && selectMateria.value,
        selectBanca && selectBanca.value,
        tagSelecionada,
        selectAno && selectAno.value
    ].filter(Boolean).length;
    badge.textContent = ativos;
    badge.hidden = ativos === 0;
}
// ---------- 7. LÓGICA DE RESPOSTA E PONTUAÇÃO ----------
export async function responder(card, botao) {
    if (!card) return;
    if (simulado && simulado.finalizado) return;
    if (!simulado && card.dataset.respondida === "1") return;

    const idChave = String(card.dataset.id);
    const q = porId.get(idChave);
    if (!q) return;

    const radioSelecionado = card.querySelector(".radio-opcao:checked");
    if (!radioSelecionado) {
        showToast("Selecione uma alternativa antes de responder!", "alerta");
        return;
    }

    const letraEscolhida = radioSelecionado.value;
    // Qual botão foi tocado: "Tenho certeza" ou "Na dúvida"
    const confianca = (botao && botao.dataset.confianca === 'duvida') ? 'duvida' : 'certeza';

    // 1. MODO SIMULADO: registra sem revelar o gabarito (a correção roda ao finalizar — simulado.js)
    if (simulado) {
        simulado.respostas[idChave] = letraEscolhida;
        if (q.id) simulado.respostas[q.id] = letraEscolhida;
        if (!simulado.confiancas) simulado.confiancas = {};
        // Trocar só a alternativa mantém a confiança já escolhida
        if (botao) simulado.confiancas[idChave] = confianca;
        guardarProva();

        card.querySelectorAll(".opcao-item").forEach(op => op.classList.remove("selecionada"));
        const labelPai = radioSelecionado.closest(".opcao-item");
        if (labelPai) labelPai.classList.add("selecionada");

        const fbContainer = card.querySelector(".feedback-container");
        if (fbContainer) {
            fbContainer.classList.remove("oculta", "correto", "incorreto");
            fbContainer.classList.add("neutro");
            fbContainer.style.display = "block";
            const gabaritoDiv = fbContainer.querySelector(".gabarito-resposta");
            if (gabaritoDiv) {
                const marcaTxt = simulado.confiancas[idChave] === 'duvida' ? ' na dúvida' : simulado.confiancas[idChave] === 'certeza' ? ' com certeza' : ' sem marcação';
                gabaritoDiv.innerHTML = `<p class="cq-res-titulo">${icone("certo")}Alternativa (${esc(letraEscolhida)}) registrada${marcaTxt}</p><p class="cq-res-gab">${simulado.confiancas[idChave] ? 'Você pode alterar antes de finalizar.' : 'Toque em "Tenho certeza" ou "Na dúvida" para marcar. Sem marcação conta como dúvida.'}</p>`;
            }
        }
        if (!(foco && foco.simulado)) showToast(`Questão registrada: alternativa ${letraEscolhida}`, "info", 1800);
        return;
    }

    // 2. MODO ESTUDO / REVISÃO: corrige no servidor antes de revelar qualquer coisa (U9) —
    // o front não guarda mais o gabarito de uma questão que ainda não foi respondida.
    // Trava já (antes do await) pra um segundo clique ("Tenho certeza"/"Na dúvida") não
    // disparar duas correções em paralelo pro mesmo card.
    card.dataset.respondida = "1";
    if (botao) botao.disabled = true;

    let resultado;
    try {
        resultado = await corrigirResposta(q, letraEscolhida);
    } catch (erro) {
        console.warn("[FocoPro] Não foi possível corrigir a resposta agora:", erro.message);
        showToast(erro.semGabarito
            ? "Esta questão está sem gabarito cadastrado. Avise o administrador."
            : "Não foi possível corrigir agora. Confira a internet e tente de novo.", "erro");
        card.dataset.respondida = ""; // libera pra tentar de novo
        if (botao) botao.disabled = false;
        return;
    }
    const { acertou, gabarito: gabaritoOficial } = resultado;
    q.gabarito = gabaritoOficial; // fica em memória: revelar() e qualquer novo render usam isto

    // 3. ATUALIZAÇÃO DO HISTÓRICO LOCAL IMEDIATA (Garante persistência no F5)
    // A regra de revisão espaçada (agenda, status) fica toda em js/revisao.js
    if (!historico[idChave]) historico[idChave] = novoRegistro();
    const h = historico[idChave];
    const agoraResp = Date.now();
    const tipoResp = tipoPeloHistorico(h, agoraResp); // medidas do Protocolo: inédita / retenção (antes de aplicar)
    aplicarResposta(h, { acertou, confianca, momento: agoraResp, letra: letraEscolhida });
    h.materia = q.materia || 'Geral';
    if (ehDeProva(q) && !questoes.includes(q)) questoes.push(q);   // v294: respondida, sai da reserva
    h.gabaritoRevelado = gabaritoOficial; // sobrevive ao F5 e viaja pra nuvem (U9)

    salvarHistorico(historico);
    registrarDiaDeEstudo();
    registrarRespostaNoRetrato({ materia: h.materia, assunto: q.assunto || null, acertou, confianca, tipo: tipoResp }, agoraResp); // retrato diário (IA analista)
    agendarRetrato();

    // 4. REVELAR O GABARITO NA TELA E ATUALIZAR PLACAR
    revelar(card, q, letraEscolhida, { confianca, temIA: () => Boolean(usuarioAtual) });
    vibrarResposta(acertou);
    if (!acertou) {
        // Protocolo FocoPro, Regra 1: o erro vira um chamado; a causa refaz a agenda da questão
        mostrarChamado(card, idChave, confianca, () => {
            aplicarCausas({ [idChave]: historico[idChave] });
            salvarHistorico(historico);
            const st = classificarStatus(idChave, historico);
            const bd = card.querySelector(".badge");
            if (bd && st) { bd.className = `badge ${st.classe}`; bd.innerText = st.texto; }
        });
        oferecerQuestaoIrma(card, q);
    }

    const status = classificarStatus(idChave, historico);
    const badge = card.querySelector(".badge");
    if (badge && status) {
        badge.className = `badge ${status.classe}`;
        badge.innerText = status.texto;
    }

    const elemTentativas = card.querySelector(".tentativas");
    if (elemTentativas) {
        elemTentativas.innerText = `Tentativas: ${h.tentativas}`;
        elemTentativas.hidden = false;
    }

    atualizarPlacar(historico, questoes);
    reagirAPrimeirosPassos({ acertou, confianca });

    // 5. PERSISTÊNCIA NO SUPABASE EM SEGUNDO PLANO
    salvarRespostaNoHistorico({
        questaoId: idChave,
        materia: q.materia || q.disciplina || 'Geral',
        banca: q.banca || 'Não informada',
        acertou: acertou,
        respostaEscolhida: letraEscolhida,
        momento: h.ultimaData,
        confianca,
        gabarito: gabaritoOficial
    });
}

// ---------- 7b. QUESTÃO-IRMÃ: depois de um erro, outra do mesmo assunto ----------
// Corrigir o conceito logo após o erro, numa questão diferente (transferência), antes que a
// ideia errada se fixe. Critério principal (U11): o assunto padronizado bater; as tags livres
// continuam como reforço, pra distinguir dentro do mesmo assunto (ex.: "pegadinha").
const irmasJaMostradas = new Set();

function escolherQuestaoIrma(q) {
    const assuntoQ = String(q.assunto || "").trim().toLowerCase();
    const tagsQ = (q.tags || []).map(t => String(t).trim().toLowerCase()).filter(Boolean);
    let melhor = null;
    let melhorPontos = 3; // precisa de mais que 1 tag solta em comum (ex.: "pegadinha")

    questoes.forEach(o => {
        const idO = String(o.id);
        if (idO === String(q.id) || irmasJaMostradas.has(idO)) return;
        const tagsO = (o.tags || []).map(t => String(t).trim().toLowerCase());
        let pontos = 0;
        if (assuntoQ && String(o.assunto || "").trim().toLowerCase() === assuntoQ) pontos += 10;
        if (tagsQ[0] && tagsO.includes(tagsQ[0])) pontos += 5;
        pontos += tagsO.filter(t => tagsQ.includes(t)).length * 2;
        if (o.materia === q.materia) pontos += 1;
        const h = historico[idO];
        if (!h || !h.tentativas) pontos += 2;          // prefere inédita
        else if (h.status === 'dominada') pontos -= 2; // e evita a que você já domina
        if (pontos > melhorPontos) {
            melhor = o;
            melhorPontos = pontos;
        }
    });
    return melhor;
}

function oferecerQuestaoIrma(card, q) {
    if (simulado || !escolherQuestaoIrma(q)) return;
    const fb = card.querySelector(".feedback-container");
    if (!fb || fb.querySelector(".acoes-irma")) return;
    fb.insertAdjacentHTML("beforeend",
        `<div class="acoes-irma"><button type="button" class="btn-irma">${icone("refazer")}Outra do mesmo assunto</button></div>`);
}

function mostrarQuestaoIrma(card) {
    const q = porId.get(String(card.dataset.id));
    const irma = q ? escolherQuestaoIrma(q) : null;
    const botao = card.querySelector(".btn-irma");
    if (!irma) {
        if (botao) botao.closest(".acoes-irma").remove();
        showToast("Não há outra questão desse assunto no banco.", "info");
        return;
    }
    irmasJaMostradas.add(String(irma.id));

    // Modo Foco: a irmã vira a próxima da fila (não cabe "logo abaixo" com uma questão por vez)
    if (foco) {
        if (botao) {
            botao.disabled = true;
            botao.textContent = "→ É a próxima";
        }
        colocarIrmaNoFoco(irma);
        return;
    }

    // Desenha a irmã em branco e coloca logo abaixo (se ela já estava na lista, sai de lá)
    const temp = document.createElement("div");
    renderizarQuestoes(temp, [irma], historico, "", { restaurarRespostas: false });
    const novoCard = temp.firstElementChild;
    if (!novoCard) return;
    novoCard.classList.add("card-irma");
    container.querySelectorAll(`.card-questao[data-id="${CSS.escape(String(irma.id))}"]`).forEach(c => c.remove());
    card.after(novoCard);

    if (botao) {
        botao.disabled = true;
        botao.textContent = "↓ Logo abaixo";
    }
    novoCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

if (container) {
    container.addEventListener("click", (e) => {
        const botao = e.target.closest(".btn-irma");
        if (!botao || botao.disabled) return;
        const card = botao.closest(".card-questao");
        if (card) mostrarQuestaoIrma(card);
    });
}

function destravarCardParaRefazer(card) {
    if (!card) return;
    delete card.dataset.respondida;

    card.querySelectorAll(".opcao-item").forEach(label => {
        label.classList.remove("selecionada", "correta", "incorreta", "desabilitada");
        const radio = label.querySelector(".radio-opcao");
        if (radio) {
            radio.disabled = false;
            radio.checked = false;
        }
    });

    card.querySelectorAll(".btn-responder").forEach(btn => {
        btn.disabled = false;
        btn.hidden = false;
        btn.innerHTML = btn.dataset.confianca === 'duvida' ? `${icone("duvida")}Na dúvida` : `${icone("certo")}Tenho certeza`;
    });
    card.classList.remove("resp-certa", "resp-errada");
    card.querySelectorAll(".opcao-marca").forEach(m => { m.textContent = ""; });
    const irma = card.querySelector(".acoes-irma");
    if (irma) irma.remove();

    const btnRefazer = card.querySelector(".btn-refazer");
    if (btnRefazer) {
        btnRefazer.hidden = true;
    }

    const fbContainer = card.querySelector(".feedback-container");
    if (fbContainer) {
        fbContainer.classList.add("oculta");
        fbContainer.classList.remove("correto", "incorreto", "neutro");
        fbContainer.style.display = "";
    }
}

// ---------- 8. EXPORTAÇÃO DO HISTÓRICO (LGPD) ----------
function exportarHistorico() {
    const blob = new Blob([JSON.stringify(historico, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `focopro-historico-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Download do histórico iniciado!", "sucesso");
}

async function baixarBackupDoBanco() {
    if (!ehAdministrador()) return;
    btnBackupBanco.disabled = true;
    showToast("Gerando o backup... pode levar alguns segundos.", "info");
    try {
        const backup = await exportarBackupDoBanco();
        backup.laboratorio = lerProgressoLab(); // v235: progresso do Laboratório deste aparelho (auditoria L1)
        const t = backup.tabelas;
        const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `focopro-backup-banco-e-dados-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        const d = backup.dados_aluno || {};
        const resumo = `${t.questoes.length} questões, ${t.questoes_gabarito.length} gabaritos, ${t.reportes_questao.length} reportes; seus dados: ${(d.historico_respostas || []).length} respostas, ${(d.simulados || []).length} simulados, ${(d.aprendidos || []).length} aprendidos`;
        showToast(backup.avisos.length ? `Backup baixado com avisos: ${backup.avisos.join("; ")}` : `Backup baixado: ${resumo}.`, backup.avisos.length ? "erro" : "sucesso");
    } catch (e) {
        showToast("Não foi possível gerar o backup agora.", "erro");
    } finally {
        btnBackupBanco.disabled = false;
    }
}
btnBackupBanco.addEventListener("click", baixarBackupDoBanco);

// ---------- 9. DELEGAÇÃO E ESCUTADORES DE EVENTOS ----------

if (container) {
    container.addEventListener("change", (e) => {
        if (e.target.classList.contains("radio-opcao") && simulado && !simulado.finalizado) {
            const card = e.target.closest(".card-questao");
            if (card) responder(card, null); // só a alternativa mudou; a confiança fica a que já era
        }
    });

    container.addEventListener("click", (e) => {
        const btnFavoritar = e.target.closest(".btn-favoritar");
        if (btnFavoritar) {
            const card = btnFavoritar.closest(".card-questao");
            if (!card) return;
            const qId = String(card.dataset.id);

            if (!historico[qId]) {
                historico[qId] = { acertos: 0, erros: 0, tentativas: 0, ultimaResposta: null, recentes: [], status: 'novo', anotacao: "" };
            }
            const novoFavorito = !historico[qId].favorito;
            const agoraFavorito = Date.now();
            historico[qId].favorito = novoFavorito;
            historico[qId].favoritoEm = agoraFavorito;
            salvarHistorico(historico);
            salvarFavoritoNaNuvem(qId, novoFavorito, agoraFavorito); // em segundo plano (U3)

            btnFavoritar.classList.toggle("ativo", historico[qId].favorito);
            const rotuloFav = historico[qId].favorito ? "Remover dos favoritos" : "Adicionar aos favoritos";
            btnFavoritar.title = rotuloFav;
            btnFavoritar.setAttribute("aria-label", rotuloFav);
            showToast(historico[qId].favorito ? "Questão adicionada aos favoritos." : "Questão removida dos favoritos.", "info", 1500);
                       return;
        }

        const btnResponder = e.target.closest(".btn-responder");
        if (btnResponder) {
            const card = btnResponder.closest(".card-questao");
            if (card) responder(card, btnResponder);
            return;
        }

        const btnRefazer = e.target.closest(".btn-refazer");
        if (btnRefazer) {
            const card = btnRefazer.closest(".card-questao");
            if (card) destravarCardParaRefazer(card);
            return;
        }

        // Cartão v153: "Entender meu erro com IA" dentro do bloco do resultado (mesmo limite e cache do Caderno)
        const btnIA = e.target.closest(".cq-btn-ia");
        if (btnIA && !btnIA.disabled) {
            const q = questoes.find(x => String(x.id) === String(btnIA.dataset.id));
            const caixa = btnIA.nextElementSibling;
            const letra = btnIA.dataset.letra;
            if (!q || !caixa) return;
            const guardada = explicacaoGuardada(q, letra);
            if (guardada) { caixa.textContent = guardada; caixa.hidden = !caixa.hidden; return; }
            btnIA.disabled = true;
            btnIA.innerHTML = `${icone("ia")}Pensando…`;
            pedirExplicacaoIA(String(q.id), letra).catch(() => ({ ok: false, message: "Sem conexão com a IA agora." })).then((r) => {
                btnIA.disabled = false;
                btnIA.innerHTML = `${icone("ia")}Entender meu erro com IA`;
                if (r && r.ok && r.explicacao) {
                    registrarExplicacaoIA(q, letra, r);
                    caixa.textContent = r.explicacao;
                } else {
                    caixa.textContent = (r && r.message) || "A explicação não veio agora. Tente de novo mais tarde.";
                }
                caixa.hidden = false;
            });
            return;
        }

       // >>>>>>>>>> INÍCIO BLOCO B: CLIQUE NO BOTÃO DE IA >>>>>>>>>>
        // --- BOTÃO: ENTENDER MEU ERRO COM IA ---
        // Laboratório SQL: o motor (~650 KB) só é baixado quando alguém abre
        const btnLab = e.target.closest(".btn-lab-sql");
        if (btnLab) {
            const card = btnLab.closest(".card-questao");
            const q = card ? porId.get(String(card.dataset.id)) : null;
            if (card && q) {
                import("./laboratorio-sql.js")
                    .then(m => m.alternarLaboratorio(card, q))
                    .catch(err => {
                        console.error("[FocoPro] Laboratório SQL não carregou:", err);
                        showToast("Não foi possível abrir o laboratório SQL. Confira a internet.", "erro");
                    });
            }
            return;
        }

// <<<<<<<<<< FIM BLOCO B <<<<<<<<<<

        const elemTag = e.target.closest(".tag-item");
        if (elemTag) {
            const tagTexto = elemTag.dataset.tag || elemTag.innerText.replace(/^#/, "").trim();
            if (tagTexto) definirTag(tagTexto);
            return;
        }

        const btnFinalizar = e.target.closest("#btn-finalizar-simulado, #btn-finalizar");
        if (btnFinalizar && simulado) {
            pararCronometro(displayCronometro);
            pedirFinalizarSimulado();
            return;
        }

        const btnToggleAnotacao = e.target.closest(".btn-anotacao-toggle");
        if (btnToggleAnotacao) {
            const card = btnToggleAnotacao.closest(".card-questao");
            const box = card ? card.querySelector(".box-anotacao") : null;
            if (box) box.hidden = !box.hidden;
            return;
        }

        const btnSalvarAnotacao = e.target.closest(".btn-salvar-anotacao");
        if (btnSalvarAnotacao) {
            const card = btnSalvarAnotacao.closest(".card-questao");
            if (!card) return;
            const qId = String(card.dataset.id);
            const inputAnot = card.querySelector(".input-anotacao");
            const texto = inputAnot ? inputAnot.value.trim() : "";

            if (!historico[qId]) {
                historico[qId] = { acertos: 0, erros: 0, tentativas: 0, ultimaResposta: null, recentes: [], status: 'novo' };
            }

            const agoraAnotacao = Date.now();
            historico[qId].anotacao = texto;
            historico[qId].anotacaoEm = agoraAnotacao;
            salvarHistorico(historico);
            salvarAnotacaoNaNuvem(qId, texto, agoraAnotacao); // em segundo plano (U3)
            atualizarPlacar(historico, questoes);
            showToast(texto ? "Anotação salva no seu Caderno de Erros!" : "Anotação removida.", "sucesso");

            const spanBtn = card.querySelector(".btn-anotacao-toggle span");
            if (spanBtn) {
                spanBtn.innerText = texto ? "Editar Anotação Pessoal" : "Adicionar Anotação Pessoal";
            }
            const toggle = card.querySelector(".btn-anotacao-toggle");
            if (toggle) toggle.classList.toggle("tem", Boolean(texto));
        }
    });
}
chipTag.addEventListener("click", e => {
    if (e.target.id === "btn-limpar-tag") definirTag("");
});

// ==================== INÍCIO: SUBSTITUIR OS 3 LISTENERS DE FILTRO ====================
// Busca espera a pausa na digitação (antes redesenhava a lista inteira a cada tecla)
let esperaBusca = null;
if (inputBusca) {
    inputBusca.addEventListener("input", () => {
        clearTimeout(esperaBusca);
        esperaBusca = setTimeout(aplicarFiltros, 250);
    });
}
// Concurso: só aparece quando o banco tem questões de mais de uma trilha.
const selectConcurso = document.getElementById("filtro-concurso");
function atualizarSelectConcurso(todas, trilha) {
    if (!selectConcurso) return;
    const comQuestoes = new Set(todas.flatMap(trilhasDe));
    [...selectConcurso.options].forEach(o => { o.hidden = o.disabled = !comQuestoes.has(o.value); });
    selectConcurso.value = trilha;
    selectConcurso.hidden = true; // a escolha agora fica no perfil (🎯 Meta diária e perfil)
}
if (selectConcurso) selectConcurso.addEventListener("change", () => {
    try { localStorage.setItem(CHAVE_TRILHA, selectConcurso.value); } catch (e) { /* fica só nesta sessão */ }
    // Troca de concurso: os filtros de matéria/banca/assunto da trilha anterior não valem mais.
    [selectMateria, selectBanca, selectTag].forEach(sel => { if (sel) sel.value = ""; });
    if (ultimaListaDaNuvem) carregarBancoDeQuestoes(Promise.resolve({ questoes: ultimaListaDaNuvem }));
});
if (selectBanca) selectBanca.addEventListener("change", aplicarFiltros);
if (selectMateria) selectMateria.addEventListener("change", () => { atualizarSelectAssunto(); aplicarFiltros(); });
if (selectAno) selectAno.addEventListener("change", aplicarFiltros);
if (selectNivel) selectNivel.addEventListener("change", aplicarFiltros);
if (selectStatus) selectStatus.addEventListener("change", aplicarFiltros);
if (checkFavoritas) checkFavoritas.addEventListener("change", aplicarFiltros);
if (selectTag) selectTag.addEventListener("change", () => definirTag(selectTag.value));


// ---------- 10. MODO SIMULADO ----------
const btnSimulado = document.getElementById("btn-simulado");
if (btnSimulado) {
    btnSimulado.addEventListener("click", () => {
        const inputQtd = document.getElementById("qtd-simulado");
        const inputTempo = document.getElementById("tempo-simulado");
        const qtd = parseInt(inputQtd ? inputQtd.value : 10) || 10;
        const tempo = parseInt(inputTempo ? inputTempo.value : 0) || 0;

        const checkEquilibrar = document.getElementById("check-equilibrar");
        const checkNovas = document.getElementById("check-novas");
        const checkPriorizarErros = document.getElementById("check-priorizar-erros");
        const opcoesSimulado = {
            equilibrar: checkEquilibrar ? checkEquilibrar.checked : false,
            somenteNovas: checkNovas ? checkNovas.checked : false,
            priorizarErros: checkPriorizarErros ? checkPriorizarErros.checked : false,
            modelo: modeloSimulado
        };
        modeloSimulado = null;

        const filtradas = filtrarQuestoes();
        pararCronometro(displayCronometro);
        if (foco) sairFoco({ silencioso: true });

        const sorteadas = sortearSimulado(filtradas, qtd, historico, opcoesSimulado);

        if (sorteadas.length === 0) {
            encerrarProva();
            renderizarQuestoes(container, [], historico);
            showToast(
                opcoesSimulado.somenteNovas
                    ? "Não há questões novas com esse filtro. Desmarque 'Só questões novas' ou mude o filtro."
                    : "Nenhuma questão encontrada com esse filtro.",
                "alerta"
            );
            return;
        }

        iniciarSimuladoCom(sorteadas, tempo, "Simulado");
    });
}

// ---------- Prova em andamento (v177) ----------
// A prova vivia só na memória: fechar o app, recarregar ou o sistema descartar a aba perdia tudo.
// Agora cada resposta é guardada no aparelho; ao abrir, o app oferece "Continuar simulado".
const CHAVE_PROVA = "appEstudos_SimuladoEmAndamento";
export function guardarProva() {
    try {
        if (!simulado || simulado.finalizado || !foco || !foco.simulado) return;
        localStorage.setItem(CHAVE_PROVA, JSON.stringify({
            v: 1, usuario: usuarioAtual ? usuarioAtual.id : null,
            ids: simulado.ids, respostas: simulado.respostas, confiancas: simulado.confiancas || {},
            revisar: [...simulado.revisar], inicio: simulado.inicio, fimEm: simulado.fimEm || 0,
            titulo: foco.titulo || "Simulado", indice: foco.indice, salvoEm: Date.now()
        }));
    } catch (e) { /* sem espaço no aparelho: a prova segue, só não fica guardada */ }
}
function limparProvaGuardada() { try { localStorage.removeItem(CHAVE_PROVA); } catch (e) { /* nada */ } }
export function encerrarProva() { simulado = null; pararCronometro(displayCronometro); limparProvaGuardada(); }

async function oferecerContinuarProva() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(CHAVE_PROVA)); } catch (e) { g = null; }
    if (!g || g.v !== 1 || !Array.isArray(g.ids) || !g.ids.length) return;
    const lista = g.ids.map(id => porId.get(String(id))).filter(Boolean);
    const velha = !g.salvoEm || Date.now() - g.salvoEm > 12 * 3600 * 1000;
    const outraPessoa = g.usuario !== (usuarioAtual ? usuarioAtual.id : null);
    if (velha || outraPessoa || simulado || lista.length !== g.ids.length) { limparProvaGuardada(); return; }
    const respondidas = Object.keys(g.respostas || {}).filter(k => g.ids.map(String).includes(String(k))).length;
    const acabou = g.fimEm && Date.now() >= g.fimEm;
    const falta = g.fimEm && !acabou ? Math.ceil((g.fimEm - Date.now()) / 60000) : 0;
    const ok = await showConfirmModal({
        titulo: "Continuar o simulado?",
        mensagem: `Você deixou um simulado em andamento: ${respondidas} de ${lista.length} respondidas${acabou ? ". O tempo acabou enquanto o app estava fechado; ao continuar, ele é corrigido agora" : (falta ? `, faltam cerca de ${falta} min` : "")}.`,
        textoConfirmar: acabou ? "Corrigir agora" : "Continuar", textoCancelar: "Descartar", corPerigo: false
    });
    if (!ok) { limparProvaGuardada(); return; }
    simulado = { ids: g.ids, respostas: g.respostas || {}, confiancas: g.confiancas || {}, revisar: new Set(g.revisar || []), inicio: g.inicio || Date.now(), fimEm: g.fimEm || 0, finalizado: false };
    entrarFoco(lista, { titulo: g.titulo, simulado: true, silencioso: true });
    fecharPaineis();
    // Os cartões são novos: remarca a alternativa de cada questão já respondida
    lista.forEach((q) => {
        const letra = simulado.respostas[String(q.id)];
        if (!letra) return;
        const card = cardDoFoco(q);
        const r = card && card.querySelector(`.radio-opcao[value="${CSS.escape(String(letra))}"]`);
        if (r) { r.checked = true; const l = r.closest(".opcao-item"); if (l) l.classList.add("selecionada"); }
    });
    irPara(Math.max(0, Math.min(g.indice || 0, lista.length - 1)));
    if (acabou) { finalizarSimuladoAtual(true); return; }
    if (g.fimEm) iniciarCronometro(0, displayCronometro, () => finalizarSimuladoAtual(true), g.fimEm);
}

// Com a prova em andamento, tocar no menu, no logo, no ☰ ou numa matéria derrubava a prova em silêncio.
// Agora todo toque fora da prova pede a mesma confirmação do "Sair".
let _provaLiberada = false;
document.addEventListener("click", async (e) => {
    if (_provaLiberada) return;
    if (!(foco && foco.simulado && simulado && !simulado.finalizado)) return;
    const alvo = e.target && e.target.closest ? e.target.closest(".sidebar, .top-bar-mobile, .top-bar") : null;
    if (!alvo) return;
    const ativo = e.target.closest("a, button, label, select, input, [role='link'], .materia-tile, .menu-item");
    if (!ativo) return;
    e.preventDefault();
    e.stopPropagation();
    const ok = await showConfirmModal({
        titulo: "Sair do simulado?",
        mensagem: "Você tem um simulado em andamento. Se sair, as respostas não serão corrigidas nem contadas.",
        textoConfirmar: "Sair", textoCancelar: "Continuar", corPerigo: true
    });
    if (!ok) return;
    encerrarProva();
    sairFoco();
    _provaLiberada = true;
    try { ativo.click(); } finally { _provaLiberada = false; }
}, true);

// O simulado roda no Modo Foco em modo Prova: uma questão por vez, sem gabarito até finalizar
function iniciarSimuladoCom(sorteadas, tempo, titulo) {
    if (!sorteadas.length) { showToast("Nenhuma questão para o simulado.", "alerta"); return; }
    pararCronometro(displayCronometro);
    if (foco) sairFoco({ silencioso: true });
    simulado = { ids: sorteadas.map(q => q.id), respostas: {}, revisar: new Set(), inicio: Date.now(), finalizado: false, fimEm: tempo > 0 ? Date.now() + tempo * 60000 : 0 };
    entrarFoco(sorteadas, { titulo, simulado: true, silencioso: true });
    guardarProva();
    fecharPaineis();
    showToast(`Simulado iniciado com ${sorteadas.length} questões!`, "info");
    if (tempo > 0) {
        iniciarCronometro(tempo, displayCronometro, () => {
            finalizarSimuladoAtual(true);
        }, simulado.fimEm);
    }
}
// ==================== FIM ====================

// Limpar Filtros / Ver Todas
const btnTodas = document.getElementById("btn-todas");
if (btnTodas) {
    btnTodas.addEventListener("click", () => {
        if (selectBanca) selectBanca.value = "";
        if (selectMateria) selectMateria.value = "";
        if (selectAno) selectAno.value = "";
        if (selectNivel) selectNivel.value = "";
        if (selectStatus) selectStatus.value = "";
        if (checkFavoritas) checkFavoritas.checked = false;
        if (inputBusca) inputBusca.value = "";

        const inputQtd = document.getElementById("qtd-simulado");
        const inputTempo = document.getElementById("tempo-simulado");
        if (inputQtd) inputQtd.value = "";
        if (inputTempo) inputTempo.value = "";

        tagSelecionada = "";
        atualizarChipTag(chipTag, tagSelecionada);
        atualizarSelectAssunto();
        aplicarFiltros();
        showToast("Filtros limpos: exibindo todas as questões.", "info");
    });
}
// ==================== FIM ====================

// ---------- 11. MODO REVISÃO / CADERNO DE ERROS ----------
const btnModoRevisao = document.getElementById("btn-modo-revisao");
if (btnModoRevisao) {
    btnModoRevisao.addEventListener("click", () => {
        encerrarProva();

        // A fila do dia: até o teto, com uma amostra de cada assunto (ver revisao.js)
        const hoje = diaLocal();
        atualizarFilaDoDia(questoes, historico);
        const fila = filaDeHoje();
        const paraHoje = fila.restantes;

        if (paraHoje.length === 0) {
            const fora = Math.max(0, (fila.venciam || 0) - fila.total);
            let msg;
            if (fila.total > 0) {
                const mais = extrasDisponiveis(questoes, historico);
                msg = `Revisão de hoje concluída: ${fila.feitas} questão(ões).${mais ? ` Ainda há ${mais} vencidas: para fazer mais, abra o Meu dia e toque em "Revisar mais ${LOTE_EXTRA}".` : fora ? ` Outras ${fora} vencidas ficam para os próximos dias (teto de ${TETO_DIARIO} por dia).` : ''}`;
            } else {
                // Mostra quando é a próxima, para não parecer que a revisão sumiu
                const futuras = Object.values(historico).map(h => h && h.revisaoEm).filter(d => d && d > hoje).sort();
                msg = futuras.length
                    ? `Nada para revisar hoje. Próxima revisão em ${formatarDiaCurto(futuras[0])} (${futuras.filter(d => d === futuras[0]).length} questão(ões)).`
                    : "Nada para revisar. Questões que você errar ou acertar na dúvida aparecem aqui no dia certo.";
            }
            if (foco) sairFoco({ silencioso: true });
            renderizarQuestoes(container, [], historico, msg);
            showToast(msg, "info", 4000);
            return;
        }

        // No Modo Foco, a revisão do dia vira a fila do foco (uma por vez)
        if (foco) entrarFoco(paraHoje, { silencioso: true });
        else { listaEspecial = true; renderizarQuestoes(container, paraHoje, historico, "", { restaurarRespostas: false }); }
        const fora = Math.max(0, (fila.venciam || 0) - fila.total);
        showToast(`${paraHoje.length} para revisar hoje${fora ? ` (outras ${fora} ficam para os próximos dias)` : ''}. Responda sem olhar o gabarito.`, "info");
    });
}

// Apagar TUDO (nuvem + local) — irreversível, duas confirmações
btnApagarTudo.addEventListener("click", async () => {
    if (!usuarioAtual) {
        showToast("Faça login para apagar o histórico da nuvem.", "alerta");
        return;
    }

    const primeiraConfirmacao = await showConfirmModal({
        titulo: "Apagar TODO o histórico",
        mensagem: "Isso vai apagar seu progresso (acertos, erros, anotações) deste navegador E da nuvem, de forma definitiva — inclusive em outros dispositivos onde você estiver logado. Quer continuar?",
        textoConfirmar: "Continuar",
        textoCancelar: "Cancelar",
        corPerigo: true
    });
    if (!primeiraConfirmacao) return;

    const segundaConfirmacao = await showConfirmModal({
        titulo: "Tem certeza absoluta?",
        mensagem: "Essa ação é IRREVERSÍVEL. Todo o seu histórico de estudo será perdido para sempre, em todos os dispositivos. Confirma mesmo assim?",
        textoConfirmar: "Sim, apagar tudo",
        textoCancelar: "Cancelar",
        corPerigo: true
    });
    if (!segundaConfirmacao) return;

    try {
        await apagarHistoricoDoUsuario();
        await apagarFavoritosDoUsuario();
        limparFilaPendente();
        limparFilaFavoritosPendente();
        apagarCacheNuvem();
        localStorage.removeItem('appEstudos_Historico');
        apagarDiasDeEstudo();
        historico = {};
        atualizarPlacar(historico, questoes);
        aplicarFiltros();
        showToast("Histórico apagado da nuvem e deste navegador.", "alerta");
    } catch (erro) {
        console.error("Erro ao apagar histórico na nuvem:", erro);
        showToast("Não foi possível apagar o histórico na nuvem. Tente novamente.", "erro");
    }
});

// Backup (Exportar)
btnExportar.addEventListener("click", exportarHistorico);

// 12. MODO FOCO (U1): agora em js/modo-foco.js. Os escutadores são ligados aqui, no mesmo ponto de antes.
ligarEventosFoco();
ligarTecladoFoco();

// ============================================================
// 12. SISTEMA DE AUTENTICAÇÃO E MODAL
// ============================================================
const modalAuth = document.getElementById('modal-auth');
const formAuth = document.getElementById('form-auth');
const btnAuthAcao = document.getElementById('btn-auth-acao');
const btnAlternarAuth = document.getElementById('btn-alternar-auth');
const authTitulo = document.getElementById('auth-titulo');
const authSubtitulo = document.getElementById('auth-subtitulo');
const btnSubmitAuth = document.getElementById('btn-submit-auth');
const authTextoAlternar = document.getElementById('auth-texto-alternar');
const authAreaAlternar = document.getElementById('auth-area-alternar');
const campoAuthEmail = document.getElementById('campo-auth-email');
const campoAuthSenha = document.getElementById('campo-auth-senha');
const campoEsqueciLink = document.getElementById('campo-esqueci-link');
const btnEsqueciSenha = document.getElementById('btn-esqueci-senha');
const inputAuthEmail = document.getElementById('auth-email');
const inputAuthSenha = document.getElementById('auth-senha');
const userEmail = document.getElementById('user-email');
const userAvatar = document.getElementById('user-avatar');

// Modo atual do modal de autenticação: 'login' | 'cadastro' | 'esqueci' | 'nova-senha'
let modoAuth = 'login';

// De quem são os dados que estão na tela agora (null = visitante)
let idUsuarioCarregado = undefined;

// Ajusta título, textos e quais campos aparecem no modal de autenticação,
// de acordo com o modo. Centraliza aqui para não espalhar if/else pelos handlers.
function aplicarModoAuth(modo) {
    modoAuth = modo;

    switch (modo) {
        case 'cadastro':
            authTitulo.innerText = "Criar nova conta";
            authSubtitulo.innerText = "Você começa pelo nível Iniciante e o app guarda seu progresso.";
            btnSubmitAuth.innerText = "Cadastrar";
            authTextoAlternar.innerText = "Já tem uma conta?";
            btnAlternarAuth.innerText = "Fazer login";
            campoAuthEmail.style.display = '';
            campoAuthSenha.style.display = '';
            campoEsqueciLink.style.display = 'none';
            authAreaAlternar.style.display = '';
            inputAuthEmail.required = true;
            inputAuthSenha.required = true;
            break;
        case 'esqueci':
            authTitulo.innerText = "Recuperar senha";
            authSubtitulo.innerText = "Informe seu e-mail e enviaremos um link para redefinir a senha.";
            btnSubmitAuth.innerText = "Enviar link";
            authTextoAlternar.innerText = "Lembrou a senha?";
            btnAlternarAuth.innerText = "Fazer login";
            campoAuthEmail.style.display = '';
            campoAuthSenha.style.display = 'none';
            campoEsqueciLink.style.display = 'none';
            authAreaAlternar.style.display = '';
            inputAuthEmail.required = true;
            inputAuthSenha.required = false;
            break;
        case 'nova-senha':
            authTitulo.innerText = "Defina sua nova senha";
            authSubtitulo.innerText = "O link do e-mail confirmou quem você é. Escolha uma senha nova para continuar.";
            btnSubmitAuth.innerText = "Salvar nova senha";
            campoAuthEmail.style.display = 'none';
            campoAuthSenha.style.display = '';
            campoEsqueciLink.style.display = 'none';
            authAreaAlternar.style.display = 'none';
            inputAuthEmail.required = false;
            inputAuthSenha.required = true;
            break;
        default: // 'login'
            authTitulo.innerText = "Entrar no FocoPro";
            authSubtitulo.innerText = "Entre para continuar de onde parou.";
            btnSubmitAuth.innerText = "Entrar";
            authTextoAlternar.innerText = "Não tem uma conta?";
            btnAlternarAuth.innerText = "Criar conta";
            campoAuthEmail.style.display = '';
            campoAuthSenha.style.display = '';
            campoEsqueciLink.style.display = '';
            authAreaAlternar.style.display = '';
            inputAuthEmail.required = true;
            inputAuthSenha.required = true;
    }
}

// O Supabase dispara SIGNED_IN também quando a aba volta a ficar visível e quando renova o token.
// Antes, isso recarregava tudo e apagava o simulado em andamento. Agora só recarrega
// quando a pessoa logada muda de fato (login, logout ou troca de conta).
supabaseClient.auth.onAuthStateChange((event, session) => {
    // Aberto sem internet: o "sem sessão" que chega depois do tempo de espera não é um logout
    if (abertoSemRede && !session && event !== 'SIGNED_OUT') return;
    // Durante a abertura, a sessão guardada (token ainda válido) chega aqui sem passar pela rede:
    // ela não prova que a internet voltou. Antes desligava o "sem rede" no meio da abertura e cada
    // chamada à nuvem ficava tentando de novo com a tela em "Carregando questões...".
    if (abertoSemRede && session && idUsuarioCarregado !== undefined) abertoSemRede = false;
    usuarioAtual = session?.user || null;
    // A02: o usuário conhecido fica guardado para as filas (respostas, favoritos e anotações)
    definirUsuarioOffline(usuarioAtual ? usuarioAtual.id : null);

    if (usuarioAtual) {
        if (userEmail) userEmail.innerText = usuarioAtual.email;
        if (userAvatar) userAvatar.innerText = usuarioAtual.email.charAt(0).toUpperCase();
        if (modalAuth) modalAuth.classList.remove('visible');
    } else {
        if (userEmail) userEmail.innerText = "Visitante";
        if (userAvatar) userAvatar.innerText = "?";
        const conta = document.getElementById("conta");
        if (conta) conta.open = false;
    }
    const contaDica = document.getElementById("conta-dica");
    if (contaDica) contaDica.textContent = usuarioAtual ? "Minha conta" : "Entrar ou criar conta";

    // O link de "esqueci minha senha" traz a pessoa de volta já autenticada, numa sessão
    // temporária só para isso. Força a troca de senha antes de liberar o resto do app.
    if (event === 'PASSWORD_RECOVERY') {
        aplicarModoAuth('nova-senha');
        if (modalAuth) modalAuth.classList.add('visible');
    }

    // Antes do iniciarApp terminar, quem carrega é ele
    if (idUsuarioCarregado === undefined) return;

    const idAgora = usuarioAtual ? usuarioAtual.id : null;
    if (idAgora === idUsuarioCarregado) {
        // Mesma pessoa, sessão renovada (ou confirmada ao voltar para o app): o que ficou nas
        // filas sem internet sobe agora. Com as filas vazias, isto não chama a nuvem.
        if (idAgora && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN')) {
            setTimeout(() => { enviarFilaPendente(); enviarFilaFavoritosPendente(); }, 0);
        }
        return;
    }
    idUsuarioCarregado = idAgora;

    // setTimeout: chamar o Supabase de dentro deste evento pode travar o cliente (aviso da documentação)
    setTimeout(async () => {
        encerrarProva();
        if (idAgora) {
            const questoesChegando = buscarQuestoes();
            await enviarFilaPendente();
            historico = await carregarHistorico();
            await carregarBancoDeQuestoes(questoesChegando);
        } else {
            historico = {};
            await carregarBancoDeQuestoes();
        }
    }, 0);
});

if (btnAuthAcao) {
    btnAuthAcao.addEventListener('click', () => {
        if (usuarioAtual) {
            sair();
        } else if (modalAuth) {
            modalAuth.classList.add('visible');
        }
    });
}

if (modalAuth) {
    modalAuth.addEventListener('click', (e) => {
        if (e.target === modalAuth) modalAuth.classList.remove('visible');
    });
}

if (btnAlternarAuth) {
    btnAlternarAuth.addEventListener('click', () => {
        // De 'login' vai para 'cadastro'; de 'cadastro' ou 'esqueci' volta para 'login'.
        aplicarModoAuth(modoAuth === 'login' ? 'cadastro' : 'login');
    });
}

if (btnEsqueciSenha) {
    btnEsqueciSenha.addEventListener('click', () => aplicarModoAuth('esqueci'));
}

if (formAuth) {
    formAuth.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = inputAuthEmail.value.trim();
        const senha = inputAuthSenha.value;

        btnSubmitAuth.disabled = true;
        btnSubmitAuth.innerText = "Aguarde...";

        try {
            if (modoAuth === 'cadastro') {
                const resultado = await criarConta(email, senha);
                // Já deixa a tela pronta para o login, que é o próximo passo depois de confirmar o e-mail
                if (resultado === "confirmacao_pendente") aplicarModoAuth('login');
            } else if (modoAuth === 'esqueci') {
                const enviado = await enviarLinkRedefinicao(email);
                if (enviado) aplicarModoAuth('login');
            } else if (modoAuth === 'nova-senha') {
                const ok = await redefinirSenha(senha);
                if (ok) {
                    modalAuth.classList.remove('visible');
                    aplicarModoAuth('login');
                }
            } else {
                await entrar(email, senha);
            }
        } finally {
            btnSubmitAuth.disabled = false;
            // Recalcula o texto do botão a partir do modo atual (pode ter mudado acima)
            const textoPorModo = { login: "Entrar", cadastro: "Cadastrar", esqueci: "Enviar link", "nova-senha": "Salvar nova senha" };
            btnSubmitAuth.innerText = textoPorModo[modoAuth];
        }
    });
}

// ============================================================
// 12b. COBERTURA DO EDITAL (U11)
// ============================================================
const btnCoberturaEdital = document.getElementById('btn-cobertura-edital');
const modalCobertura = document.getElementById('modal-cobertura');
const listaCoberturaEdital = document.getElementById('lista-cobertura-edital');
const btnFecharCobertura = document.getElementById('btn-fechar-cobertura');

if (btnCoberturaEdital) {
    btnCoberturaEdital.addEventListener('click', () => {
        renderizarCoberturaEdital(listaCoberturaEdital, ORDEM_MACROS, questoes);
        if (modalCobertura) modalCobertura.classList.add('visible');
    });
}
if (btnFecharCobertura) {
    btnFecharCobertura.addEventListener('click', () => modalCobertura.classList.remove('visible'));
}
if (modalCobertura) {
    modalCobertura.addEventListener('click', (e) => {
        if (e.target === modalCobertura) modalCobertura.classList.remove('visible');
    });
}

// ============================================================
// 12c. MEU DIA: acertos de hoje (revisão x novas) e dos últimos 7 dias
// ============================================================
const btnMeuDia = document.getElementById('btn-meu-dia');
const modalMeuDia = document.getElementById('modal-meu-dia');
const conteudoMeuDia = document.getElementById('conteudo-meu-dia');
if (btnMeuDia && modalMeuDia) {
    // Bloco do dia fica no topo do Meu dia (Sala Design, 21/11/2026): aparece mesmo sem internet
    function desenharBlocoNoMeuDia() {
        conteudoMeuDia.querySelector('.md-bloco')?.remove();
        if (!usuarioAtual) return;
        usarUsuarioRetestes(usuarioAtual.id);
        if (!retestes.length) retestes = lerRetestesLocal();
        const b = lerBloco();
        // C1 (auditoria 22/11): o número de hoje é o da fila (teto diário), o mesmo do Início e do Bloco.
        // As vencidas que não couberam aparecem à parte, como o que entra nos próximos dias.
        atualizarFilaDoDia(questoes, historico);
        const nFila = filaDeHoje().restantes.length;
        const nVencidas = questoes.filter(q => venceHoje(historico[String(q.id)])).length;
        const atrasadas = Math.max(0, nVencidas - nFila);
        const nRet = totalRetestesVencidos(retestes);
        const pendentes = [nFila ? `${nFila} ${nFila === 1 ? 'questão' : 'questões'}` : '', nRet ? `${nRet} ${nRet === 1 ? 'reteste' : 'retestes'}` : ''].filter(Boolean).join(' · ');
        const blocoAntigo = b && b.dia && b.dia !== diaDeHoje();
        const revisaoPrimeiro = Boolean(nFila || nRet);
        // Pedido de 28/11: terminada a fila, ele pode pedir mais lotes de vencidas (sem limite).
        const fila = filaDeHoje();
        const nMais = nFila ? 0 : extrasDisponiveis(questoes, historico);
        const rel = relatorioVencidas(questoes, historico);
        const relHtml = rel.total ? `
            <details class="md-vencidas">
                <summary>Ver vencidas (${rel.total})</summary>
                <p class="md-bloco-sub">${rel.total} vencidas · ${rel.naFilaHoje} na fila de hoje${rel.pausadas ? ` · ${rel.pausadas} em assuntos em pausa (voltam sozinhas)` : ''} · a mais antiga venceu ${rel.diasMaisAntiga === 0 ? 'hoje' : `há ${rel.diasMaisAntiga} ${rel.diasMaisAntiga === 1 ? 'dia' : 'dias'}`}.</p>
                ${rel.materias.map(m => `<p class="md-venc-materia">${esc(m.materia)} <b>${m.total}</b></p>
                    <ul class="md-venc-lista">${m.assuntos.map(a => `<li><span>${esc(a.assunto)}${a.pausado ? ' <em>(pausa)</em>' : ''}</span><b>${a.total}</b></li>`).join('')}</ul>`).join('')}
            </details>` : '';
        const el = document.createElement('section');
        el.className = 'md-bloco';
        el.innerHTML = `
            <p class="md-bloco-rotulo">Primeiro passo</p>
            <p class="md-bloco-titulo">Revisar hoje</p>
            <p class="md-bloco-sub">${pendentes ? esc(pendentes) + ' para hoje' : (fila.feitas ? `Fila de hoje feita: ${fila.feitas} ${fila.feitas === 1 ? 'questão' : 'questões'}` : 'Nada pendente hoje')}</p>
            ${nFila && fila.feitas ? `<p class="md-bloco-sub">Feitas hoje: ${fila.feitas} de ${fila.total}.</p>` : ''}
            ${nMais ? `<p class="md-bloco-sub">Ainda há ${nMais} vencidas. Tem tempo? Faça mais um lote.</p>` : atrasadas ? `<p class="md-bloco-sub">+${atrasadas} ${atrasadas === 1 ? 'atrasada entra' : 'atrasadas entram'} nos próximos dias (até ${TETO_DIARIO} por dia).</p>` : ''}
            <div class="md-bloco-acoes">
                ${nMais ? `<button type="button" class="btn-primary" data-md="mais">Revisar mais ${Math.min(LOTE_EXTRA, nMais)}</button>` : `<button type="button" class="${revisaoPrimeiro ? 'btn-primary' : 'btn-secondary'}" data-md="revisar"${nFila ? '' : ' disabled'}>Iniciar revisão</button>`}
                ${nRet ? '<button type="button" class="btn-secondary" data-md="retestes">Ver retestes</button>' : ''}
            </div>
            ${relHtml}
            <p class="md-bloco-rotulo">${blocoAntigo ? `Bloco escolhido em ${esc(formatarDiaBR(b.dia))}` : 'Bloco do dia'}</p>
            <p class="md-bloco-titulo">${b ? esc(b.assunto) : 'Nenhum bloco escolhido'}</p>
            <p class="md-bloco-sub">${b ? (b.suspenso ? 'Suspenso: você está vendo todos os assuntos' : esc(b.materia) + (blocoAntigo ? ' · continue nele ou troque' : '')) : 'Escolha o assunto de hoje, ou fique só na revisão.'}</p>
            <div class="md-bloco-acoes">
                <button type="button" class="${revisaoPrimeiro ? 'btn-secondary' : 'btn-primary'}" data-md="bloco">${b ? 'Continuar bloco' : 'Escolher bloco'}</button>
                ${b ? '<button type="button" class="btn-secondary" data-md="bloco">Alterar</button>' : ''}
            </div>`;
        conteudoMeuDia.prepend(el);
    }
    conteudoMeuDia.addEventListener('click', (e) => {
        // v246: atalhos que vieram da tela Questões
        const verErros = e.target.closest('.home-caderno');
        if (verErros) { modalMeuDia.classList.remove('visible'); abrirCadernoApp({ materia: verErros.dataset.materia, assunto: verErros.dataset.assunto }); return; }
        if (e.target.closest('.home-simulados')) { modalMeuDia.classList.remove('visible'); document.getElementById('btn-painel-simulado')?.click(); return; }
        const a = e.target.closest('[data-md]');
        if (!a) return;
        modalMeuDia.classList.remove('visible');
        if (a.dataset.md === 'continuar') { continuarHoje(); return; }
        if (a.dataset.md === 'bloco') { document.getElementById('btn-bloco-dia')?.click(); return; }
        if (a.dataset.md === 'mais') {
            const n = ampliarFilaDoDia(questoes, historico);
            if (n) { atualizarPlacar(historico, questoes); document.getElementById('btn-modo-revisao')?.click(); }
            else showToast('Não há mais vencidas fora de pausa para hoje.', 'info', 4000);
        }
        else if (a.dataset.md === 'revisar') document.getElementById('btn-modo-revisao')?.click();
        else document.getElementById('btn-bloco-dia')?.click(); // 'bloco' e 'retestes' abrem a tela do bloco
    });
    btnMeuDia.addEventListener('click', async () => {
        conteudoMeuDia.innerHTML = '<p class="modal-mensagem">Carregando…</p>';
        modalMeuDia.classList.add('visible');
        // Sem internet o pedido à nuvem pode demorar muito: desiste depois de 8 s
        const semRede = navigator.onLine === false;
        const nuvem = semRede ? null : await Promise.race([
            carregarRespostasRecentes(7),
            new Promise(resolve => setTimeout(() => resolve(null), 8000))
        ]);
        const agora = Date.now();
        // v246: sem nuvem, o Meu dia abre com o que está no aparelho (antes ficava só o aviso "sem internet")
        const pendentesTodas = respostasPendentesNaFila();
        let linhas, jaVistas, pendentes = 0;
        if (nuvem) {
            const inicioJanela = new Date(); inicioJanela.setHours(0, 0, 0, 0); inicioJanela.setDate(inicioJanela.getDate() - 6);
            const juntas = juntarComPendentes(nuvem.linhas, pendentesTodas.filter(l => new Date(l.created_at) >= inicioJanela));
            linhas = juntas.linhas; jaVistas = nuvem.jaVistas; pendentes = juntas.pendentes;
        } else ({ linhas, jaVistas } = dadosLocaisMeuDia(pendentesTodas, historico));
        renderizarMeuDia(conteudoMeuDia, resumirPorDia(linhas, jaVistas, 7, agora), { vencidas: questoes.filter(q => venceHoje(historico[String(q.id)])).length, lab: missoesPorDia(7, agora) });
        conteudoMeuDia.insertAdjacentHTML('afterbegin', `<button type="button" class="btn-primary md-continuar" data-md="continuar">▶ Continuar o treino de hoje</button>`);
        { const t = tipoHoje(); const sit = situacaoDoDia(t.tipo, autoDoDia()); const info = TIPOS[t.tipo];
          conteudoMeuDia.insertAdjacentHTML('afterbegin', `<button type="button" class="md-tipo" data-md="bloco">${icTipo(t.tipo)}<span>Hoje: <b>${esc(info.dia)}</b><small>${t.trocado ? `Você escolheu (o app sugeriu ${esc(TIPOS[t.sugerido].nome.toLowerCase())})` : esc(t.motivo)} · ${sit.feitos} de ${sit.passos.length} passos</small></span><span aria-hidden="true">›</span></button>`); }
        if (!nuvem) conteudoMeuDia.insertAdjacentHTML('afterbegin', `<p class="md-pendentes" title="Os dias que já subiram para a nuvem voltam quando o sinal voltar.">${semRede ? 'Sem internet' : 'Sem conexão com a nuvem'}: números deste aparelho.</p>`);
        else if (pendentes) conteudoMeuDia.insertAdjacentHTML('afterbegin', `<p class="md-pendentes">Inclui ${pendentes} ${pendentes === 1 ? 'resposta aguardando' : 'respostas aguardando'} envio à nuvem (sobem sozinhas quando houver sinal).</p>`);
        conteudoMeuDia.insertAdjacentHTML('beforeend', htmlExtrasMeuDia({
            ontem: nuvem ? ontemDasLinhas(linhas, agora) : ontemLocal(historico, agora),
            foco: focoPrioritario(questoes, historico),
            totalFeitas: totalRespondidas(historico),
            simulados: dadosDeSimulados(homeSimulados || lerSimuladosLocais())
        }));
    });
    document.getElementById('btn-fechar-meu-dia')?.addEventListener('click', () => modalMeuDia.classList.remove('visible'));
    // v251: missão concluída no Laboratório ou no bolso atualiza o atalho "Hoje" da tela Questões
    window.addEventListener('focopro:missao-feita', () => { try { aplicarHomeNova(true); } catch (e) { /* segue */ } });
    modalMeuDia.addEventListener('click', (e) => { if (e.target === modalMeuDia) modalMeuDia.classList.remove('visible'); });
}

// ============================================================
// 12e. BLOCO DO DIA (desenho de 21/11/2026): o app acompanha o assunto do dia
// ============================================================
// Bloco = um assunto. Ativar o bloco usa os mesmos filtros do Praticar (matéria + assunto), então a lista,
// o Foco e as questões seguem sozinhos; o Caderno e o Aprender abrem no assunto. "Ver tudo" desfaz.
export let retestes = [];
// Para os módulos que saíram do app.js (refatoração parte 3): eles leem retestes, mas só o app.js pode trocar a lista
export function definirRetestes(v) { retestes = v; }
const faixaBloco = document.getElementById('faixa-bloco');

function blocoFiltrado(b) {
    return Boolean(b && selectMateria && selectMateria.value === b.materia && tagSelecionada === b.assunto);
}

function desenharFaixaBloco() {
    if (!faixaBloco) return;
    const b = lerBloco();
    faixaBloco.hidden = !b;
    if (!b) { faixaBloco.innerHTML = ''; return; }
    const filtrado = blocoFiltrado(b);
    const nome = `<b title="${esc(b.assunto)}">${esc(b.assunto)}</b>`;
    // v234: faixa discreta, numa linha só (o assunto corta com "…"; o nome inteiro fica no title)
    const abrir = '<button type="button" class="faixa-bloco-btn" data-fb="abrir" title="Abrir o Bloco do dia">Abrir</button>';
    if (b.suspenso) {
        faixaBloco.innerHTML = `<span class="faixa-bloco-ic" aria-hidden="true">${icone("alvo")}</span><span class="faixa-bloco-txt" title="Vendo todos os assuntos. Seu bloco continua guardado: ${esc(b.assunto)}">Bloco guardado: ${nome}</span>` +
            '<button type="button" class="faixa-bloco-btn destaque" data-fb="voltar" title="Voltar a filtrar pelo assunto do bloco">Voltar</button>' + abrir;
        return;
    }
    faixaBloco.innerHTML = `<span class="faixa-bloco-ic" aria-hidden="true">${icone("alvo")}</span><span class="faixa-bloco-txt">${filtrado ? 'Bloco' : 'Bloco de hoje'}: ${nome}</span>` +
        (filtrado ? '' : '<button type="button" class="faixa-bloco-btn" data-fb="filtrar">Filtrar</button>') +
        abrir + '<button type="button" class="faixa-bloco-btn" data-fb="tudo" title="Ver todos os assuntos (o bloco continua guardado)">Ver tudo</button>';
}

function ativarBloco(materia, assunto) {
    encerrarProva();
    if (foco) sairFoco({ silencioso: true });
    if (selectBanca) selectBanca.value = "";
    if (selectAno) selectAno.value = "";
    if (selectNivel) selectNivel.value = "";
    if (selectStatus) selectStatus.value = "";
    if (checkFavoritas) checkFavoritas.checked = false;
    if (inputBusca) inputBusca.value = "";
    if (selectMateria) selectMateria.value = materia;
    tagSelecionada = "";
    atualizarSelectAssunto();
    gravarBloco(materia, assunto);
    definirTag(assunto); // chama aplicarFiltros, que redesenha a faixa
    desenharFaixaBloco();
    showToast(`Bloco de hoje: ${assunto}`, "info", 2500);
}

// "Ver tudo" só suspende o filtro: o bloco e o progresso do dia continuam guardados.
function verTudoBloco() {
    suspenderBloco();
    const b = document.getElementById("btn-todas");
    if (b) b.click(); // "Limpar filtros": mesma saída do resto do app
    desenharFaixaBloco();
}
function voltarAoBloco() {
    const b = lerBloco();
    if (b) ativarBloco(b.materia, b.assunto);
}
// Encerrar = terminou a sessão de estudo deste assunto. Não significa que dominou o assunto.
function encerrarBloco() {
    limparBloco();
    const b = document.getElementById("btn-todas");
    if (b) b.click();
    desenharFaixaBloco();
    showToast("Bloco encerrado. Isso fecha a sessão de estudo, não marca o assunto como dominado.", "info", 4000);
}

if (faixaBloco) faixaBloco.addEventListener('click', (e) => {
    const a = e.target.closest('[data-fb]');
    if (!a) return;
    const b = lerBloco();
    if (a.dataset.fb === 'abrir') document.getElementById('btn-bloco-dia')?.click();
    else if (a.dataset.fb === 'filtrar' && b) ativarBloco(b.materia, b.assunto);
    else if (a.dataset.fb === 'tudo') verTudoBloco();
    else if (a.dataset.fb === 'voltar') voltarAoBloco();
});

// ----- "Aprendi" (A11, v186): aparelho primeiro, nuvem quando houver sinal -----
// Junta o que está na nuvem com o do aparelho (fica a marca mais recente) e sobe o que a nuvem não tem.
async function sincronizarAprendidos() {
    if (!usuarioAtual || navigator.onLine === false) return;
    const nuvem = await listarAprendidosNuvem();
    if (!nuvem) return;
    mesclarBackupAprendidos({ tipo: 'focopro-aprendidos', aprendidos: nuvem });
    const local = lerAprendidos();
    const subir = {};
    for (const [k, v] of Object.entries(local)) {
        const n = nuvem[k];
        if (!n || n.data !== v.data || (Number(n.nivel) || 0) !== (Number(v.nivel) || 0)) subir[k] = v;
    }
    await gravarAprendidosNuvem(subir);
}
ouvirMarcaAprendi((chave, valor) => {
    if (!usuarioAtual || navigator.onLine === false) return; // fica no aparelho; sobe na próxima abertura
    gravarAprendidosNuvem({ [chave]: valor });
});

// ----- Retestes: aparelho primeiro, nuvem quando houver sinal -----
async function sincronizarRetestes() {
    if (!usuarioAtual) return;
    usarUsuarioRetestes(usuarioAtual.id);
    retestes = lerRetestesLocal();
    if (navigator.onLine === false) return;
    const primeira = await listarRetestesNuvem();
    if (!primeira) return;
    for (const r of retestes.filter(x => x.pendente)) { if (await gravarRetesteNuvem(r)) r.pendente = false; }
    const nuvem = (await listarRetestesNuvem()) || primeira;
    retestes = mesclarRetestes(retestes.filter(x => x.pendente), nuvem);
    gravarRetestesLocal(retestes);
}
async function empurrarReteste(r) {
    if (!usuarioAtual || navigator.onLine === false) return;
    if (await gravarRetesteNuvem(r)) { r.pendente = false; gravarRetestesLocal(retestes); }
}
async function salvarRetesteDoBloco(r) {
    retestes = [...retestes, r];
    gravarRetestesLocal(retestes);
    await empurrarReteste(r);
}
async function concluirRetesteDoBloco(r) {
    r.feito = true; r.feitoEm = new Date().toISOString(); r.pendente = true;
    gravarRetestesLocal(retestes);
    await empurrarReteste(r);
}
async function apagarRetesteDoBloco(r) {
    if (!r.pendente && usuarioAtual) {
        if (navigator.onLine === false || !(await apagarRetesteNuvem(r.id))) {
            showToast("Sem sinal: não consegui apagar agora. Tente de novo com internet.", "alerta", 4000);
            return;
        }
    }
    retestes = retestes.filter(x => x.id !== r.id);
    gravarRetestesLocal(retestes);
}

const btnBlocoDia = document.getElementById('btn-bloco-dia');
if (btnBlocoDia) btnBlocoDia.addEventListener('click', async () => {
    if (!usuarioAtual) { mostrarEntradaVisitante(); return; }
    if (!questoes.length) { showToast("O bloco abre quando as questões carregarem. Isso precisa de internet ou do pacote baixado.", "info", 5000); return; }
    if (!retestes.length) { usarUsuarioRetestes(usuarioAtual.id); retestes = lerRetestesLocal(); }
    let cartoes = [];
    try { cartoes = await assuntosComCartoes(); } catch (e) { /* sem cartões: a lista usa só as questões */ }
    const mapa = new Map();
    const chave = (m, a) => `${m}|${a}`;
    questoes.forEach(q => {
        if (!q.materia || !q.assunto) return;
        const x = mapa.get(chave(q.materia, q.assunto)) || { materia: q.materia, assunto: q.assunto, nQuestoes: 0, nCartoes: 0 };
        x.nQuestoes++; mapa.set(chave(q.materia, q.assunto), x);
    });
    cartoes.forEach(c => {
        const x = mapa.get(chave(c.materia, c.assunto)) || { materia: c.materia, assunto: c.assunto, nQuestoes: 0, nCartoes: 0 };
        x.nCartoes = (c.cartoes || []).length; mapa.set(chave(c.materia, c.assunto), x);
    });
    const visivel = typeof assuntoDoConcurso === 'function' ? assuntoDoConcurso() : null;
    const ordem = [...ORDEM_MACROS];
    const pos = (m) => { const i = ordem.indexOf(m); return i < 0 ? 999 : i; };
    let lista = [...mapa.values()];
    if (typeof visivel === 'function') { const f = lista.filter(a => visivel(a.materia, a.assunto)); if (f.length) lista = f; }
    lista.sort((a, b) => pos(a.materia) - pos(b.materia) || a.materia.localeCompare(b.materia, 'pt-BR') || a.assunto.localeCompare(b.assunto, 'pt-BR'));
    abrirBlocoDoDia({
        assuntos: () => lista,
        bloco: lerBloco,
        questoes: () => questoes,
        historico: () => historico,
        retestes: () => retestes,
        filaDeHoje: () => Number((document.getElementById('contador-revisao') || {}).textContent) || 0,
        aoEscolher: ativarBloco,
        aoVerTudo: verTudoBloco,
        aoVoltar: voltarAoBloco,
        aoEncerrar: encerrarBloco,
        confirmar: showConfirmModal,
        aoSalvarReteste: salvarRetesteDoBloco,
        aoFeitoReteste: concluirRetesteDoBloco,
        aoApagarReteste: apagarRetesteDoBloco,
        aoAbrirRevisao: () => document.getElementById('btn-modo-revisao')?.click(),
        aoCaderno: (b) => abrirCadernoApp(b),
        // v253 (D1 da auditoria): abre o Aprender NO assunto do bloco, não só na matéria
        aoRever: (b) => abrirEscolhaAprender({ materia: b.materia, assunto: b.assunto }),
        // v288: metas da semana (quando estudou o assunto; mudou a semana → nuvem)
        quandoEstudou: (m, a) => quandoEstudouAssunto(m, a),
        jaViu: (m, a) => { const q = quandoEstudouAssunto(m, a, lerAprendidos(), lerEstudados(), lerMemoria(), true); return Boolean(q.ms || q.dia); },
        aoMudarMetas: () => { sincronizarEstadoEstudo(true); },
        aoPraticar: (b) => praticarAssunto(b.materia, b.assunto),
        // v282 ("Agora"): horas do perfil, Laboratório da área e o jogo
        horas: () => { try { return Number((obterPerfilAtivo() || {}).horas) || 2; } catch (e) { return 2; } },
        aoLab: (area) => {
            // v289: as áreas (redes, so, bd, es; pt na v295; rlm na v296) pelo mesmo caminho do Laboratório
            const abrir = import('./lab/navegar.js').then((m) => m.irPara(['redes', 'so', 'bd', 'es', 'pt', 'rlm'].includes(area) ? area : 'bd'));
            abrir.catch(() => showToast('Não deu para abrir o Laboratório. Atualize o app e tente de novo.', 'alerta'));
        },
        aoBolso: () => import('./lab/bolso.js').then((m) => m.abrirBolso()).catch(() => showToast('Não deu para abrir as Missões de bolso. Atualize o app e tente de novo.', 'alerta')),
        aoJogo: () => import('./jogo/plantao.js').then((m) => m.abrirPlantao()).catch(() => showToast('Não deu para abrir o jogo. Atualize o app e tente de novo.', 'alerta')),
        // v281: misturadas do dia (js/misturadas.js): as que faltam responder hoje primeiro
        aoMisturadas: (ids) => {
            const hoje = diaLocal();
            const lista = ids.map((id) => porId.get(String(id))).filter(Boolean);
            const feitaHoje = (q) => { const h = historico[String(q.id)]; return Boolean(h && h.ultimaData && diaLocal(h.ultimaData) === hoje); };
            const ordem = [...lista.filter((q) => !feitaHoje(q)), ...lista.filter(feitaHoje)];
            if (!ordem.length) return showToast('As questões de hoje não estão no banco carregado. Tente de novo com internet.', 'alerta');
            entrarFoco(ordem, { silencioso: true, titulo: 'Misturadas do dia' });
            showToast(`Misturadas do dia: ${ordem.length} questões de assuntos que você já estudou. Esc para sair.`, 'info', 3500);
        },
        // v285: regra do simulado (matéria que caiu 10+ pontos)
        simulados: () => homeSimulados || lerSimuladosLocais(),
        aoTreino: (ids, titulo) => {
            const lista = ids.map((id) => porId.get(String(id))).filter(Boolean);
            if (!lista.length) return showToast('As questões não estão no banco carregado. Tente de novo com internet.', 'alerta');
            entrarFoco(lista, { silencioso: true, titulo });
            showToast(`${titulo}: ${lista.length} questões, os assuntos mais fracos do simulado primeiro. Esc para sair.`, 'info', 3500);
        },
        // v253: motor do dia
        tipo: tipoHoje,
        auto: () => autoDoDia(),
        aoTrocarTipo: (t) => { trocarTipo(t); colocarCartaoHoje(); },
        aoAnotacoes: abrirAnotacoesApp,
        aoSimulado: () => document.getElementById('btn-painel-simulado')?.click(),
        aoAprender: () => abrirEscolhaAprender(),
        aoFechamento: () => registrarResultadoDoDia(resultadoDoDia()),
        // v255: semana e travadas (o "Onde focar" virou a Regra 3 na v279, js/progressao.js)
        aoMudarTipo: () => colocarCartaoHoje(),
        reestudar: () => { liberarTravadasPorEstudo(); return assuntosParaReestudar(questoes, historico); },
        aoLiberar: (ids) => {
            const n = liberarTravadas(historico, ids);
            salvarHistorico(historico);
            atualizarFilaDoDia(questoes, historico);
            atualizarPlacar(historico, questoes);
            if (n) showToast(`${n} ${n === 1 ? 'questão voltou' : 'questões voltaram'} para a revisão de hoje.`, 'sucesso');
            colocarCartaoHoje();
        }
    });
});

// 12d. NÍVEL DA CONTA: tela com a regra e a escada de níveis
const botoesNivelConta = document.querySelectorAll('.js-nivel-abrir');
const modalNivelConta = document.getElementById('modal-nivel-conta');
if (botoesNivelConta.length && modalNivelConta) {
    botoesNivelConta.forEach(b => b.addEventListener('click', () => {
        renderizarDetalhesDaConta(document.getElementById('conteudo-nivel-conta'));
        modalNivelConta.classList.add('visible');
    }));
    document.getElementById('btn-fechar-nivel-conta')?.addEventListener('click', () => modalNivelConta.classList.remove('visible'));
    modalNivelConta.addEventListener('click', (e) => { if (e.target === modalNivelConta) modalNivelConta.classList.remove('visible'); });
}

// (Importação em massa de questões (só o administrador): agora em js/importar-questoes.js)


// ============================================================
// 14. CARGA DO BANCO DE QUESTÕES (SÓ PARA USUÁRIO LOGADO) E CARGA INICIAL
// ============================================================

// Carrega (ou esconde) o banco de questões de acordo com o login.
// Chamada no início do app e sempre que o estado de login mudar (login/logout).
// Começa a baixar as questões já, sem esperar o histórico (as duas buscas correm juntas).
// Devolve { questoes } ou { erro }: nunca rejeita, para não virar erro solto no console.
function buscarQuestoes() {
    return carregarTodasQuestoes().then(
        (lista) => ({ questoes: lista }),
        (erro) => ({ erro })
    );
}

// questoesChegando: a busca já iniciada por buscarQuestoes() (opcional)
// Os assuntos que têm questões no concurso escolhido ficam guardados no aparelho, para o Aprender
// filtrar por concurso também sem internet (offline `questoes` fica vazio).
const CHAVE_ASSUNTOS_TRILHA = 'appEstudos_AssuntosTrilha';
function guardarAssuntosDaTrilha(trilha, lista = questoes) {
    try {
        const chaves = [...new Set(lista.map(q => `${q.materia}|${q.assunto}`))];
        if (chaves.length) localStorage.setItem(CHAVE_ASSUNTOS_TRILHA, JSON.stringify({ trilha, chaves }));
    } catch (e) { /* segue sem guardar */ }
}
export function assuntoDoConcurso() {
    try {
        const g = JSON.parse(localStorage.getItem(CHAVE_ASSUNTOS_TRILHA) || 'null');
        if (!g || g.trilha !== trilhaAtual() || !Array.isArray(g.chaves) || !g.chaves.length) return null;
        const set = new Set(g.chaves);
        return (materia, assunto) => set.has(`${materia}|${assunto}`);
    } catch (e) { return null; }
}

// ---------- Pacote offline: botão do menu ----------
function atualizarStatusPacote() {
    const el = document.getElementById("pacote-status");
    if (el) el.textContent = descreverPacote();
}
let baixandoPacote = false;
export async function baixarPacoteDoMenu(botao) {
    if (!usuarioAtual) { mostrarEntradaVisitante(); return; }
    if (abertoSemRede || !navigator.onLine) { showToast("Para baixar o pacote você precisa estar com internet.", "alerta"); return; }
    if (baixandoPacote) return;
    baixandoPacote = true;
    const el = document.getElementById("pacote-status");
    const fecharGaveta = () => { const t = document.getElementById("menu-toggle"); if (t) t.checked = false; };
    try {
        const pacote = await baixarPacoteOffline((t) => { if (el) el.textContent = t; });
        if (!pacote.questoes.length) throw new Error("O banco veio vazio.");
        if (el) el.textContent = "Salvando no aparelho...";
        await salvarPacote(pacote);
        definirGabaritosOffline(pacote.gabaritos);
        const faltam = pacote.questoes.filter(q => !pacote.gabaritos[String(q.id)]).length;
        showToast(`Pacote baixado: ${pacote.questoes.length} questões com gabarito${faltam ? ` (${faltam} sem gabarito cadastrado)` : ""}. Já dá para estudar sem internet.`, "sucesso", 6000);
        fecharGaveta();
    } catch (erro) {
        console.warn("[FocoPro] Falha ao baixar o pacote offline:", erro);
        showToast("Não consegui baixar o pacote agora. Confira a internet e tente de novo.", "erro", 6000);
    } finally {
        baixandoPacote = false;
        atualizarStatusPacote();
    }
}
atualizarStatusPacote();

// ---------- Perfil: o concurso (alvo) é a trilha do app inteiro ----------
// Salva no aparelho e na nuvem. Se o concurso mudou, recarrega o banco já com a nova trilha.
async function guardarPerfilDoUsuario(perfil) {
    const agora = Date.now();
    salvarPerfil(usuarioAtual.id, perfil, agora);
    gravarPerfilNuvem(perfil, agora);
    const trocou = TRILHAS.includes(perfil.alvo) && perfil.alvo !== trilhaAtual();
    if (TRILHAS.includes(perfil.alvo)) {
        try { localStorage.setItem(CHAVE_TRILHA, perfil.alvo); } catch (e) { /* fica só nesta sessão */ }
    }
    if (trocou) {
        [selectMateria, selectBanca, selectTag].forEach(sel => { if (sel) sel.value = ""; });
        if (ultimaListaDaNuvem) { await carregarBancoDeQuestoes(Promise.resolve({ questoes: ultimaListaDaNuvem })); return; }
    }
    aplicarFiltros();
}

// Na abertura: o perfil mais novo vence (nuvem ou aparelho). Sem rede, fica o do aparelho.
// Leituras de perfil e fila do dia já iniciadas na abertura (só a 1ª sincronização usa)
let leiturasCedo = null;
async function sincronizarPerfil(semNuvem = abertoSemRede) {
    try {
        carregarPerfil(usuarioAtual.id);
        if (semNuvem) return; // sem rede: fica o perfil do aparelho
        const local = obterPerfilAtivo();
        const nuvem = await (leiturasCedo && leiturasCedo.perfil ? leiturasCedo.perfil : lerPerfilNuvem());
        if (leiturasCedo) leiturasCedo.perfil = null; // vale só para a abertura
        if (nuvem && (!local || nuvem.atualizadoEm > (local.atualizadoEm || 0))) {
            salvarPerfil(usuarioAtual.id, nuvem.perfil, nuvem.atualizadoEm);
        } else if (local && (!nuvem || (local.atualizadoEm || 0) > nuvem.atualizadoEm)) {
            const { atualizadoEm, ...semData } = local;
            gravarPerfilNuvem(semData, atualizadoEm || Date.now());
        }
        const p = obterPerfilAtivo();
        if (p && TRILHAS.includes(p.alvo)) localStorage.setItem(CHAVE_TRILHA, p.alvo);
    } catch (e) { console.warn("[FocoPro] Perfil sem nuvem:", e); }
}

// Uma fila por conta: a nuvem manda. Se hoje ainda não tem fila lá, este aparelho monta e grava;
// se dois aparelhos gravarem juntos, vale a primeira (e o outro relê).
async function sincronizarFilaDoDia(semNuvem = abertoSemRede) {
    try {
        const hoje = diaLocal();
        if (semNuvem) { atualizarFilaDoDia(questoes, historico); return; } // sem rede: fila do aparelho
        let nuvem = await (leiturasCedo && leiturasCedo.fila && leiturasCedo.dia === hoje ? leiturasCedo.fila : lerFilaDoDiaNuvem(hoje));
        if (leiturasCedo) leiturasCedo.fila = null; // vale só para a abertura
        if (!nuvem) {
            atualizarFilaDoDia(questoes, historico);
            const local = filaGuardadaHoje(hoje);
            if (local && local.ids.length) {
                await gravarFilaDoDiaNuvem(local);
                nuvem = await lerFilaDoDiaNuvem(hoje);
            }
        }
        if (nuvem) guardarFilaDoDia(nuvem);
    } catch (e) { console.warn("[FocoPro] Fila do dia sem nuvem:", e); }
}

export async function carregarBancoDeQuestoes(questoesChegando = null) {
    // O botão de importar questões só aparece para o admin
    const botaoImportarQuestoes = document.getElementById('btnAbrirImportar');
    if (botaoImportarQuestoes) botaoImportarQuestoes.hidden = !ehAdministrador();
    btnBackupBanco.hidden = !ehAdministrador();
    atualizarBotaoReportesAdmin();

    // Visitante sem login: nenhuma questão é buscada nem exibida.
    if (!usuarioAtual) {
        questoes = [];
        questoesProva = [];
        porId = new Map();

        preencherSelect(selectBanca, "Todas as bancas", "bancaExibida", questoes, OPCOES_SEM_CONTAGEM);
        preencherSelect(selectMateria, "Todas as matérias", "materia", questoes, OPCOES_SEM_CONTAGEM);
        preencherSelect(selectAno, "Todos os anos", "ano", questoes, OPCOES_SEM_CONTAGEM);
        preencherSelect(selectNivel, "Todos os níveis", "nivel", questoes, OPCOES_SELECT_NIVEL);
        atualizarSelectAssunto();

        atualizarPlacar(historico, questoes);
        mostrarEntradaVisitante();
        return;
    }
    document.body.classList.remove("visitante");

    // Usuário logado: a nuvem (Supabase) é a única fonte das questões.
    // Se ela falhar, o app diz isso (antes mostrava 2 questões de exemplo como se fossem o banco).
    // Pacote offline (menu "Baixar para estudar offline"): serve quando não há internet ou a busca falha
    const pacote = await lerPacote();
    if (pacote) definirGabaritosOffline(pacote.gabaritos);
    const doPacote = () => ({ questoes: pacote.questoes.map((q, i) => normalizarQuestao({ ...q }, i)), doPacote: true });
    let resultado;
    // A nuvem não respondeu agora: perfil e fila do dia também ficam com o que está no aparelho
    // (antes cada um ainda esperava a rede desistir, com a tela em "Carregando questões...").
    let semNuvem = abertoSemRede;
    if (abertoSemRede) {
        if (!pacote) { mostrarErroDeCarga(); return; }
        resultado = doPacote();
    } else {
        container.innerHTML = HTML_CARREGANDO;
        resultado = await (questoesChegando || buscarQuestoes());
        if (resultado.erro) {
            console.warn("[FocoPro] Erro ao buscar questões da nuvem:", resultado.erro);
            registrarErroDeAbertura(resultado.erro);
            if (!pacote) { mostrarErroDeCarga(); return; }
            resultado = doPacote();
            semNuvem = true;
            showToast("Sem conexão com o servidor. Usando as questões baixadas neste aparelho.", "info", 5000);
        }
    }
    const daNuvem = resultado.questoes;
    ultimaListaDaNuvem = daNuvem;
    registrarEtapa("questoes", { modo: resultado.doPacote ? (abertoSemRede ? "sem-rede, pacote" : "nuvem falhou, pacote") : undefined });

    const todas = mesclarQuestoes(daNuvem);
    await sincronizarPerfil(semNuvem);
    const trilha = trilhaAtual();
    const daTrilha = todas.filter(q => trilhasDe(q).includes(trilha));
    // v294: as questões de prova real nunca respondidas ficam guardadas para o espaço "Questões de prova"
    // (aba do Simulado). Fora do treino normal, das Misturadas e do Simulado; porId tem todas.
    ({ treino: questoes, provas: questoesProva } = separarBanco(daTrilha, historico));
    atualizarSelectConcurso(todas, trilha);

    porId = new Map(daTrilha.map(q => [String(q.id), q]));
    guardarAssuntosDaTrilha(trilha, daTrilha);
    // v287: limpeza da revisão — questão de assunto não estudado fica guardada (antes da fila do dia)
    definirGuarda(criarFiltroGuarda(todas));
    { const g = aplicarGuardadas(historico); if (g.guardadas || g.voltaram) salvarHistorico(historico); }
    await prepararCartoesDoAssunto();   // v287: estudou o assunto depois do erro -> libera as travadas
    await sincronizarFilaDoDia(semNuvem);

    // U9: o front não traz mais o gabarito de quem ainda não respondeu. Pra quem já respondeu
    // antes (neste aparelho ou em outro, via histórico sincronizado), devolve o gabarito já
    // revelado pra memória — sem isso, reabrir o app faria a revisão/"ver gabarito" sumir.
    questoes.forEach(q => {
        const h = historico[String(q.id)];
        if (h && h.gabaritoRevelado) q.gabarito = h.gabaritoRevelado;
    });

    preencherSelect(selectBanca, "Todas as bancas", "bancaExibida", questoes, OPCOES_SEM_CONTAGEM);
    preencherSelect(selectMateria, "Todas as matérias", "materia", questoes, OPCOES_SEM_CONTAGEM);
    preencherSelect(selectAno, "Todos os anos", "ano", questoes, OPCOES_SEM_CONTAGEM);
    preencherSelect(selectNivel, "Todos os níveis", "nivel", questoes, OPCOES_SELECT_NIVEL);
    atualizarSelectAssunto();
    // Filtro de ano só aparece quando alguma questão tem ano cadastrado
    if (selectAno) selectAno.hidden = selectAno.options.length <= 1;
    // Nível: só aparece quando o banco tiver mais de um nível (antes disso, todo mundo é "Avançado")
    if (selectNivel) selectNivel.hidden = selectNivel.options.length <= 2;

    carregarPerfil(usuarioAtual.id);
    atualizarPlacar(historico, questoes);
    aplicarFiltros();
    iniciarPrimeirosPassos();
    agendarRetrato(3000); // foto do dia ao abrir (o motor do dia já registrou o tipo)
}

// ---------- Tela de entrada do visitante ----------
// Antes era só "Faça login..." e, no celular, nenhum botão na tela (o login ficava no menu ☰).
// Agora diz o que é o FocoPro e tem as duas ações à vista. A barra de busca/filtros some
// (body.visitante), porque sem login não há questões para filtrar.
export function mostrarEntradaVisitante() {
    document.body.classList.add("visitante");
    container.classList.remove("home-piloto");
    container.innerHTML = `
        <section class="entrada-visitante" aria-labelledby="entrada-titulo">
            <p class="entrada-marca">FocoPro</p>
            <h1 id="entrada-titulo" class="entrada-titulo">Entre para continuar</h1>
            <div class="entrada-acoes">
                <button type="button" class="btn-primary btn-entrada" data-modo-auth="cadastro">Criar conta</button>
                <button type="button" class="btn-secondary btn-entrada" data-modo-auth="login">Já tenho conta</button>
            </div>
        </section>`;
}

if (container) {
    container.addEventListener("click", (e) => {
        const botao = e.target.closest(".btn-entrada[data-modo-auth]");
        if (!botao || !modalAuth) return;
        aplicarModoAuth(botao.dataset.modoAuth);
        modalAuth.classList.add("visible");
        if (inputAuthEmail) inputAuthEmail.focus();
    });
}

// Falha ao buscar o banco: aviso + botão para tentar de novo
function mostrarErroDeCarga() {
    registrarErroDeAbertura("tela: não foi possível carregar as questões");
    questoes = [];
    questoesProva = [];
    porId = new Map();
    container.classList.remove("home-piloto");
    container.innerHTML = `
        <div class="aviso-erro-carga">
            <p><strong>Não foi possível carregar as questões.</strong></p>
            <p>Confira sua internet e tente de novo. Seu histórico continua salvo.</p>
            <button type="button" class="btn-primary" id="btn-tentar-carregar">Tentar de novo</button>
        </div>`;
    const botao = document.getElementById("btn-tentar-carregar");
    if (botao) {
        botao.addEventListener("click", async () => {
            // Abriu sem internet: com a internet de volta, recarrega para entrar de verdade na conta
            if (abertoSemRede) {
                if (navigator.onLine) location.reload();
                else showToast("Ainda sem internet.", "info");
                return;
            }
            botao.disabled = true;
            botao.textContent = "Carregando...";
            try {
                await carregarBancoDeQuestoes();
            } catch (e) {
                console.warn("[FocoPro] Erro ao montar as questões:", e);
                mostrarErroDeCarga();
            }
        });
    }
}

// Sessão guardada pelo Supabase no aparelho (só para abrir o app sem internet).
function usuarioSalvoNoAparelho() {
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const chave = localStorage.key(i);
            if (!/^sb-.+-auth-token$/.test(chave)) continue;
            const s = JSON.parse(localStorage.getItem(chave));
            if (s && s.user && s.user.id && s.user.email) return s.user;
        }
    } catch (e) { /* sem sessão guardada */ }
    return null;
}

// Aberto sem internet com login guardado: vale o login do aparelho. O Supabase tenta renovar o
// token vencido e, sem rede, demora ~30 s e devolve "sem sessão": o app virava visitante e
// escondia o Aprender. Aqui o app abre direto, sem chamar a nuvem; o Aprender e os cartões não
// precisam dela. Quando a internet volta, o toque em "Atualizar"/reabrir sincroniza.
let abertoSemRede = false;

// Registro de abertura (A07): anota até onde a inicialização chegou (js/registro-abertura.js)
function registrarEtapa(nome, extra) {
    try { if (window.FocoProRegistro) window.FocoProRegistro.etapa(nome, extra); } catch (e) { /* o registro nunca atrapalha a abertura */ }
}
function registrarErroDeAbertura(erro) {
    try { if (window.FocoProRegistro) window.FocoProRegistro.erro(erro); } catch (e) { /* idem */ }
}

async function iniciarApp() {
    registrarEtapa("iniciando");
    // 0. Remove do navegador o cache antigo de questões importadas (não é mais usado)
    limparCacheAntigoDeQuestoes();

    // 1. Verifica sessão ativa antes de puxar histórico/questões
    const salvo = usuarioSalvoNoAparelho();
    // A01: wifi sem internet (navio). O navegador diz "online", mas a nuvem não responde. Um teste
    // único e curto decide isso já na abertura; sem resposta, o app abre como "sem internet"
    // (login do aparelho + pacote baixado) e nenhuma outra chamada fica esperando a rede.
    // A sessão começa a ser lida junto com o teste, para a abertura normal não ficar mais lenta.
    const sessaoChegando = navigator.onLine ? supabaseClient.auth.getSession() : null;
    if (sessaoChegando) sessaoChegando.catch(() => {}); // se o teste falhar, esta resposta é ignorada
    // Abertura mais rápida (28/11/2026): com login guardado e rede, as questões, o perfil e a fila do
    // dia já começam a chegar junto com o teste de rede (antes esperavam o teste e depois uma à outra).
    // Se a nuvem não responder, estas respostas são simplesmente ignoradas.
    const cedo = (navigator.onLine && salvo) ? {
        questoes: buscarQuestoes(),
        perfil: lerPerfilNuvem().catch(() => null),
        fila: lerFilaDoDiaNuvem(diaLocal()).catch(() => null),
        dia: diaLocal()
    } : null;
    const temNuvem = (navigator.onLine && salvo) ? await nuvemResponde() : true;
    if ((!navigator.onLine || !temNuvem) && salvo) {
        usuarioAtual = salvo;
        abertoSemRede = true;
    } else {
        try {
            const limite = new Promise(resolve => setTimeout(() => resolve({ data: { session: null }, error: { name: 'AuthRetryableFetchError' } }), 8000));
            const { data: { session }, error } = await Promise.race([sessaoChegando || supabaseClient.auth.getSession(), limite]);
            usuarioAtual = session?.user || null;
            if (!usuarioAtual && salvo && error && /Retryable|Fetch/i.test(error.name || '')) {
                usuarioAtual = salvo;
                abertoSemRede = true;
            }
        } catch (e) {
            usuarioAtual = null;
        }
    }
    definirUsuarioOffline(usuarioAtual ? usuarioAtual.id : null);
    registrarEtapa("sessao", { modo: abertoSemRede ? "sem-rede" : (usuarioAtual ? "online" : "visitante") });
    if (abertoSemRede) {
        if (userEmail) userEmail.innerText = usuarioAtual.email;
        if (userAvatar) userAvatar.innerText = usuarioAtual.email.charAt(0).toUpperCase();
        // Uma vez por sessão: reabrir ou recarregar sem rede não repete o aviso
        let jaAvisou = false;
        try { jaAvisou = sessionStorage.getItem("focopro_avisou_offline") === "1"; sessionStorage.setItem("focopro_avisou_offline", "1"); } catch (e) { /* sem sessionStorage: avisa */ }
        if (!jaAvisou) showToast(infoPacote() ? "Sem internet. Usando o pacote baixado neste aparelho." : "Sem internet. O Aprender funciona; as questões voltam quando a internet voltar.", "info", 6000);
    }

    // 2. As questões começam a chegar já; enquanto isso, reenvia respostas pendentes
    //    (sem internet) e lê o histórico. Antes era tudo em fila, um depois do outro.
    const usarCedo = cedo && usuarioAtual && !abertoSemRede && usuarioAtual.id === salvo.id;
    leiturasCedo = usarCedo ? { perfil: cedo.perfil, fila: cedo.fila, dia: cedo.dia } : null;
    const questoesChegando = (usuarioAtual && !abertoSemRede) ? (usarCedo ? cedo.questoes : buscarQuestoes()) : null;
    if (usuarioAtual) container.innerHTML = HTML_CARREGANDO;
    if (!abertoSemRede) await enviarFilaPendente();

    // 3. Carrega histórico (LocalStorage + Supabase historico_respostas)
    try {
        historico = await carregarHistorico({ semNuvem: abertoSemRede });
    } catch (e) {
        console.warn("[FocoPro] Erro ao carregar histórico:", e);
        registrarErroDeAbertura(e);
        historico = {};
    }
    registrarEtapa("historico");

    // 4. Desenha o banco de questões (ou mostra o aviso de login)
    // A05: se algo falhar aqui, a tela mostra o aviso com "Tentar de novo" em vez de ficar parada
    // em "Carregando questões...".
    try {
        await carregarBancoDeQuestoes(questoesChegando);
        registrarEtapa("pronto", { questoes: questoes.length });
        oferecerContinuarProva();
        sincronizarRetestes();
        sincronizarAprendidos();
        sincronizarEstadoEstudo(true);
        desenharFaixaBloco();
    } catch (e) {
        console.warn("[FocoPro] Erro ao montar as questões:", e);
        registrarErroDeAbertura(e);
        if (usuarioAtual) mostrarErroDeCarga();
    } finally {
        idUsuarioCarregado = usuarioAtual ? usuarioAtual.id : null;
    }
}

iniciarApp();
// (Reportar problema na questão (U5) e a caixa de reportes do administrador: agora em js/reportar-questao.js)

// ==================== INÍCIO: 14. PRIMEIRA SESSÃO (boas-vindas, sessão guiada, dicas, meta) ====================
// Itens B, C, D e Q da Análise da primeira experiência. As telas ficam em js/primeiros-passos.js;
// aqui fica o que depende das questões, do histórico e do Modo Foco.
export const MATERIAS_PARA_COMECAR = [
    "Banco de Dados & Dados",
    "Redes & Segurança da Informação",
    "Engenharia de Software & Agilidade"
];
let boasVindasAbertaNestaCarga = false;

function jaRespondeu(id) {
    const h = historico[String(id)];
    return Boolean(h && Number(h.tentativas) > 0);
}

function temHistorico() {
    return Object.values(historico).some(h => h && Number(h.tentativas) > 0);
}

// Matérias com pelo menos 5 questões de Iniciante ainda não feitas, a recomendada primeiro
function materiasParaPrimeiraSessao() {
    const contagem = {};
    questoes.forEach(q => {
        if (Number(q.nivel) === 1 && !jaRespondeu(q.id)) contagem[q.materia] = (contagem[q.materia] || 0) + 1;
    });
    const ordem = [...MATERIAS_PARA_COMECAR, ...ORDEM_MACROS.filter(m => !MATERIAS_PARA_COMECAR.includes(m))];
    return ordem.filter(m => (contagem[m] || 0) >= 5).map(nome => ({ nome, disponiveis: contagem[nome] }));
}

// Chamado ao fim de cada carga do banco (usuário logado)
function iniciarPrimeirosPassos() {
    if (!usuarioAtual) return;
    // Quem já estudava antes deste pacote não recebe as dicas de iniciante
    if (temHistorico() && !dicasJaForamDecididas()) marcarTodasDicasComoVistas();
    if (obterPerfilAtivo() || temHistorico() || boasVindasAbertaNestaCarga) return;
    boasVindasAbertaNestaCarga = true;
    abrirBoasVindasCompleta();
}

function abrirBoasVindasCompleta() {
    abrirBoasVindas({
        materias: materiasParaPrimeiraSessao(),
        onConcluir: ({ perfil, materia }) => {
            guardarPerfilDoUsuario(perfil); // a ordem das questões e o concurso dependem do perfil
            if (materia) abrirEscolhaAprender({ materia });
            else mostrarDica("antes-de-responder");
        }
    });
}

// Depois de cada resposta no modo estudo: dicas da primeira vez e aviso da meta batida
function reagirAPrimeirosPassos({ acertou, confianca }) {
    if (!foco) colocarCartaoHoje();
    if (!acertou) mostrarDica("primeiro-erro");
    else if (confianca === "duvida") mostrarDica("primeira-duvida");
    if (Object.values(historico).filter(h => h && Number(h.tentativas) > 0).length >= 10) mostrarDica("tres-numeros");

    const estado = atualizarMetaNaTela(historico);
    if (metaBatidaAgora(estado)) {
        showToast(`Meta de hoje batida: ${estado.feitas} questões. Pode parar por aqui ou continuar.`, "sucesso", 5000);
    }
}

// "Meta diária e perfil" na gaveta: as 3 perguntas de novo, com as respostas atuais marcadas
const btnPerfilMeta = document.getElementById("btn-perfil-meta");
export function configurarPerfil({ voltarAoAprender = true } = {}) {
    if (!usuarioAtual) {
        showToast("Entre na sua conta para definir sua meta.", "alerta");
        return;
    }
    abrirBoasVindas({
        materias: [],
        perfilAtual: obterPerfilAtivo(),
        onConcluir: async ({ perfil }) => {
            await guardarPerfilDoUsuario(perfil);
            showToast(`Perfil salvo. Meta: ${perfil.meta} questões por dia.`, "sucesso");
            if (voltarAoAprender && perfil.dias && perfil.dias.length) abrirEscolhaAprender();
        }
    });
}
if (btnPerfilMeta) btnPerfilMeta.addEventListener("click", () => configurarPerfil({ voltarAoAprender: false }));
// ==================== FIM: 14. PRIMEIRA SESSÃO ====================

// ==================== INÍCIO: 15. BARRA LATERAL (Minha conta e Meu desempenho) ====================
// Visitante: tocar no cartão do avatar abre o login, em vez de abrir uma gaveta vazia
const cartaoConta = document.getElementById("user-profile-container");
if (cartaoConta) {
    cartaoConta.addEventListener("click", (e) => {
        if (usuarioAtual || !modalAuth) return;
        e.preventDefault();
        aplicarModoAuth("login");
        modalAuth.classList.add("visible");
        if (inputAuthEmail) inputAuthEmail.focus();
    });
}

// "Meu desempenho" lembra se você deixou aberto ou fechado (neste aparelho)
const gavetaDesempenho = document.getElementById("gaveta-desempenho");
const CHAVE_GAVETA_DESEMPENHO = "appEstudos_GavetaDesempenhoAberta";
if (gavetaDesempenho) {
    try {
        const salvo = localStorage.getItem(CHAVE_GAVETA_DESEMPENHO);
        if (salvo !== null) gavetaDesempenho.open = salvo === "1";
    } catch (e) { /* sem localStorage: fica aberta */ }
    gavetaDesempenho.addEventListener("toggle", () => {
        try { localStorage.setItem(CHAVE_GAVETA_DESEMPENHO, gavetaDesempenho.open ? "1" : "0"); } catch (e) { /* segue */ }
    });
}
// ==================== FIM: 15. BARRA LATERAL ====================

// ==================== INÍCIO: 16. HOJE (cartão "Hoje", resumo da semana, explicações no toque) ====================
// Itens E, N, O e U da Análise da primeira experiência. O cartão fica no topo da lista e diz
// o que fazer agora: primeiro a revisão, depois as novas, até a meta. "Continuar" abre o Foco.
const CHAVE_SEMANA_DISPENSADA = "appEstudos_ResumoSemanaDispensado";

// ---------- v253: motor do dia (js/dia.js). Um só lugar decide o tipo de hoje; tudo lê daqui. ----------
function numerosDeHoje() {
    if (!retestes.length && usuarioAtual) { usarUsuarioRetestes(usuarioAtual.id); retestes = lerRetestesLocal(); }
    let perfil = null; try { perfil = obterPerfilAtivo(); } catch (e) { /* sem perfil */ }
    return numerosDoDia({ historico, retestesVencidos: totalRetestesVencidos(retestes), anotacoesVencidas: anotacoesVencidas(), horas: perfil && perfil.horas });
}
export function tipoHoje() { return tipoDeHoje(numerosDeHoje()); }
// O que o app consegue marcar sozinho em cada passo (o resto a pessoa marca)
function autoDoDia() {
    const inicioHoje = new Date(); inicioHoje.setHours(0, 0, 0, 0);
    const deHoje = (h) => h && Number(h.ultimaData) >= inicioHoje.getTime();
    atualizarFilaDoDia(questoes, historico);
    const fila = filaDeHoje();
    const b = lerBloco();
    const r = b ? resumoDoBloco(questoes, historico, b) : null;
    const n = numerosDeHoje();
    let novasHoje = 0, refeitasHoje = 0;
    questoes.forEach((q) => {
        const h = historico[String(q.id)];
        if (!deHoje(h)) return;
        if (b && q.materia === b.materia && q.assunto === b.assunto && (h.tentativas || 0) <= 1) novasHoje++;
        if ((h.erros || 0) > 0 && (h.tentativas || 0) >= 2) refeitasHoje++;
    });
    const simuladoHoje = (homeSimulados || lerSimuladosLocais()).some((x) => x && x.em && new Date(x.em) >= inicioHoje);
    return {
        revisar: fila.total ? fila.restantes.length === 0 : true,
        'erros-bloco': Boolean(r && r.erros === 0),
        questoes: Boolean(r && (novasHoje >= 5 || r.novas === 0)),
        caderno: n.cadernoAberto === 0 || diagnosticadosHoje() >= Math.min(5, n.cadernoAberto),
        refazer: n.cadernoAberto === 0 || refeitasHoje >= 5,
        anotacoes: situacaoDoLote().faltam === 0, // v258: o lote do dia, não todas as vencidas
        __anotacoes: situacaoDoLote(),
        retestes: totalRetestesVencidos(retestes) === 0,
        simulado: simuladoHoje,
        // v255: questões travadas viram o passo "Reestudar" (nos dias de assunto novo e de erros)
        __reestudar: (() => { liberarTravadasPorEstudo(); const l = assuntosParaReestudar(questoes, historico); return l.length ? { n: l.reduce((a, x) => a + x.n, 0), assunto: l[0].assunto, nAssunto: l[0].n } : null; })()
    };
}
function resultadoDoDia() {
    const inicioHoje = new Date(); inicioHoje.setHours(0, 0, 0, 0);
    let respondidas = 0, errosCerteza = 0;
    Object.values(historico).forEach((h) => {
        if (!h || Number(h.ultimaData) < inicioHoje.getTime()) return;
        respondidas++;
        if (h.ultimaResposta === 'errado' && h.ultimaConfianca === 'certeza') errosCerteza++;
    });
    return { respondidas, errosCerteza, missoes: (missoesPorDia(1)[0] || {}).lab + (missoesPorDia(1)[0] || {}).bolso || 0 };
}
// ---------- Retrato diário (IA analista, 12/2026) ----------
// A contagem de cada resposta é gravada na hora (responder e simulado). Aqui: a foto do dia, alguns
// segundos depois de responder e ao abrir o app (atributos, tipo do dia, missões), e o envio para a
// nuvem dos dias pendentes deste aparelho. Sem rede ou sem login: fica no aparelho para a próxima vez.
let timerRetrato = null;
let enviandoRetratos = false;
export function agendarRetrato(espera = 4000) {
    clearTimeout(timerRetrato);
    timerRetrato = setTimeout(() => {
        try {
            if (questoes.length) fotografarDia({ atributos: calcularAtributos(questoes, historico), missoes: missoesPorDia(1)[0] || null });
        } catch (e) { /* o retrato é medição: nunca atrapalha o estudo */ }
        enviarRetratos();
        sincronizarEstadoEstudo();
    }, espera);
}
// v287: um assunto virou estudado (ou deixou de ser): as questões dele voltam (ou saem) da revisão na hora
window.addEventListener('focopro:estudado', () => {
    const g = aplicarGuardadas(historico);
    const n = liberarTravadasPorEstudo(false);
    if (g.guardadas || g.voltaram || n) { salvarHistorico(historico); atualizarPlacar(historico, questoes); }
});

// v287: "Reestudar o assunto travado" some sozinho quando o assunto foi estudado depois do último erro
// (Aprendi, abertura do assunto ou cartões do assunto revisados). Antes, só o "Estudei" do Bloco liberava.
let idsCartoesDoAssunto = null;   // 'materia|assunto' -> [ids dos cartões]
async function prepararCartoesDoAssunto() {
    try {
        const lista = await assuntosComCartoes();
        idsCartoesDoAssunto = new Map(lista.map(x => [`${x.materia}|${x.assunto}`, x.cartoes.map(c => String(c.id))]));
    } catch (e) { idsCartoesDoAssunto = new Map(); }
    if (liberarTravadasPorEstudo(false)) { salvarHistorico(historico); atualizarPlacar(historico, questoes); }
}
// v290 (pedido dele): estudado = CONFIRMADO ("Aprendi" no fim da leitura, "Sim, estudei" no Bloco, "Já sei" na abertura,
// limpeza da revisão). Abrir ou ver cartões não conta mais. comCartoes: só para "já viu o assunto" (proposta da semana).
function quandoEstudouAssunto(materia, assunto, apr = lerAprendidos(), est = lerEstudados(), mem = lerMemoria(), comCartoes = false) {
    const k = `${materia}|${assunto}`;
    let ms = 0, dia = '';
    const a = apr[k]; if (a && a.data) { dia = a.data; ms = Math.max(ms, Number(a.em) || 0); }
    const e = est[idDoAssunto(k)]; if (e && e.sim) ms = Math.max(ms, Number(e.em) || 0);
    if (comCartoes) ((idsCartoesDoAssunto && idsCartoesDoAssunto.get(k)) || []).forEach((id) => {
        const c = mem[id]; if (!c) return;
        ms = Math.max(ms, Number(c.em) || 0);
        const ult = Array.isArray(c.hist) && c.hist.length ? c.hist[c.hist.length - 1].d : c.visto;
        if (ult && ult > dia) dia = ult;
    });
    return { ms, dia };
}
function liberarTravadasPorEstudo(salvar = true) {
    if (!questoes.length) return 0;
    const apr = lerAprendidos(), est = lerEstudados(), mem = lerMemoria();
    const n = liberarPorEstudo(historico, questoes, (m, a) => quandoEstudouAssunto(m, a, apr, est, mem));
    if (n && salvar) { salvarHistorico(historico); atualizarFilaDoDia(questoes, historico); atualizarPlacar(historico, questoes); }
    return n;
}

// v284: memória dos cartões, causas, itens do Laboratório e provas do mês na nuvem (js/sincronia.js)
let sincroniaUltima = 0;
async function sincronizarEstadoEstudo(forcar = false) {
    if (!usuarioAtual || navigator.onLine === false) return;
    if (!forcar && Date.now() - sincroniaUltima < 20000) return;   // no máximo a cada 20 s
    sincroniaUltima = Date.now();
    try { completarMapa(); } catch (e) { /* v289: missões do log entram no espelho que vai para a nuvem */ }
    try {
        const r = await sincronizar(usuarioAtual.id, { ler: lerEstadoNuvem, enviar: enviarEstadoNuvem });
        if (r && r.recebidos) {   // chegou coisa de outro aparelho: as causas mudam a agenda da revisão
            aplicarExclusoes(historico);
            salvarHistorico(historico);
            atualizarPlacar(historico, questoes);
        }
    } catch (e) { /* sincronia nunca atrapalha o estudo */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sincronizarEstadoEstudo(true); });
window.addEventListener('online', () => { sincronizarEstadoEstudo(true); });

async function enviarRetratos() {
    if (enviandoRetratos || !usuarioAtual || navigator.onLine === false) return;
    const pendentes = retratosPendentes();
    if (!pendentes.length) return;
    enviandoRetratos = true;
    try { if (await gravarRetratosNuvem(idDoAparelho(), pendentes)) marcarEnviados(pendentes); }
    finally { enviandoRetratos = false; }
}
window.addEventListener('online', () => { enviarRetratos(); });

function abrirAnotacoesApp() { import('./anotacoes.js').then(m => m.abrirAnotacoes()).catch(() => showToast("Não deu para abrir as Anotações. Atualize o app e tente de novo.")); }

function questoesParaRevisarHoje() {
    atualizarFilaDoDia(questoes, historico);
    return filaDeHoje().restantes;
}

// Semana passada (segunda a domingo), com o que o histórico guarda: dias estudados (exato) e
// as questões cuja última resposta caiu naquela semana. Aparece até ser dispensado ou a semana virar.
function resumoSemanaPassada() {
    const agora = new Date();
    const diaDaSemana = (agora.getDay() + 6) % 7; // 0 = segunda
    const inicioEsta = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - diaDaSemana);
    const inicioPassada = new Date(inicioEsta);
    inicioPassada.setDate(inicioPassada.getDate() - 7);
    const chave = diaLocal(inicioEsta);
    try { if (localStorage.getItem(CHAVE_SEMANA_DISPENSADA) === chave) return null; } catch (e) { /* segue */ }

    const de = inicioPassada.getTime(), ate = inicioEsta.getTime();
    let diasEstudados = 0;
    for (let i = 0; i < 7; i++) {
        const d = new Date(inicioPassada);
        d.setDate(d.getDate() + i);
        if (carregarDiasDeEstudo().has(diaLocal(d))) diasEstudados++;
    }
    let trabalhadas = 0, certas = 0, dominadas = 0;
    Object.values(historico).forEach(h => {
        if (!h || !h.ultimaData || h.ultimaData < de || h.ultimaData >= ate) return;
        trabalhadas++;
        if (h.ultimaResposta === "certo") certas++;
        if (h.status === "dominada") dominadas++;
    });
    if (!diasEstudados && !trabalhadas) return null;
    return { chave, diasEstudados, trabalhadas, pct: trabalhadas ? Math.round(certas * 100 / trabalhadas) : 0, dominadas };
}

// v261 (acabamento): vibração curta ao responder, só no celular que suporta (Android). Desliga com
// "reduzir movimento" do sistema. Acerto: um toque; erro: dois toques.
function vibrarResposta(acertou) {
    try {
        if (!navigator.vibrate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        navigator.vibrate(acertou ? 18 : [28, 60, 28]);
    } catch (e) { /* sem vibração */ }
}
// v260 (acabamento): "Boa tarde · quinta, 10/12" no topo do cartão de hoje
function saudacaoDoDia(agora = new Date()) {
    const h = agora.getHours();
    const oi = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const dia = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }).replace('-feira', '');
    return `${oi} · ${dia}`;
}
function colocarCartaoHoje() {
    if (!container || listaEspecial) return;
    const antigo = container.querySelector(".cartao-hoje");
    // Busca/filtro sem resultado: o cartão "Hoje" some para não contradizer o aviso de lista vazia
    if (!usuarioAtual || foco || simulado || !questoes.length || container.querySelector(".aviso-vazio")) {
        if (antigo) antigo.remove();
        aplicarHomeNova();
        return;
    }
    const revisar = questoesParaRevisarHoje();
    const fila = filaDeHoje();
    const meta = atualizarMetaNaTela(historico);
    const semana = resumoSemanaPassada();

    // Cartão em passos (opção C, 12/11/2026): 1 Revisão → 2 Novas, com a barra do passo atual.
    const totalRev = Math.max(fila.total || 0, revisar.length);
    const feitasRev = Math.max(0, totalRev - revisar.length);
    const naRevisao = revisar.length > 0;
    // v253: o passo 2 é o miolo do tipo de hoje (motor do dia); em dia de assunto novo continua "Novas"
    const tHoje = tipoHoje();
    const infoHoje = TIPOS[tHoje.tipo];
    const sitHoje = situacaoDoDia(tHoje.tipo, autoDoDia());
    const MIOLO_CURTO = { erros: 'Caderno de erros', reteste: 'Anotações e retestes', simulado: 'Simulado', leve: '1 cartão' };
    const textoNovas = tHoje.tipo !== 'novo' ? MIOLO_CURTO[tHoje.tipo] : (meta && meta.meta ? `Novas · até ${meta.meta}` : "Novas");
    const passo1 = totalRev
        ? (naRevisao ? `Revisão · ${totalRev}` : `Revisão ${icone("certo")}`)
        : "Revisão · nada hoje";
    let barra, textoBarra, botao;
    if (naRevisao) {
        barra = Math.round(feitasRev * 100 / totalRev);
        textoBarra = `${feitasRev} de ${totalRev} ${totalRev === 1 ? "revisada" : "revisadas"}`;
        botao = feitasRev ? "Continuar a revisão" : "Começar a revisão";
    } else if (tHoje.tipo !== 'novo') {
        barra = Math.round(sitHoje.feitos * 100 / sitHoje.passos.length);
        textoBarra = `${totalRev ? 'Revisão feita. ' : ''}Agora: ${MIOLO_CURTO[tHoje.tipo].toLowerCase()} (${sitHoje.feitos} de ${sitHoje.passos.length} passos).`;
        botao = "Ver os passos de hoje";
    } else {
        barra = meta && meta.meta ? Math.min(100, Math.round(meta.feitas * 100 / meta.meta)) : 0;
        textoBarra = meta && meta.meta ? `${Math.min(meta.feitas, meta.meta)} de ${meta.meta} hoje` : (totalRev ? "Revisão feita. Agora, as questões novas." : "Nada para revisar hoje. Siga com as questões novas.");
        botao = "Questões novas";
    }

    const textoSemana = semana ? `
        <div class="hoje-semana">
            <p><strong>Semana passada:</strong> você estudou ${semana.diasEstudados} de 7 dias e trabalhou ${semana.trabalhadas} ${semana.trabalhadas === 1 ? "questão" : "questões"}${semana.trabalhadas ? ` (${semana.pct}% certas na última tentativa)` : ""}.${semana.dominadas ? ` ${semana.dominadas} ${semana.dominadas === 1 ? "virou Dominada" : "viraram Dominadas"}.` : ""}</p>
            <button type="button" class="btn-fechar-aviso hoje-semana-fechar" data-chave="${esc(semana.chave)}" aria-label="Dispensar o resumo da semana">${icone("fechar")}</button>
        </div>` : "";

    const caixa = document.createElement("section");
    caixa.className = "cartao-hoje";
    caixa.setAttribute("aria-label", "Hoje");
    // v265 (acabamento): todos os passos feitos (inclusive o Fechamento) → cartão de dia concluído
    if (sitHoje.passos.length && sitHoje.feitos === sitHoje.passos.length) {
        const ini = new Date(); ini.setHours(0, 0, 0, 0);
        const deHoje = Object.values(historico).filter(h => h && (h.ultimaData || 0) >= ini.getTime());
        const certas = deHoje.filter(h => h.ultimaResposta === 'certo').length;
        const amanha = new Date(); amanha.setDate(amanha.getDate() + 1);
        const tAmanha = MODELO_SEMANA[amanha.getDay()];
        caixa.classList.add("hoje-concluido");
        caixa.innerHTML = `
        <p class="hoje-rotulo">${esc(saudacaoDoDia())}</p>
        <div class="hoje-ok-selo" aria-hidden="true">${icone("certo")}</div>
        <h2 class="hoje-titulo">Dia concluído</h2>
        <p class="hoje-texto">${deHoje.length ? `${deHoje.length} ${deHoje.length === 1 ? "questão" : "questões"} hoje · ${Math.round(certas * 100 / deHoje.length)}% certas na última resposta.` : "Todos os passos de hoje feitos."} Descanse: o que você fez hoje volta no dia certo.</p>
        <button type="button" class="hoje-tipo" aria-label="Ver os passos de hoje">${icTipo(tAmanha)}<span>Amanhã (${esc(NOMES_DIA[amanha.getDay()].toLowerCase())}): <b>${esc(TIPOS[tAmanha].dia)}</b>, pelo modelo da semana</span><span class="hoje-tipo-ver">›</span></button>
        ${textoSemana}`;
        if (antigo) antigo.replaceWith(caixa);
        else container.prepend(caixa);
        aplicarHomeNova();
        return;
    }
    caixa.innerHTML = `
        <p class="hoje-rotulo">${esc(saudacaoDoDia())}</p>
        <h2 class="hoje-titulo">Seu treino de hoje</h2>
        <button type="button" class="hoje-tipo" aria-label="Ver os passos de hoje">${icTipo(tHoje.tipo)}<span>Hoje: <b>${esc(infoHoje.dia)}</b> · ${sitHoje.feitos} de ${sitHoje.passos.length} passos</span><span class="hoje-tipo-ver">›</span></button>
        <div class="hoje-passos">
            <span class="hoje-passo${naRevisao ? " ativo" : " feito"}"><b>1</b>${passo1}</span>
            <span class="hoje-passo-linha" aria-hidden="true"></span>
            <span class="hoje-passo${naRevisao ? "" : " ativo"}"><b>2</b>${esc(textoNovas)}</span>
        </div>
        <div class="hoje-barra" aria-hidden="true"><i style="width:${barra}%"></i></div>
        <p class="hoje-texto">${esc(textoBarra)}</p>
        <button type="button" class="btn-primary hoje-continuar" data-tipo="${!naRevisao && tHoje.tipo !== 'novo' ? 'passos' : ''}">${icone("play")}${esc(botao)}</button>
        ${textoSemana}`;
    if (antigo) antigo.replaceWith(caixa);
    else container.prepend(caixa);
    aplicarHomeNova();
}

// ---------- Home nova (piloto, v192) ----------
// Opção em "Ferramentas": liga o painel (ontem, onde melhorar, semana) logo abaixo do cartão de hoje e
// esconde a lista de questões enquanto não houver busca nem filtro. A Home atual continua o padrão.

async function atualizarDadosHome() {
    if (homeCarregando || (homeCache && Date.now() - homeCache.em < 60000)) return;
    homeCarregando = true;
    try {
        const dados = await carregarRespostasRecentes(7);
        if (dados && Array.isArray(dados.linhas)) homeCache = { em: Date.now(), linhas: juntarComPendentes(dados.linhas, respostasPendentesNaFila()).linhas, jaVistas: dados.jaVistas };
    } catch (e) { /* sem conexão: o painel usa os dados do aparelho */ }
    try {
        const nuvem = usuarioAtual ? await listarSimuladosNuvem() : null;
        homeSimulados = mesclarSimulados(lerSimuladosLocais(), nuvem);
    } catch (e) { /* fica com o que há no aparelho */ }
    homeCarregando = false;
    if (homeCache || homeSimulados) aplicarHomeNova(true);
}

function aplicarHomeNova(semBuscar = false) {
    if (!container) return;
    const caixa = container.querySelector(".cartao-hoje");
    let painel = container.querySelector(".home-painel");
    const ligada = homeNovaLigada && Boolean(caixa) && !algumFiltroAtivo();
    container.classList.toggle("home-piloto", ligada && !exploracaoAberta);
    if (!ligada) { if (painel) painel.remove(); return; }
    const agora = Date.now();
    const usaNuvem = homeCache && agora - homeCache.em < 10 * 60000;
    const base = usaNuvem ? { linhas: homeCache.linhas, jaVistas: homeCache.jaVistas } : dadosLocaisMeuDia(respostasPendentesNaFila(), historico);
    const dias = resumirPorDia(base.linhas, base.jaVistas, 1, agora);
    const labHoje = missoesPorDia(1, agora)[0];
    const dados = { hoje: dias[dias.length - 1], missoes: labHoje.lab + labHoje.bolso, exploracaoAberta };
    if (!painel) {
        painel = document.createElement("section");
        painel.className = "home-painel";
        painel.setAttribute("aria-label", "Painel de estudo");
        caixa.after(painel);
    }
    painel.innerHTML = htmlHomePainel(dados);
    if (!semBuscar) atualizarDadosHome();
}

const btnHomeNova = criarBotaoSidebar("");
function rotuloHomeNova() { btnHomeNova.firstElementChild.textContent = `Home nova (teste): ${homeNovaLigada ? "ligada" : "desligada"}`; }
btnHomeNova.title = "Mostra ontem, onde melhorar e a semana na tela inicial, no lugar da lista de questões. Dá para desligar a qualquer momento.";
rotuloHomeNova();
if (gavetaFerramentas) gavetaFerramentas.insertBefore(btnHomeNova, antesDoSair);
btnHomeNova.addEventListener("click", () => {
    homeNovaLigada = !homeNovaLigada;
    exploracaoAberta = false;
    try { localStorage.setItem(CHAVE_HOME_NOVA, homeNovaLigada ? "1" : "0"); } catch (e) { /* segue */ }
    rotuloHomeNova();
    aplicarFiltros();
});

// "Continuar": a revisão do dia primeiro, depois as novas da lista atual (filtros e ordem de estudo)
function continuarHoje() {
    const revisar = questoesParaRevisarHoje();
    const idsRevisar = new Set(revisar.map(q => String(q.id)));
    const novas = ordenarParaEstudo(filtrarQuestoes()).filter(q => !jaRespondeu(q.id) && !idsRevisar.has(String(q.id)));
    const lista = [...revisar, ...novas];
    if (!lista.length) {
        showToast("Você já respondeu todas as questões desta lista. Mude os filtros ou use Resolver Novamente.", "info", 4000);
        return;
    }
    entrarFoco(lista, { titulo: revisar.length ? "Hoje · revisão primeiro" : "Hoje", silencioso: true });
}

if (container) {
    container.addEventListener("click", (e) => {
        if (e.target.closest(".hoje-tipo") || e.target.closest('.hoje-continuar[data-tipo="passos"]')) { document.getElementById('btn-bloco-dia')?.click(); return; }
        if (e.target.closest(".hoje-continuar")) { continuarHoje(); return; }
        // v192: Home nova
        if (e.target.closest(".home-explorar")) { exploracaoAberta = !exploracaoAberta; aplicarHomeNova(true); return; }
        if (e.target.closest(".home-simulados")) { const b = document.getElementById("btn-painel-simulado"); if (b) b.click(); return; }
        if (e.target.closest(".home-meu-dia")) { const b = document.getElementById("btn-meu-dia"); if (b) b.click(); return; }
        const verErros = e.target.closest(".home-caderno");
        if (verErros) { abrirCadernoApp({ materia: verErros.dataset.materia, assunto: verErros.dataset.assunto }); return; }
        const fechar = e.target.closest(".hoje-semana-fechar");
        if (fechar) {
            try { localStorage.setItem(CHAVE_SEMANA_DISPENSADA, fechar.dataset.chave); } catch (err) { /* segue */ }
            const caixa = fechar.closest(".hoje-semana");
            if (caixa) caixa.remove();
            return;
        }
        if (e.target.closest(".btn-limpar-vazio") && btnTodas) btnTodas.click();
    });
}

// ---- Explicações que funcionam no toque (antes eram só dicas de mouse) ----
const explicacoesDesempenho = document.querySelectorAll("[data-explicacao]");
const textoExplicacao = document.getElementById("explicacao-desempenho");
let explicacaoAberta = null;
const TEXTO_DICA_TOQUE = textoExplicacao ? textoExplicacao.textContent : "";
explicacoesDesempenho.forEach(el => {
    const alternar = () => {
        if (!textoExplicacao) return;
        if (explicacaoAberta === el) {
            textoExplicacao.textContent = TEXTO_DICA_TOQUE;
            textoExplicacao.classList.add("dica-toque");
            el.setAttribute("aria-expanded", "false");
            explicacaoAberta = null;
            return;
        }
        if (explicacaoAberta) explicacaoAberta.setAttribute("aria-expanded", "false");
        textoExplicacao.textContent = el.dataset.explicacao;
        textoExplicacao.classList.remove("dica-toque");
        el.setAttribute("aria-expanded", "true");
        explicacaoAberta = el;
    };
    el.addEventListener("click", alternar);
    el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(); }
    });
});
// ==================== FIM: 16. HOJE ====================

// (Aprender: tela de matérias e assuntos, modo leitura e o plano da semana: agora em js/aprender-app.js)

// (Menu lateral, barra recolhível (computador), logo e as telas Revisões e Caderno: agora em js/menu.js)
