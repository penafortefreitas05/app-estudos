// ============================================================
// js/agora.js - "Agora": o que fazer em seguida, com o botão que leva até lá (v282, 13/12/2026)
// ============================================================
// Pedido do Nathan (13/12, 20h16): a IA olhar o sistema todo e dizer o que fazer no dia (Laboratório, missão de
// bolso, Aprender...), com botões, como no Bloco do dia. Combinado (20h18, parte 1): o CÓDIGO escolhe as opções
// e a ordem a partir dos dados; funciona offline. Parte 2: a IA explica e só pode reordenar entre estas opções.
//
// Ordem do Protocolo FocoPro (ciclo do dia): 1) chamados de hoje (fila de revisão) 2) o assunto do dia (próximo
// passo do Bloco, que já segue o equilíbrio pela prova) 3) misturadas 4) cartões. A Regra 3 entra antes do assunto
// novo quando há assunto para "voltar à teoria". Laboratório só no computador; o jogo só no celular, como extra leve.
// Cabe no tempo do dia (perfil: 2 h em casa, 1 h no navio).
// Puro: recebe um retrato do estado, devolve a lista. Sem tela, sem rede.

import { lerLocal, gravarLocal } from './util.js';

export const MAX_EXTRAS = 3;

/**
 * estado: {
 *   hoje: 'AAAA-MM-DD', diaSemana: 0-6, celular: bool, horas: número,
 *   tipoDia: 'novo'|'erros'|'reteste'|'simulado'|'leve', proximoPasso: { id, titulo, acao } | null, passosFeitos, passosTotal,
 *   fila: nº de revisões de hoje, cartoes: nº vencidos, misturadas: { total, feitas },
 *   teoria: [{ materia, assunto }], repetir: [{ materia, assunto }], atrasadas: [{ materia }],
 *   labVoltando: { bd: n, es: n }, labPorMateria: { 'Banco de Dados & Dados': 'bd', ... },
 *   provaDoMesFeita: bool, minutosFeitosHoje: número,
 *   quedas: [{ materia, antes, depois, queda, qDepois, dia, diaAntes, ate, falta, assuntos }] (js/regra-simulado.js),
 *   v289 (semana confirmada): foco 'equilibrado'|'lab'|'cartoes'|'questoes', labArea, semanaCelular: bool
 * }
 * Devolve { principal, extras, tudoFeito, minutos } com ações { id, titulo, porque, botao, acao, minutos, onde }.
 * acao: { tipo: 'fila'|'passo'|'teoria'|'praticar'|'queda'|'misturadas'|'cartoes'|'lab'|'jogo'|'simulado'|'prova', ... }
 */
export function montarAgora(e) {
    const op = [];
    const add = (o) => op.push(o);
    const min = (n, por) => Math.max(5, Math.round(n * por));

    if (e.fila > 0) add({
        id: 'fila', peso: 100, minutos: Math.min(40, min(e.fila, 2.5)),
        titulo: `Revisar hoje: ${e.fila} ${e.fila === 1 ? 'questão' : 'questões'}`,
        porque: 'Os chamados de hoje vêm primeiro: erros e questões no dia certo de voltar.',
        botao: 'Abrir a fila', acao: { tipo: 'fila' },
    });

    const teoria = (e.teoria || [])[0];
    if (teoria) add({
        id: 'teoria', peso: e.tipoDia === 'novo' ? 92 : 70, minutos: 20,
        titulo: `Voltar à teoria: ${teoria.assunto}`,
        porque: `Regra 3: menos de 60% na última sessão de ${teoria.materia}. Antes de assunto novo, reler e puxar da memória.`,
        botao: 'Abrir no Aprender', acao: { tipo: 'teoria', materia: teoria.materia, assunto: teoria.assunto },
    });

    if (e.proximoPasso) {
        const p = e.proximoPasso;
        add({
            id: `passo-${p.id}`, peso: e.tipoDia === 'simulado' ? 96 : 90, minutos: p.minutos || 25,
            titulo: p.titulo,
            porque: p.porque || `Próximo passo do Bloco do dia (${e.passosFeitos} de ${e.passosTotal} feitos). O tipo do dia e a matéria já seguem o seu equilíbrio pela prova.`,
            botao: p.botao || 'Ir para o passo', acao: { tipo: 'passo', id: p.id, bd: p.acao },
        });
    }

    // v285: regra do simulado (Protocolo): matéria que caiu 10+ pontos entra nos dias da semana seguinte
    const queda = (e.quedas || [])[0];
    if (queda) {
        const nome = String(queda.materia).replace(/ &.*$/, '').replace(/,.*$/, '');
        const dc = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
        const fr = (queda.assuntos || []).slice(0, 2).map((x) => x.assunto);
        add({
            id: 'simulado-queda', peso: 86, minutos: min(queda.falta, 2.5),
            titulo: `Recuperar ${nome}: caiu ${queda.queda} pontos no simulado`,
            porque: `Simulado de ${dc(queda.dia)}: ${queda.depois}% (${queda.qDepois[0]} de ${queda.qDepois[1]}); no de ${dc(queda.diaAntes)}: ${queda.antes}%. Regra do simulado: treinar a matéria nesta semana (faltam ${queda.falta} respostas, até ${dc(queda.ate)}).${fr.length ? ` Começa por: ${fr.join(', ')}.` : ''}`,
            botao: `Treinar ${nome}`, acao: { tipo: 'queda', materia: queda.materia },
        });
    }

    // v289: a prioridade da semana confirmada (js/semana-metas.js: ajusteDoDia) pesa as opções
    const foco = e.foco || 'equilibrado';
    const mist = e.misturadas || { total: 0, feitas: 0 };
    if (mist.total && mist.feitas < mist.total) add({
        id: 'misturadas', peso: foco === 'questoes' ? 88 : 80, minutos: min(mist.total - mist.feitas, 2.5),
        titulo: mist.feitas ? `Misturadas do dia: faltam ${mist.total - mist.feitas}` : `Misturadas do dia: ${mist.total} questões`,
        porque: 'Assuntos que você já estudou, sem avisar o assunto: o treino mais parecido com a prova.',
        botao: mist.feitas ? 'Continuar' : 'Começar', acao: { tipo: 'misturadas' },
    });

    if (e.cartoes > 0) add({
        id: 'cartoes', peso: foco === 'cartoes' ? 91 : 76, minutos: min(Math.min(e.cartoes, 15), 0.35),
        titulo: `Cartões de hoje: ${e.cartoes}`,
        porque: `${foco === 'cartoes' ? 'Prioridade da semana. ' : ''}Cartões que você já leu, voltando no dia certo. Tente lembrar antes de virar.`,
        botao: 'Revisar os cartões', acao: { tipo: 'cartoes' },
    });

    const repetir = (e.repetir || [])[0];
    if (repetir) add({
        id: 'repetir', peso: foco === 'questoes' ? 72 : 60, minutos: 15,
        titulo: `Repetir com questões novas: ${repetir.assunto}`,
        porque: `Regra 3: ${repetir.materia} ainda não chegou a 75% sem erro com certeza nas duas últimas sessões.`,
        botao: 'Praticar', acao: { tipo: 'praticar', materia: repetir.materia, assunto: repetir.assunto },
    });

    // Laboratório (computador): item de prova voltando, ou laboratório da matéria atrasada
    const voltando = Object.entries(e.labVoltando || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0];
    const labAtrasada = (e.atrasadas || []).map((a) => a.materia).find((m) => (e.labPorMateria || {})[m]);
    const focoLab = foco === 'lab' && e.labArea;
    const areaLab = voltando ? voltando[0] : focoLab ? e.labArea : labAtrasada ? e.labPorMateria[labAtrasada] : null;
    // v295/v296: os de Português e de Raciocínio Lógico não pedem teclado: valem também no celular
    if (areaLab && (!e.celular || areaLab === 'pt' || areaLab === 'rlm')) {
        const area = areaLab;
        const nome = { bd: 'Banco de Dados', tx: 'Banco de Dados', nf: 'Banco de Dados', es: 'Engenharia de Software', redes: 'Redes', so: 'Sistemas Operacionais', pt: 'Português', rlm: 'Raciocínio Lógico' }[area] || 'Laboratório';
        add({
            id: 'lab', peso: focoLab ? 88 : voltando ? 55 : 45, minutos: 25,
            titulo: `Laboratório de ${nome}`,
            porque: `${focoLab ? 'Prioridade da semana: Laboratório. ' : ''}${voltando ? `${voltando[1]} ${voltando[1] === 1 ? 'item de prova errado volta' : 'itens de prova errados voltam'} no fim da próxima missão.` : focoLab ? 'Uma missão por dia de estudo, no computador.' : `${labAtrasada} está atrasada na prova: aprender fazendo ajuda a equilibrar.`}`,
            botao: 'Abrir o Laboratório', acao: { tipo: 'lab', area }, ...(area === 'pt' || area === 'rlm' ? {} : { onde: 'computador' }),
        });
    }

    if (!e.provaDoMesFeita && (e.diaSemana === 0 || e.diaSemana === 6)) add({
        id: 'prova', peso: 40, minutos: 180,
        titulo: 'Prova oficial do mês',
        porque: 'Ainda não há prova oficial registrada neste mês. É o termômetro do Protocolo: prova anterior inteira, com tempo.',
        botao: 'Registrar depois nos Relatórios', acao: { tipo: 'prova' }, longa: true,
    });

    if (e.semanaCelular) add({   // v289: semana só no celular: as missões de bolso entram como estudo (BD e Redes)
        id: 'bolso', peso: 58, minutos: 10,
        titulo: 'Missões de bolso',
        porque: 'Semana no celular: missões curtas de Banco de Dados e Redes, e o Plantão de TI. Contam na meta da semana.',
        botao: 'Abrir as missões', acao: { tipo: 'bolso' }, onde: 'celular',
    });
    else if (e.celular) add({
        id: 'jogo', peso: 15, minutos: 10,
        titulo: 'Plantão de TI (jogo)',
        porque: 'Leve, para o celular. Redes já está adiantada na prova: use como pausa, não como estudo principal.',
        botao: 'Jogar um chamado', acao: { tipo: 'jogo' }, onde: 'celular',
    });

    op.sort((a, b) => b.peso - a.peso);
    const tempo = Math.max(30, Math.round((Number(e.horas) || 2) * 60) - (Number(e.minutosFeitosHoje) || 0));
    const principal = op.find((o) => !o.longa) || null;
    const extras = [];
    let usados = principal ? principal.minutos : 0;
    for (const o of op) {
        if (o === principal || o.longa || extras.length >= MAX_EXTRAS) continue;
        if (usados + o.minutos <= tempo || extras.length === 0) { extras.push(o); usados += o.minutos; }
    }
    // a prova do mês (longa) aparece sempre no fim de semana em que falta, fora do limite e do tempo do dia
    op.filter((o) => o.longa).forEach((o) => extras.push(o));
    return { principal, extras, tudoFeito: !principal, minutos: usados };
}

// ---------- parte 2 (v283): a IA explica e reordena, só entre estas opções ----------
export const CHAVE_AGORA_IA = 'focopro_agora_ia';         // { marca, dia, ordem: [ids], texto }
export const CHAVE_AGORA_ULTIMO = 'focopro_agora_ultimo'; // o último "Agora" mostrado (para os Relatórios)

/** O pacote que vai para a IA: as opções do app (id, título, minutos, porquê) e o contexto, só números e nomes. */
export function pacoteAgoraIA(a, e, medidas = null) {
    const ops = [a.principal, ...a.extras].filter(Boolean).map((o) => {
        const x = { id: o.id, titulo: o.titulo, minutos: o.minutos, porque: o.porque };
        if (o.onde) x.onde = o.onde;
        if (o.longa) x.longa = true;
        return x;
    });
    const conta = (l, est) => (l || []).filter((x) => x.estado === est).length;
    return {
        tipo: 'agora', de: e.hoje, opcoes: ops,
        contexto: {
            tipoDia: e.tipoDia, horas: e.horas, celular: Boolean(e.celular), diaSemana: e.diaSemana,
            atrasadas: (e.atrasadas || []).slice(0, 5).map((m) => m.materia),
            regra3: e.regra3Lista ? { teoria: conta(e.regra3Lista, 'teoria'), repete: conta(e.regra3Lista, 'repete'), confirma: conta(e.regra3Lista, 'confirma'), avanca: conta(e.regra3Lista, 'avanca') } : null,
            medidas,
        },
    };
}

/** Aplica a ordem da IA: só reordena; id desconhecido é ignorado; a "longa" nunca vira a principal. */
export function aplicarOrdem(a, ordem) {
    const todas = [a.principal, ...a.extras].filter(Boolean);
    if (!Array.isArray(ordem) || !todas.length) return a;
    const pos = new Map(ordem.map((id, i) => [id, i]));
    const ord = [...todas].sort((x, y) => (pos.has(x.id) ? pos.get(x.id) : 99) - (pos.has(y.id) ? pos.get(y.id) : 99));
    const i = ord.findIndex((o) => !o.longa);
    if (i > 0) ord.unshift(...ord.splice(i, 1));
    return { ...a, principal: ord[0] || null, extras: ord.slice(1) };
}

export function lerAgoraIA(marca, dia) {
    const v = lerLocal(CHAVE_AGORA_IA, null);
    return v && v.marca === marca && v.dia === dia && v.texto ? v : null;
}
export function guardarAgoraIA(marca, dia, r) {
    gravarLocal(CHAVE_AGORA_IA, { marca, dia, ordem: Array.isArray(r.ordem) ? r.ordem : [], texto: String(r.texto || '').slice(0, 700) });
}
export function guardarUltimoAgora(dia, a, texto = '') {
    gravarLocal(CHAVE_AGORA_ULTIMO, {
        dia, tudoFeito: Boolean(a.tudoFeito),
        principal: a.principal ? { titulo: a.principal.titulo, porque: a.principal.porque, minutos: a.principal.minutos } : null,
        extras: (a.extras || []).map((o) => o.titulo), texto,
    });
}
export function lerUltimoAgora(dia) {
    const v = lerLocal(CHAVE_AGORA_ULTIMO, null);
    return v && v.dia === dia ? v : null;
}
