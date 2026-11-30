// ============================================================
// js/ui.js - Renderização e Manipulação da Interface (FocoPro)
// ============================================================

import { carregarDiasDeEstudo, diaLocal } from './storage.js';
import { atualizarNivelConta } from './conta.js';
import { renderizarPersonagem } from './personagem.js';
import { venceHoje, somarDias, atualizarFilaDoDia, naFila, filaDeHoje, TETO_DIARIO } from './revisao.js';
import { NIVEIS, ORDEM_MACROS } from './api.js';
import { atualizarMetaNaTela } from './primeiros-passos.js';
import { icone, iconeDaMateria } from './icones.js';

// Matéria "a reforçar": abaixo deste % de acerto, com pelo menos esta quantidade de respostas
// (sem o mínimo, 1 erro em 1 questão já marcaria a matéria como crítica)
const LIMITE_CRITICO = 60;
const MIN_RESPOSTAS_CRITICO = 5;

// ---------- 1. UTILITÁRIOS DE TEXTO E SEGURANÇA ----------
export function esc(texto) {
    if (texto === null || texto === undefined) return "";
    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

export function formatarTempo(segundos) {
    if (isNaN(segundos) || segundos < 0) return "00:00";
    const min = Math.floor(segundos / 60);
    const seg = segundos % 60;
    return String(min).padStart(2, '0') + ":" + String(seg).padStart(2, '0');
}

// ---------- 2. NORMALIZADOR UNIVERSAL DE ALTERNATIVAS E GABARITO ----------
export function obterOpcoes(q) {
    const fonteAlternativas = q ? (q.alternativas || q.opcoes) : null;
    if (!fonteAlternativas) return [];

    // Caso 1: Alternativas em formato de Array
    if (Array.isArray(fonteAlternativas)) {
        const textosLimpos = fonteAlternativas.map(x => String(x).trim());
        const lowers = textosLimpos.map(x => x.toLowerCase());

        // Detecta questões de Certo / Errado em Array
        const ehCertoErrado = textosLimpos.length === 2 &&
            lowers.every(l => l === "certo" || l === "correto" || l === "errado" || l === "incorreto");

        if (ehCertoErrado) {
            return textosLimpos.map(texto => {
                const l = (texto.toLowerCase() === "certo" || texto.toLowerCase() === "correto") ? "C" : "E";
                return { letra: l, texto };
            });
        }

        // Múltipla escolha em Array (com ou sem prefixo "A) ")
        return textosLimpos.map((texto, i) => {
            const matchPrefixo = /^([A-Ea-e])\s*[\)\.\-:]\s+(.*)$/.exec(texto);
            if (matchPrefixo) {
                return { letra: matchPrefixo[1].toUpperCase(), texto: matchPrefixo[2].trim() };
            }
            return { letra: String.fromCharCode(65 + i), texto };
        });
    }

    // Caso 2: Alternativas em formato de Objeto { A: "...", B: "..." }
    if (typeof fonteAlternativas === "object") {
        return Object.entries(fonteAlternativas).map(([letra, texto]) => ({
            letra: String(letra).trim().toUpperCase(),
            texto: String(texto).trim()
        }));
    }

    return [];
}

export function gabaritoDe(q) {
    if (!q) return "A";
    const gabFonte = q.gabarito || q.resposta_correta;
    if (!gabFonte) return "A";

    const opcoes = obterOpcoes(q);
    const gabRaw = String(gabFonte).trim();
    const gabLower = gabRaw.toLowerCase();

    // 1. Compara pelo texto completo da alternativa
    const porTexto = opcoes.find(op => op.texto.toLowerCase() === gabLower);
    if (porTexto) return porTexto.letra;

    // 2. Compara pela letra exata da opção
    const porLetra = opcoes.find(op => op.letra === gabRaw.toUpperCase());
    if (porLetra) return porLetra.letra;

    // 3. Sinônimos de Certo / Errado
    if (gabLower === "certo" || gabLower === "correto" || gabLower === "c") {
        const opC = opcoes.find(op => op.letra === "C" || op.texto.toLowerCase() === "certo");
        return opC ? opC.letra : "C";
    }
    if (gabLower === "errado" || gabLower === "incorreto" || gabLower === "e") {
        const opE = opcoes.find(op => op.letra === "E" || op.texto.toLowerCase() === "errado");
        return opE ? opE.letra : "E";
    }

    // 4. Fallback caso o gabarito venha como "A) Texto"
    const matchPrefixo = /^([A-Ea-e])\s*[\)\.\-:]/.exec(gabRaw);
    if (matchPrefixo) return matchPrefixo[1].toUpperCase();

    return gabRaw.charAt(0).toUpperCase();
}

// U9: a questão só conhece o gabarito depois de corrigida no servidor (ou se o histórico já
// guardou o gabarito revelado). Sem ele, nada deve ser pintado como "certo" — gabaritoDe()
// ainda devolve "A" por compatibilidade, então quem revela precisa conferir isto antes.
export function temGabarito(q) {
    return Boolean(q && String(q.gabarito || q.resposta_correta || '').trim());
}

export function textoGabaritoDe(q) {
    const opcoes = obterOpcoes(q);
    const letra = gabaritoDe(q);
    const opCorreta = opcoes.find(op => op.letra === letra);
    if (opCorreta) {
        return (opCorreta.texto === "Certo" || opCorreta.texto === "Errado")
            ? opCorreta.texto
            : `${opCorreta.letra}) ${opCorreta.texto}`;
    }
    return String(q.gabarito || q.resposta_correta || letra);
}

// ---------- 3. COMPONENTES DE INTERFACE ----------
// opcoes.rotulo(valor): texto mostrado no lugar do valor cru (ex.: nível 1 → "Iniciante")
// opcoes.numerico: ordena 1, 2, 3... em vez de alfabético
// opcoes.semContagem: só o nome na opção (a contagem fica na Cobertura do edital)
// opcoes.mostrarTotal: põe o total de questões na opção "Todos" (só o filtro de nível usa,
// para o número não se repetir em todos os filtros)
export function preencherSelect(selectElement, textoPadrao, propriedade, listaQuestoes, opcoes = {}) {
    if (!selectElement) return;
    const { rotulo = (v) => v, numerico = false, mostrarTotal = false, semContagem = false } = opcoes;
    const contagem = {};
    listaQuestoes.forEach(q => {
        const val = q[propriedade];
        if (val) contagem[val] = (contagem[val] || 0) + 1;
    });

    selectElement.innerHTML = `<option value="">${esc(textoPadrao)}${mostrarTotal ? ` (${listaQuestoes.length})` : ''}</option>`;
    Object.keys(contagem)
        .sort((a, b) => numerico ? Number(a) - Number(b) : a.localeCompare(b, 'pt-BR'))
        .forEach(valor => {
            const opt = document.createElement("option");
            opt.value = valor;
            opt.textContent = semContagem ? rotulo(valor) : `${rotulo(valor)} (${contagem[valor]})`;
            selectElement.appendChild(opt);
        });
}

// Filtro de assunto dependente da matéria. Com matéria escolhida: só os assuntos dela.
// Sem matéria: todos, agrupados por matéria (<optgroup>), na ordem dos 9 pilares.
// Devolve true se o assunto "selecionado" continua existindo na lista nova.
export function preencherSelectAssunto(selectElement, listaQuestoes, materia, ordemMacros, selecionado = "") {
    if (!selectElement) return false;
    const base = materia ? listaQuestoes.filter(q => q.materia === materia) : listaQuestoes;

    const porMacro = {}; // { macro: { assunto: contagem } }
    base.forEach(q => {
        const assunto = String(q.assunto || '').trim();
        if (!assunto) return;
        const macro = q.materia || 'Geral';
        if (!porMacro[macro]) porMacro[macro] = {};
        porMacro[macro][assunto] = (porMacro[macro][assunto] || 0) + 1;
    });

    const ordenarAssuntos = obj => Object.entries(obj).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
    // Só o nome na lista (05/11/2026); a contagem vai em data-n, para o seletor com busca agrupar os assuntos pequenos
    const opcao = ([assunto, n]) => `<option value="${esc(assunto)}" data-n="${n}">${esc(assunto)}</option>`;

    let html = `<option value="">Todos os assuntos</option>`;
    if (materia) {
        html += ordenarAssuntos(porMacro[materia] || {}).map(opcao).join('');
    } else {
        const extras = Object.keys(porMacro).filter(m => !ordemMacros.includes(m)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        [...ordemMacros.filter(m => porMacro[m]), ...extras].forEach(macro => {
            html += `<optgroup label="${esc(macro)}">${ordenarAssuntos(porMacro[macro]).map(opcao).join('')}</optgroup>`;
        });
    }
    selectElement.innerHTML = html;

    const alvo = String(selecionado || '').toLowerCase();
    const existe = !alvo || [...selectElement.options].some(o => o.value.toLowerCase() === alvo);
    if (alvo && existe) selectElement.value = [...selectElement.options].find(o => o.value.toLowerCase() === alvo).value;
    return existe;
}

// Classifica a questão em 3 categorias simples para o filtro de status:
// "nao-respondida", "acertei" ou "errei" (questão superada depois de errar conta como "acertei").
export function obterCategoriaStatus(qId, historico) {
    const h = historico[String(qId)] || historico[qId];
    if (!h || !h.tentativas) return 'nao-respondida';
    const ehErroAtivo = h.status === 'erro' || (h.ultimaResposta === 'errado' && h.status !== 'superado');
    return ehErroAtivo ? 'errei' : 'acertei';
}
// ==================== FIM ====================

export function atualizarChipTag(chipTagElement, tag) {
    if (!chipTagElement) return;
    if (!tag) {
        chipTagElement.hidden = true;
        chipTagElement.innerHTML = "";
        return;
    }
    chipTagElement.hidden = false;
    chipTagElement.innerHTML = `<span>Filtro ativo por assunto: <strong>${esc(tag)}</strong></span> <button type="button" id="btn-limpar-tag" class="btn-limpar-tag">${icone("fechar")}Remover</button>`;
}

// ---------- Cobertura do Edital (U11) ----------
// Mostra, por matéria macro, quantas questões o banco já tem em cada tópico padronizado
// (questao.assunto). Tópicos com 0 questões ficam destacados: são os buracos do edital.
// ordemMacros: array com o nome das 9 matérias-macro, só pra decidir a ordem de exibição.
// A contagem em si vem 100% das questões carregadas — cada assunto que já existe no banco
// aparece com a contagem real, em vez de comparar contra uma lista fixa de tópicos (que não
// tem como acompanhar assuntos já ricos e específicos vindos prontos da importação).
export function renderizarCoberturaEdital(container, ordemMacros, listaQuestoes) {
    if (!container) return;

    const porMacro = {}; // { macro: { assunto: contagem } }
    listaQuestoes.forEach(q => {
        const macro = String(q.materia || 'Geral').trim() || 'Geral';
        const assunto = String(q.assunto || '').trim() || macro;
        if (!porMacro[macro]) porMacro[macro] = {};
        porMacro[macro][assunto] = (porMacro[macro][assunto] || 0) + 1;
    });

    if (Object.keys(porMacro).length === 0) {
        container.innerHTML = `<p class="modal-mensagem">Nenhuma questão carregada ainda.</p>`;
        return;
    }

    // As 9 matérias-macro conhecidas vêm primeiro, na ordem de sempre; qualquer matéria
    // "extra" que apareça nas questões (fora das 9) vai depois, em ordem alfabética.
    const extras = Object.keys(porMacro)
        .filter(m => !ordemMacros.includes(m))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const macrosOrdenadas = [...ordemMacros.filter(m => porMacro[m]), ...extras];

    const partes = macrosOrdenadas.map(macro => {
        const assuntos = porMacro[macro];
        const totalMacro = Object.values(assuntos).reduce((a, b) => a + b, 0);
        const linhas = Object.entries(assuntos)
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
            .map(([assunto, n]) => `<li><span>${esc(assunto)}</span><span class="cobertura-contagem">${n}</span></li>`)
            .join('');
        return `
            <details class="cobertura-macro">
                <summary>${esc(macro)} <span class="cobertura-contagem">${totalMacro}</span></summary>
                <ul class="cobertura-lista">${linhas}</ul>
            </details>
        `;
    });

    // Bancas: a contagem saiu do filtro e fica aqui (05/11/2026)
    const porBanca = {};
    listaQuestoes.forEach(q => {
        const b = String(q.bancaExibida || '').trim();
        if (b) porBanca[b] = (porBanca[b] || 0) + 1;
    });
    const bancas = Object.entries(porBanca).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    if (bancas.length) {
        partes.push(`
            <details class="cobertura-macro">
                <summary>Por banca <span class="cobertura-contagem">${bancas.length}</span></summary>
                <ul class="cobertura-lista">${bancas.map(([b, n]) => `<li><span>${esc(b)}</span><span class="cobertura-contagem">${n}</span></li>`).join('')}</ul>
            </details>
        `);
    }

    container.innerHTML = partes.join('');
}

export function classificarStatus(qId, historico) {
    const h = historico[String(qId)] || historico[qId];
    if (!h || !h.tentativas) return { texto: "Não respondida", classe: "badge-neutro" };

    if (venceHoje(h) && naFila(qId)) return { texto: "Revisar hoje", classe: "badge-alerta" };
    if (venceHoje(h)) return { texto: "Na revisão", classe: "badge-alerta" };
    // Errou: diz o que vai acontecer, sem julgar (antes: "Caderno de Erros ❌" em vermelho)
    if (h.excluidaRevisao) return { texto: "Fora da revisão", classe: "badge-neutro" };
    if (h.status === 'erro') return { texto: h.revisaoEm === somarDias(diaLocal(), 1) ? "Volta amanhã" : "Na revisão", classe: "badge-alerta" };
    if (h.status === 'dominada') return { texto: "Dominada", classe: "badge-sucesso" };
    if (h.status === 'superado') return { texto: "Superada", classe: "badge-sucesso" };
    if (h.status === 'duvida') return { texto: "Acertou na dúvida", classe: "badge-alerta" };
    return { texto: "Em aprendizado", classe: "badge-alerta" };
}

// ---------- 4. ATUALIZAÇÃO DO PLACAR E DASHBOARD ----------
export function atualizarPlacar(historico, questoes) {
    if (!historico) historico = {};
    if (!questoes) questoes = [];
    atualizarFilaDoDia(questoes, historico);

    let totalAcertos = 0;
    let totalErros = 0;
    let qtdCadernoErros = 0;
    const materiasMap = {};

    const questoesPorId = new Map();
    questoes.forEach(q => {
        const idStr = String(q.id);
        questoesPorId.set(idStr, q);
        const mat = q.materia || "Geral";
        if (!materiasMap[mat]) {
            materiasMap[mat] = { respondidas: 0, acertos: 0, erros: 0, total: 0 };
        }
        materiasMap[mat].total++;
    });

    // Contabiliza todo o histórico (mesmo se alguma questão for de outra lista)
    Object.entries(historico).forEach(([idKey, h]) => {
        if (!h || typeof h !== 'object') return;
        const ac = Number(h.acertos || 0);
        const er = Number(h.erros || 0);
        const tent = Number(h.tentativas || 0);

        const qAssociada = questoesPorId.get(String(idKey));
        const mat = qAssociada ? (qAssociada.materia || "Geral") : (h.materia || "Geral");

        if (tent > 0 || ac > 0 || er > 0 || h.ultimaResposta) {
            totalAcertos += ac;
            totalErros += er;

            if (!materiasMap[mat]) {
                materiasMap[mat] = { respondidas: 0, acertos: 0, erros: 0, total: 1 };
            }
            materiasMap[mat].respondidas++;
            materiasMap[mat].acertos += ac;
            materiasMap[mat].erros += er;
        }

        // Contador do botão "Revisar hoje": questões cuja revisão vence hoje (ou já venceu)
        if (qAssociada && venceHoje(h) && naFila(idKey)) {
            qtdCadernoErros++;
        }
    });

    const elAcertos = document.getElementById("stat-acertos");
    const elErros = document.getElementById("stat-erros");
    const elContadorRevisao = document.getElementById("contador-revisao");

    if (elAcertos) elAcertos.innerText = totalAcertos;
    if (elErros) elErros.innerText = totalErros;
    // singular quando for 1 ("1 acerto", "1 erro")
    const rotuloAcertos = document.getElementById("rotulo-acertos");
    const rotuloErros = document.getElementById("rotulo-erros");
    if (rotuloAcertos) rotuloAcertos.textContent = totalAcertos === 1 ? "acerto" : "acertos";
    if (rotuloErros) rotuloErros.textContent = totalErros === 1 ? "erro" : "erros";

    // Placar rápido do topo (celular)
    const elMiniAcertos = document.getElementById("mini-acertos");
    const elMiniErros = document.getElementById("mini-erros");
    if (elMiniAcertos) elMiniAcertos.textContent = totalAcertos;
    if (elMiniErros) elMiniErros.textContent = totalErros;
    if (elContadorRevisao) {
        elContadorRevisao.innerText = qtdCadernoErros;
        elContadorRevisao.parentElement.classList.toggle('tem', qtdCadernoErros > 0);
        const f = filaDeHoje();
        const fora = Math.max(0, (f.venciam || 0) - f.total);
        elContadorRevisao.parentElement.title = `Fila de hoje: no máximo ${TETO_DIARIO} questões${fora ? `. Outras ${fora} esperam no Caderno de erros` : ''}`;
    }

    // --- Os 3 números: sequência, cobertura e matérias a reforçar ---
    const sequencia = calcularSequencia(carregarDiasDeEstudo());
    const cobertura = calcularCobertura(questoes, historico);
    const criticas = Object.keys(materiasMap).filter(mat => ehMateriaCritica(materiasMap[mat]));

    definirTexto("stat-sequencia", sequencia.atual);
    const rotuloSeq = document.getElementById("rotulo-sequencia");
    if (rotuloSeq) rotuloSeq.textContent = sequencia.atual === 1 ? "dia" : "dias";
    definirTexto("stat-sequencia-detalhe",
        sequencia.recorde === 0 ? "responda 1 questão"
            : sequencia.atual > 0 && !sequencia.estudouHoje ? "responda hoje!"
            : sequencia.folgaRecente ? "folga da semana usada" : `recorde ${sequencia.recorde}`);
    definirTexto("mini-sequencia", sequencia.atual);
    const miniSeq = document.getElementById("mini-sequencia");
    if (miniSeq) miniSeq.classList.toggle("apagada", !sequencia.estudouHoje);

    definirTexto("stat-cobertura", cobertura.total ? `${cobertura.percentual}%` : "—");
    definirTexto("stat-cobertura-detalhe", `${cobertura.feitas} de ${cobertura.total} feitas`);

    definirTexto("stat-criticas", criticas.length);
    // Sem nenhuma matéria com 5 respostas ainda, "nenhuma" enganaria: diz quando começa a contar
    const algumaAvaliada = Object.values(materiasMap).some(d => d.acertos + d.erros >= MIN_RESPOSTAS_CRITICO);
    definirTexto("stat-criticas-detalhe", criticas.length ? "abaixo de 60%" : (algumaAvaliada ? "nenhuma" : `após ${MIN_RESPOSTAS_CRITICO} respostas`));
    const cardCriticas = document.getElementById("card-criticas");
    if (cardCriticas) cardCriticas.classList.toggle("alerta", criticas.length > 0);

    renderizarDesempenhoMaterias(materiasMap, questoes, historico);
    atualizarNivelConta(questoes, historico); // nível da conta (pontos por domínio)
    renderizarPersonagem(questoes, historico); // v230: cartão do personagem (nível + 5 atributos)
    atualizarMetaNaTela(historico); // meta diária (some quando não há meta definida)
}

function definirTexto(id, valor) {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
}

function ehMateriaCritica(dados) {
    const respostas = dados.acertos + dados.erros;
    return respostas >= MIN_RESPOSTAS_CRITICO && (dados.acertos / respostas) * 100 < LIMITE_CRITICO;
}

// Dias seguidos com pelo menos 1 questão respondida, com 1 FOLGA por semana:
// um dia isolado sem estudo não zera a sequência, desde que a folga anterior tenha sido há
// 7 dias ou mais. Dois dias seguidos sem estudo zeram. (Faltar 1 dia não atrapalha a formação
// de um hábito; zerar por isso é o que faz muita gente largar — ver a análise de 28/10/2026.)
// "atual" e "recorde" contam dias ESTUDADOS (a folga não soma).
// Hoje ainda sem resposta não é folga: o dia não acabou.
export const DIAS_ENTRE_FOLGAS = 7;

export function calcularSequencia(dias, agora = new Date()) {
    const resultado = { atual: 0, recorde: 0, estudouHoje: dias.has(diaLocal(agora)), folgaRecente: false };
    if (dias.size === 0) return resultado;

    // Recorde: maior corrida na lista inteira, com a mesma regra da folga
    const emDias = (txt) => { const [a, m, d] = txt.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
    const ordenados = [...dias].map(emDias).sort((a, b) => a - b);
    let corrida = 1;
    let ultimaFolga = -Infinity;
    resultado.recorde = 1;
    for (let i = 1; i < ordenados.length; i++) {
        const salto = ordenados[i] - ordenados[i - 1];
        const folga = ordenados[i] - 1;
        if (salto === 1) {
            corrida++;
        } else if (salto === 2 && folga - ultimaFolga >= DIAS_ENTRE_FOLGAS) {
            corrida++;
            ultimaFolga = folga;
        } else {
            corrida = 1;
            ultimaFolga = -Infinity;
        }
        if (corrida > resultado.recorde) resultado.recorde = corrida;
    }

    // Atual: anda para trás a partir de hoje (ou de ontem, se hoje ainda não estudou)
    const cursor = new Date(agora);
    if (!resultado.estudouHoje) cursor.setDate(cursor.getDate() - 1);
    let diasAtras = resultado.estudouHoje ? 0 : 1;
    let folgaMaisRecente = null; // em "dias atrás"
    for (;;) {
        if (dias.has(diaLocal(cursor))) {
            resultado.atual++;
        } else {
            const anterior = new Date(cursor);
            anterior.setDate(anterior.getDate() - 1);
            const podeFolgar = resultado.atual > 0 || !resultado.estudouHoje;
            const longeDaUltima = folgaMaisRecente === null || diasAtras - folgaMaisRecente >= DIAS_ENTRE_FOLGAS;
            if (!podeFolgar || !longeDaUltima || !dias.has(diaLocal(anterior))) break;
            if (folgaMaisRecente === null) folgaMaisRecente = diasAtras;
        }
        cursor.setDate(cursor.getDate() - 1);
        diasAtras++;
    }
    resultado.folgaRecente = resultado.atual > 0 && folgaMaisRecente !== null && folgaMaisRecente < DIAS_ENTRE_FOLGAS;
    if (resultado.atual > resultado.recorde) resultado.recorde = resultado.atual;
    return resultado;
}

// % das questões do banco já respondidas pelo menos uma vez.
// (As tags atuais são livres demais para medir "assuntos": 376 tags para 194 questões,
// com marcadores como "pegadinha". Quando o banco tiver um campo de assunto padronizado,
// esta conta passa a ser a cobertura do edital.)
export function calcularCobertura(questoes, historico) {
    const total = questoes.length;
    const feitas = questoes.filter(q => {
        const h = historico[String(q.id)];
        return Boolean(h && (Number(h.tentativas) > 0 || Number(h.acertos) > 0 || Number(h.erros) > 0));
    }).length;
    return { total, feitas, percentual: total ? Math.round((feitas / total) * 100) : 0 };
}

// Painel "Por matéria": as 9 matérias sempre, na mesma ordem (é um mapa: o lugar de cada uma
// não muda). Cada linha mostra o % de acerto, quantas vencem na revisão hoje e quanto de cada
// nível já foi feito. As ainda não começadas aparecem como "não começou": dá para ver os buracos.
// Tocar numa matéria filtra as questões dela (app.js).
// Cada nível vira um quadradinho com a letra e a cor dele (as mesmas das etiquetas das questões)
const LETRA_NIVEL = { 1: 'I', 2: 'M', 3: 'A', 4: 'E' };

// Ícone de cada matéria (traços de um SVG 24x24; só desenho, sem texto)
const ICONE_MATERIA = {
    'Português': 'M4 20 12 4l8 16M7 14h10',
    'Raciocínio Lógico & Matemática': 'M5 4h14v16H5zM8 8h8M8 12h2M12 12h2M8 16h2M12 16h2',
    'Engenharia de Software & Agilidade': 'm8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14',
    'Desenvolvimento, POO & Linguagens': 'M9 4C6 4 6 6 6 8s0 3-2 4c2 1 2 2 2 4s0 4 3 4M15 4c3 0 3 2 3 4s0 3 2 4c-2 1-2 2-2 4s0 4-3 4',
    'Banco de Dados & Dados': 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
    'Arquitetura de TI & Nuvem': 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
    'Redes & Segurança da Informação': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    'Governança, Gestão & Projetos de TI': 'M9 4h6v3H9zM6 6h12v15H6zM9 12h6M9 16h4',
    'Sistemas Operacionais & Hardware': 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    'Direito Administrativo': 'M12 3v18M7 21h10M5 7h14M5 7l-2 6a3 3 0 0 0 4 0zM19 7l-2 6a3 3 0 0 0 4 0z',
    'Micro e Macroeconomia': 'M4 20h16M6 16v-4M10 16V8M14 16v-6M18 16V5',
    'Finanças': 'M4 17l5-5 4 4 7-8M15 8h5v5',
    'Contabilidade (COSIF)': 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h3',
    'Estatística e Econometria': 'M4 20h16M4 20V4M7 16l4-6 3 3 5-7',
    'Conhecimentos Bancários': 'M3 10h18L12 4zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18'
};
const ICONE_PADRAO = 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5';

const NOME_CURTO = {
    'Raciocínio Lógico & Matemática': 'RLM',
    'Engenharia de Software & Agilidade': 'Eng. Software',
    'Desenvolvimento, POO & Linguagens': 'Desenv. e POO',
    'Banco de Dados & Dados': 'Banco de Dados',
    'Arquitetura de TI & Nuvem': 'Arquitetura e Nuvem',
    'Redes & Segurança da Informação': 'Redes e Segurança',
    'Governança, Gestão & Projetos de TI': 'Governança',
    'Sistemas Operacionais & Hardware': 'SO e Hardware',
    'Direito Administrativo': 'Dir. Administrativo',
    'Micro e Macroeconomia': 'Economia',
    'Contabilidade (COSIF)': 'COSIF',
    'Estatística e Econometria': 'Estatística',
    'Conhecimentos Bancários': 'Conh. Bancários'
};

// Destaca a matéria escolhida no filtro e mostra os níveis dela (sem redesenhar o painel)
export function marcarMateriaAtiva(materia) {
    const raiz = document.getElementById('dashboard-materias');
    if (!raiz) return;
    let algum = false;
    raiz.querySelectorAll('.materia-tile').forEach(t => {
        const e = t.dataset.materia === materia;
        t.classList.toggle('ativa', e);
    });
    raiz.querySelectorAll('.materia-detalhe').forEach(d => {
        const e = d.dataset.materia === materia;
        d.hidden = !e;
        if (e) algum = true;
    });
    const dica = raiz.querySelector('.det-dica');
    if (dica) dica.hidden = algum;
}

// v191: o quadradinho "Geral" (resumo de todas as questões carregadas) abre um detalhe próprio
let detalheGeralAberto = false;
export function alternarDetalheGeral() {
    detalheGeralAberto = !detalheGeralAberto;
    const raiz = document.getElementById('dashboard-materias');
    if (!raiz) return;
    const det = raiz.querySelector('.geral-detalhe');
    if (det) det.hidden = !detalheGeralAberto;
    const tile = raiz.querySelector('.materia-tile.geral');
    if (tile) { tile.classList.toggle('ativa', detalheGeralAberto); tile.setAttribute('aria-expanded', String(detalheGeralAberto)); }
    const dica = raiz.querySelector('.det-dica');
    if (dica) dica.hidden = detalheGeralAberto || Boolean(raiz.querySelector('.materia-detalhe:not(.geral-detalhe):not([hidden])'));
}

function renderizarDesempenhoMaterias(materiasMap, questoes = [], historico = {}) {
    const containerMaterias = document.getElementById("dashboard-materias");
    if (!containerMaterias) return;

    // Por matéria: revisões que vencem hoje e progresso por nível
    const extra = {};
    questoes.forEach(q => {
        const mat = q.materia || "Geral";
        if (!extra[mat]) extra[mat] = { revisarHoje: 0, niveis: {} };
        const h = historico[String(q.id)];
        if (venceHoje(h) && naFila(q.id)) extra[mat].revisarHoje++;
        const n = Number(q.nivel) || 3;
        if (!extra[mat].niveis[n]) extra[mat].niveis[n] = { total: 0, feitas: 0 };
        extra[mat].niveis[n].total++;
        if (h && Number(h.tentativas) > 0) extra[mat].niveis[n].feitas++;
    });

    // v191: só vira quadradinho a matéria que tem questão carregada. Respostas de questões que saíram
    // do banco caíam num grupo "Geral" com 0%; o "Geral" de agora é o resumo de tudo (abaixo).
    const comQuestoes = ORDEM_MACROS.filter(m => materiasMap[m] && materiasMap[m].total > 0 && extra[m]);
    const outras = Object.keys(materiasMap)
        .filter(m => !ORDEM_MACROS.includes(m) && materiasMap[m].total > 0 && extra[m])
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const materias = [...comQuestoes, ...outras];

    if (materias.length === 0) {
        containerMaterias.innerHTML = '<p class="aviso-vazio painel-vazio">As matérias aparecem aqui quando o banco de questões carregar.</p>';
        return;
    }

    const ativa = (document.getElementById('filtro-materia') || {}).value || '';
    const COR = (taxa, comecou) => !comecou ? '#475569' : (taxa >= 70 ? '#34d399' : (taxa >= 50 ? '#fbbf24' : '#f87171'));
    const CIRC = 2 * Math.PI * 17;
    let tiles = '';
    let detalhes = '';
    materias.forEach(mat => {
        const dados = materiasMap[mat];
        const somaResp = dados.acertos + dados.erros;
        const comecou = dados.respondidas > 0 && somaResp > 0;
        const taxa = comecou ? Math.round((dados.acertos / somaResp) * 100) : 0;
        const critica = ehMateriaCritica(dados);
        const info = extra[mat] || { revisarHoje: 0, niveis: {} };
        const nums = Object.keys(info.niveis).map(Number).sort((a, b) => a - b);
        const totalQ = nums.reduce((t, n) => t + info.niveis[n].total, 0);
        const feitasQ = nums.reduce((t, n) => t + info.niveis[n].feitas, 0);
        const pctFeito = totalQ ? Math.round(feitasQ * 100 / totalQ) : 0;
        const cor = COR(taxa, comecou);
        const sel = mat === ativa;
        const revisar = info.revisarHoje
            ? `<span class="tile-revisar" data-revisar-materia="${esc(mat)}" title="Toque para revisar as ${info.revisarHoje} de hoje desta matéria">${info.revisarHoje}</span>` : '';

        tiles += `
            <button type="button" class="materia-tile${critica ? ' critica' : ''}${comecou ? '' : ' nao-comecou'}${sel ? ' ativa' : ''}" data-materia="${esc(mat)}" title="${esc(mat)}: ${feitasQ} de ${totalQ} feitas${comecou ? `, ${taxa}% de acerto` : ''}. Toque para treinar.">
                ${revisar}
                <svg class="tile-anel" width="46" height="46" viewBox="0 0 44 44" aria-hidden="true">
                    <circle cx="22" cy="22" r="17" fill="none" stroke="#303951" stroke-width="4"/>
                    <circle cx="22" cy="22" r="17" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="${(CIRC * (1 - pctFeito / 100)).toFixed(1)}" transform="rotate(-90 22 22)"/>
                    <text x="22" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#f8fafc">${pctFeito}%</text>
                </svg>
                <span class="tile-nome">${esc(NOME_CURTO[mat] || mat)}</span>
            </button>`;

        const linhasNivel = nums.map(n => {
            const { feitas, total } = info.niveis[n];
            const pct = total ? Math.round((feitas / total) * 100) : 0;
            return `<span class="det-nivel" title="${esc(NIVEIS[n] || n)}: ${feitas} de ${total} respondidas">
                <b class="nv-letra nv-${n}">${LETRA_NIVEL[n] || n}</b>
                <span class="det-nome-nivel">${esc(NIVEIS[n] || n)}</span>
                <span class="nv-barra"><span class="nv-barra-fill nv-${n}" style="width: ${pct}%;"></span></span>
                <span class="det-contagem">${feitas}/${total}</span>
            </span>`;
        }).join('');
        detalhes += `
            <div class="materia-detalhe" data-materia="${esc(mat)}" ${sel ? '' : 'hidden'}>
                <div class="det-topo"><strong>${esc(mat)}</strong><span class="det-taxa" style="color:${cor}">${comecou ? `${taxa}% de acerto` : 'não começou'}</span></div>
                ${linhasNivel}
                ${info.revisarHoje ? `<button type="button" class="det-aviso revisar" data-revisar-materia="${esc(mat)}">${icone("repetir")}${info.revisarHoje} para revisar hoje · toque para revisar</button>` : ''}
                ${critica ? '<span class="det-aviso reforcar">Reforçar · toque na matéria para treinar</span>' : ''}
            </div>`;
    });

    // --- v191: "Geral" = todas as questões carregadas (a trilha do aluno) ---
    let gTotal = 0, gFeitas = 0, gCertas = 0, gErradas = 0, gAc = 0, gEr = 0;
    questoes.forEach(q => {
        gTotal++;
        const h = historico[String(q.id)];
        if (h && Number(h.tentativas) > 0) {
            gFeitas++;
            if (h.ultimaResposta === 'certo') gCertas++; else gErradas++;
        }
    });
    materias.forEach(mat => { gAc += materiasMap[mat].acertos; gEr += materiasMap[mat].erros; });
    const gNaoFeitas = gTotal - gFeitas;
    const gPct = gTotal ? Math.round(gFeitas * 100 / gTotal) : 0;
    const gComecou = gAc + gEr > 0;
    const gTaxa = gComecou ? Math.round(gAc * 100 / (gAc + gEr)) : 0;
    const gCor = COR(gTaxa, gComecou);
    const barra = (n, cor) => `<span class="nv-barra"><span class="nv-barra-fill" style="width:${gTotal ? Math.round(n * 100 / gTotal) : 0}%;background:${cor};"></span></span>`;
    if (gTotal > 0) {
        tiles += `
            <button type="button" class="materia-tile geral${detalheGeralAberto ? ' ativa' : ''}${gComecou ? '' : ' nao-comecou'}" data-geral="1" aria-expanded="${detalheGeralAberto}" title="Geral: ${gFeitas} de ${gTotal} questões feitas${gComecou ? `, ${gTaxa}% de acerto` : ''}. Toque para ver acertos, erros e não feitas.">
                <svg class="tile-anel" width="46" height="46" viewBox="0 0 44 44" aria-hidden="true">
                    <circle cx="22" cy="22" r="17" fill="none" stroke="#303951" stroke-width="4"/>
                    <circle cx="22" cy="22" r="17" fill="none" stroke="${gCor}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="${(CIRC * (1 - gPct / 100)).toFixed(1)}" transform="rotate(-90 22 22)"/>
                    <text x="22" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#f8fafc">${gPct}%</text>
                </svg>
                <span class="tile-nome">Geral</span>
            </button>`;
        detalhes += `
            <div class="materia-detalhe geral-detalhe" ${detalheGeralAberto ? '' : 'hidden'}>
                <div class="det-topo"><strong>Geral · ${gFeitas} de ${gTotal} feitas</strong><span class="det-taxa" style="color:${gCor}">${gComecou ? `${gTaxa}% de acerto` : 'não começou'}</span></div>
                <span class="geral-linha"><span class="geral-nome">Acertou</span>${barra(gCertas, '#34d399')}<span class="det-contagem">${gCertas}</span></span>
                <span class="geral-linha"><span class="geral-nome">Errou</span>${barra(gErradas, '#f87171')}<span class="det-contagem">${gErradas}</span></span>
                <span class="geral-linha"><span class="geral-nome">Não feitas</span>${barra(gNaoFeitas, '#64748b')}<span class="det-contagem">${gNaoFeitas}</span></span>
                <p class="geral-nota">Acertou e errou valem pela última resposta de cada questão, e somam as feitas. Todas as matérias juntas.</p>
            </div>`;
    }

    let html = '<div class="painel-desempenho-materias grade">' + tiles + '</div>';
    html += `<div class="materia-detalhes">${detalhes}<p class="det-dica"${(ativa && materias.includes(ativa)) || detalheGeralAberto ? ' hidden' : ''}>O anel mostra quanto da matéria você já fez; a cor é o seu acerto. Toque numa matéria para ver os níveis.</p></div>`;
    containerMaterias.innerHTML = html;
}

// ---------- 5. RENDERIZAÇÃO DE QUESTÕES ----------
// opcoes.restaurarRespostas: no modo estudo, questão já respondida volta com a resposta marcada.
// No simulado e na revisão vem em branco: lá a questão precisa ser respondida de novo
// (antes o simulado mostrava o gabarito em verde/vermelho nas questões já feitas).
// opcoes.paginar: desenha 20 por vez e o resto conforme a pessoa rola (lista principal).
// Simulado e revisão desenham tudo: a correção do simulado lê todos os cards da tela.
const TAMANHO_LOTE = 20;

export function renderizarQuestoes(container, lista, historico = {}, mensagemVazia = "Nenhuma questão encontrada.", opcoes = {}) {
    const { restaurarRespostas = true, paginar = false } = opcoes;
    if (!container) return;
    if (container._observadorLote) {
        container._observadorLote.disconnect();
        container._observadorLote = null;
    }
    container.innerHTML = "";
    container.classList.remove("home-piloto"); // v197: só o cartão de hoje religa a Home nova (aplicarHomeNova)

    if (!lista || lista.length === 0) {
        container.innerHTML = `<p class="aviso-vazio">${esc(mensagemVazia)}</p>`;
        return;
    }

    let proxima = 0;
    const desenharLote = () => {
        const fim = paginar ? Math.min(proxima + TAMANHO_LOTE, lista.length) : lista.length;
        // Pula questão que já está na tela (ex.: aberta antes como "questão-irmã")
        const fatia = lista.slice(proxima, fim).filter(q =>
            !container.querySelector(`.card-questao[data-id="${CSS.escape(String(q.id))}"]`));
        proxima = fim;
        desenharCards(container, fatia, historico, restaurarRespostas);
        colocarBotaoMais();
    };

    const colocarBotaoMais = () => {
        const restantes = lista.length - proxima;
        if (restantes <= 0) return;
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'btn-sidebar btn-mais-questoes';
        botao.textContent = `Mostrar mais ${Math.min(TAMANHO_LOTE, restantes)} (faltam ${restantes})`;
        const continuar = () => {
            if (!botao.isConnected) return;
            if (container._observadorLote) container._observadorLote.disconnect();
            botao.remove();
            desenharLote();
        };
        botao.addEventListener('click', continuar);
        container.appendChild(botao);
        // Chegando perto do fim da lista, o próximo lote entra sozinho
        if ('IntersectionObserver' in window) {
            const obs = new IntersectionObserver((entradas) => {
                if (entradas.some(e => e.isIntersecting)) continuar();
            }, { rootMargin: '600px 0px' });
            obs.observe(botao);
            container._observadorLote = obs;
        }
    };

    desenharLote();
}

function desenharCards(container, lista, historico, restaurarRespostas) {
    lista.forEach(q => {
        const idStr = String(q.id);
        const opcoes = obterOpcoes(q);
               const regHist = historico[idStr] || historico[q.id] || {};
        const tentativas = regHist.tentativas || 0;
        const anotacao = regHist.anotacao || "";
        const favorito = regHist.favorito || false;
        const status = classificarStatus(idStr, historico);
        const textoEnunciado = q.enunciado || q.pergunta || q.texto || "Enunciado não disponível.";

        const htmlAlternativas = opcoes.map(({ letra, texto }) => `
            <label class="opcao-item" data-letra="${esc(letra)}">
                <input type="radio" name="questao_${esc(idStr)}" value="${esc(letra)}" class="radio-opcao">
                <span class="letra-badge">${esc(letra)}</span>
                <span class="opcao-texto">${esc(texto)}</span>
                <span class="opcao-marca" aria-hidden="true"></span>
            </label>
        `).join('');

        const htmlTags = (q.tags || []).map(t => `<span class="tag-item" data-tag="${esc(t)}">#${esc(t)}</span>`).join('');

        // Inédita: só o rótulo — ano e órgão ao lado sugeririam uma prova que não existiu
        const infoExtra = (q.ehInedita
            ? [esc(q.bancaExibida)]
            : [
                q.banca ? esc(q.banca) : '',
                q.ano ? esc(q.ano) : '',
                q.orgao ? esc(q.orgao) : ''
            ]).filter(Boolean).join(' • ');

        // Cartão v153 (12/11/2026): mistura "estilo prova" (alternativas em linhas) com identidade (ícone da matéria,
        // faixa que muda de cor com o resultado) e rodapé só com ícones.
        const cardHTML = `
            <article class="card-questao cq" data-id="${esc(idStr)}">
               <div class="card-header cq-topo">
                    <span class="cq-ico" aria-hidden="true">${icone(iconeDaMateria(q.materia))}</span>
                    <div class="header-info cq-info">
                        <span class="badge-materia cq-materia">${esc(q.materia || 'Geral')}</span>
                        <span class="cq-sub">
                            ${NIVEIS[q.nivel] ? `<span class="badge-nivel nivel-${q.nivel}" title="Nível da questão">${esc(NIVEIS[q.nivel])}</span>` : ''}
                            <span class="badge ${status.classe}">${status.texto}</span>
                        </span>
                        ${infoExtra ? `<span class="badge-info cq-origem">${infoExtra}</span>` : ''}
                    </div>
                    <div class="header-acoes">
                        <button type="button" class="btn-favoritar ${favorito ? 'ativo' : ''}" data-id="${esc(idStr)}" title="${favorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}" aria-label="${favorito ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}">${icone('estrela')}</button>
                    </div>
                </div>

                <p class="enunciado">${esc(textoEnunciado)}</p>

                <div class="opcoes-container">
                    ${htmlAlternativas}
                </div>

                <div class="card-footer">
                    <div class="card-actions-row">
                        <div class="botoes-resposta">
                            <button type="button" class="btn-responder btn-certeza" data-confianca="certeza" data-id="${esc(idStr)}">${icone('certo')}Tenho certeza</button>
                            <button type="button" class="btn-responder btn-duvida" data-confianca="duvida" data-id="${esc(idStr)}">${icone('duvida')}Na dúvida</button>
                        </div>
                    </div>

                    <div class="feedback-container oculta" id="feedback_${esc(idStr)}">
                        <div class="gabarito-resposta"></div>
                        <div class="explicacao-texto"></div>
                    </div>

                    <div class="cq-rodape">
                        <small class="tentativas" ${tentativas ? '' : 'hidden'}>Tentativas: ${tentativas}</small>
                        <span class="cq-espaco"></span>
                        <button type="button" class="btn-refazer cq-ic cq-ic-txt" data-id="${esc(idStr)}" hidden title="Resolver novamente" aria-label="Resolver novamente">${icone('refazer')}<span>Refazer</span></button>
                        <button type="button" class="btn-anotacao-toggle cq-ic${anotacao ? ' tem' : ''}" title="Anotação pessoal">${icone('lapis')}<span class="sr-only">${anotacao ? 'Editar Anotação Pessoal' : 'Adicionar Anotação Pessoal'}</span></button>
                        <button type="button" class="btn-reportar cq-ic" data-id="${esc(idStr)}" title="Reportar problema: gabarito errado, enunciado confuso, questão desatualizada..." aria-label="Reportar problema">${icone('alerta')}</button>
                    </div>
                    <div class="area-anotacao">
                        <div class="box-anotacao" ${anotacao ? '' : 'hidden'}>
                            <textarea class="input-anotacao" placeholder="Anote a pegadinha da banca, o motivo do erro ou a regra teórica...">${esc(anotacao)}</textarea>
                            <div class="acoes-anotacao">
                                <button type="button" class="btn-sidebar btn-salvar-anotacao">Salvar anotação</button>
                            </div>
                        </div>
                    </div>

                    ${htmlTags ? `<div class="tags-container">${htmlTags}</div>` : ''}
                </div>
            </article>
        `;

        container.insertAdjacentHTML('beforeend', cardHTML);

        // Se a questão já foi respondida antes (ex: após dar F5), restaura o estado visual na tela!
        // (Só com gabarito conhecido: sem ele, o card fica aberto pra responder de novo.)
        if (restaurarRespostas && tentativas > 0 && temGabarito(q) && (regHist.ultimaEscolha || regHist.ultimaResposta)) {
            const cardInserido = container.lastElementChild;
            if (cardInserido) {
                const gabaritoLetra = gabaritoDe(q);
                const letraParaRestaurar = regHist.ultimaEscolha || (regHist.ultimaResposta === 'certo' ? gabaritoLetra : '');
                if (letraParaRestaurar) {
                    const radio = cardInserido.querySelector(`.radio-opcao[value="${CSS.escape(letraParaRestaurar)}"]`);
                    if (radio) radio.checked = true;
                    cardInserido.dataset.respondida = "1";
                    revelar(cardInserido, q, letraParaRestaurar);
                }
            }
        }
    });
}

// ---------- 5b. QUESTÃO DE SQL? ----------
// Mostra o laboratório quando a questão traz código SQL ou é marcada com um assunto de SQL.
// ("select ... from" e não só "select", para não pegar o <select> do HTML.)
const SQL_NO_TEXTO = /\b(create\s+table|insert\s+into|delete\s+from|truncate\s+table|alter\s+table|group\s+by|order\s+by|(inner|left|right|full)\s+(outer\s+)?join|update\s+\w+\s+set)\b|\bselect\b[\s\S]{1,300}?\bfrom\b/i;
const SQL_NAS_TAGS = /(^|-)(sql|join|joins|ddl|dml|dql|subconsulta|subquery|group-by|having|consultas?)($|-)/i;

export function ehQuestaoSQL(q) {
    if (!q) return false;
    // A questão já veio com o esquema próprio (campo "laboratorio" do banco): mostra sempre,
    // sem depender de regex no enunciado ou nas tags.
    if (q.laboratorio && q.laboratorio.tipo === 'sql' && q.laboratorio.esquema) return true;
    const tags = (q.tags || []).map(String);
    // SQL injection é assunto de segurança: rodar a consulta não ajuda a responder
    if (tags.some(t => /injection|injecao|injeção/i.test(t))) return false;
    if (tags.some(t => SQL_NAS_TAGS.test(t))) return true;
    const alternativas = obterOpcoes(q).map(o => o.texto).join(" ");
    return SQL_NO_TEXTO.test(`${q.enunciado || q.pergunta || ""} ${alternativas}`);
}

// ---------- 6. REVELAÇÃO DO GABARITO E FEEDBACK VISUAL ----------
function ehAutoralOuInedita(q) {
    return q.ehInedita || String(q.origem || '').toLowerCase() === 'autoral' || String(q.banca || '').toLowerCase() === 'focopro';
}

// info.confianca ('certeza' | 'duvida'): só na hora da resposta, para o aviso abaixo do gabarito
export function revelar(card, q, letraEscolhida, info = {}) {
    if (!card || !q) return;
    if (!temGabarito(q)) return; // nunca pinta um gabarito inventado

    const gabaritoLetra = gabaritoDe(q);
    const textoCorreto = textoGabaritoDe(q);
    const acertou = (letraEscolhida === gabaritoLetra);
    // "Gabarito oficial" só em questão de prova; autoral e inédita não têm gabarito de banca
    const nomeGabarito = ehAutoralOuInedita(q) ? "Resposta certa" : "Gabarito oficial";

    // 1. Destaca as opções visualmente (Verde/Vermelho)
    card.querySelectorAll(".opcao-item").forEach(label => {
        const opLetra = label.dataset.letra;
        const radio = label.querySelector(".radio-opcao");
        if (radio) radio.disabled = true;

        label.classList.remove("selecionada", "correta", "incorreta");
        label.classList.add("desabilitada");
        const marca = label.querySelector(".opcao-marca");

        if (opLetra === gabaritoLetra) {
            label.classList.add("correta");
            if (marca) marca.textContent = acertou ? "Sua · certa" : "Certa";
        } else if (opLetra === letraEscolhida && !acertou) {
            label.classList.add("incorreta");
            if (marca) marca.textContent = "Sua";
        } else if (marca) marca.textContent = "";
    });
    card.classList.remove("resp-certa", "resp-errada");
    card.classList.add(acertou ? "resp-certa" : "resp-errada");

    // 2. Desabilita o botão Responder e exibe o botão Resolver Novamente
    // O resultado fica no bloco abaixo das alternativas; os botões de resposta saem de cena
    card.querySelectorAll(".btn-responder").forEach(btn => {
        btn.disabled = true;
        btn.hidden = true;
    });

    const btnRefazer = card.querySelector(".btn-refazer");
    if (btnRefazer) {
        btnRefazer.hidden = false;
    }

    // 3. Exibe o container de feedback de forma garantida
    const fbContainer = card.querySelector(".feedback-container");
    if (!fbContainer) return;

    fbContainer.classList.remove("oculta", "correto", "incorreto", "neutro");
    fbContainer.classList.add(acertou ? "correto" : "incorreto");
    fbContainer.style.display = "block";

    const gabaritoDiv = fbContainer.querySelector(".gabarito-resposta");
    const explicacaoDiv = fbContainer.querySelector(".explicacao-texto");

    if (gabaritoDiv) {
        if (letraEscolhida === null || letraEscolhida === undefined || letraEscolhida === "") {
            gabaritoDiv.innerHTML = `<p class="cq-res-titulo">${icone('alerta')}Questão em branco</p><p class="cq-res-gab">${nomeGabarito}: <strong>${esc(textoCorreto)}</strong></p>`;
        } else if (acertou) {
            const titulo = info.confianca === 'certeza' ? 'Certo, com certeza' : info.confianca === 'duvida' ? 'Certo, na dúvida' : 'Resposta correta';
            gabaritoDiv.innerHTML = `<p class="cq-res-titulo">${icone('certo')}${titulo}</p><p class="cq-res-gab">${nomeGabarito}: <strong>${esc(textoCorreto)}</strong></p>`;
        } else {
            gabaritoDiv.innerHTML = `<p class="cq-res-titulo">${icone('fechar')}Resposta incorreta</p><p class="cq-res-gab">Você marcou <strong>(${esc(letraEscolhida)})</strong>. ${nomeGabarito}: <strong>${esc(textoCorreto)}</strong></p>`;
        }

        // Metacognição: o que a confiança diz sobre essa resposta
        if (letraEscolhida && info.confianca === 'certeza' && !acertou) {
            gabaritoDiv.innerHTML += `<p class="aviso-confianca forte">${icone('lampada')}<span><strong>Você tinha certeza.</strong> Esses são os erros que mais se corrigem depois de ler a explicação com calma. Ela volta amanhã na revisão.</span></p>`;
        } else if (letraEscolhida && info.confianca === 'duvida' && acertou) {
            gabaritoDiv.innerHTML += `<p class="aviso-confianca">${icone('duvida')}<span><strong>Acertou na dúvida.</strong> Ainda não conta como sabida: ela volta amanhã para confirmar.</span></p>`;
        } else if (letraEscolhida && !acertou && info.confianca === 'duvida') {
            gabaritoDiv.innerHTML += `<p class="aviso-confianca">${icone('repetir')}<span>Ela volta amanhã na revisão.</span></p>`;
        }
    }

    if (explicacaoDiv) {
        const textoExplicacao = q.explicacao || q.comentario || q.justificativa || "";
        // Questão de SQL: depois de responder, dá para testar o código de verdade (js/laboratorio-sql.js)
        const htmlLab = ehQuestaoSQL(q) ? `
            <div class="lab-sql-acao">
                <button type="button" class="btn-sidebar btn-lab-sql" data-id="${esc(q.id)}">${icone('banco')}Testar no laboratório SQL</button>
            </div>
            <div class="lab-sql-container"></div>` : "";
        // Errou: "Entender meu erro com IA" dentro do bloco do resultado (só aqui, para não competir com a prática)
        const htmlIA = (letraEscolhida && !acertou && typeof info.temIA === 'function' && info.temIA()) ? `
            <button type="button" class="cq-btn-ia" data-id="${esc(q.id)}" data-letra="${esc(letraEscolhida)}">${icone('ia')}Entender meu erro com IA</button>
            <div class="cq-ia-texto" hidden></div>` : "";
        if (String(textoExplicacao).trim() !== "") {
            // Escapa o comentário: o texto vem do banco e NUNCA pode virar HTML/código na tela
            const textoSeguro = esc(String(textoExplicacao)).replace(/\n/g, "<br>");
            explicacaoDiv.innerHTML = `<div class="cq-comentario"><strong>Comentário:</strong> ${textoSeguro}</div>${htmlIA}${htmlLab}`;
            explicacaoDiv.style.display = "block";
        } else {
            explicacaoDiv.innerHTML = `<div class="cq-comentario vazio">Sem comentário cadastrado. Use o lápis abaixo para anotar o seu resumo desta questão.</div>${htmlIA}${htmlLab}`;
            explicacaoDiv.style.display = "block";
        }
    }
}