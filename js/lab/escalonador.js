// ============================================================
// js/lab/escalonador.js - Laboratório de SO: escalonador da CPU (FocoPro, 29/11/2026)
// ============================================================
// Puro (sem tela). Simula a CPU uma unidade de tempo por vez e devolve o gráfico de Gantt em
// segmentos, cada um com o motivo da escolha em português, mais a tabela de tempos.
// Regras fixas (as mesmas do roteiro claude/10-laboratorio/roteiro-lab-so-escalonador-29-11.md):
//   - empate: quem chegou primeiro; depois, a ordem da tabela;
//   - Round Robin: quem chega no instante t entra na fila ANTES de quem perdeu a CPU em t;
//   - Prioridade: número menor = mais importante;
//   - com preempção, empate não tira quem está rodando.
// Contas: retorno = término − chegada; espera = retorno − duração; resposta = 1ª vez na CPU − chegada.

export const ALGORITMOS = {
    FCFS: { nome: 'FCFS', longo: 'Primeiro a chegar, primeiro a ser atendido', preempcao: false },
    SJF: { nome: 'SJF', longo: 'O mais curto primeiro (sem preempção)', preempcao: false },
    SRTF: { nome: 'SRTF', longo: 'O que falta menos primeiro (SJF com preempção)', preempcao: true },
    PRIO: { nome: 'Prioridade', longo: 'Prioridade sem preempção (número menor = mais importante)', preempcao: false, usaPrio: true },
    'PRIO-P': { nome: 'Prioridade preemptiva', longo: 'Prioridade com preempção', preempcao: true, usaPrio: true },
    RR: { nome: 'Round Robin', longo: 'Fatias de tempo (quantum), em rodízio', preempcao: true, usaQuantum: true }
};

const lista = ps => ps.map(p => p.nome).join(', ');

export function escalonar(procsEntrada, alg, { quantum = 2 } = {}) {
    const procs = procsEntrada.map((p, i) => ({ nome: String(p.nome), cheg: Number(p.cheg) || 0, dur: Math.max(1, Number(p.dur) || 1), prio: Number(p.prio) || 0, i }));
    const ps = procs.map(p => ({ ...p, resta: p.dur }));
    const q = Math.max(1, Number(quantum) || 1);
    const unidades = []; // { p (nome|null), motivo, troca }
    const fim = {}, inicio = {};
    let t = 0, atual = null, fatia = 0, fila = [], anterior = null, anteriorTerminou = false, guarda = 0;

    const chave = {
        FCFS: p => [p.cheg, p.i], SJF: p => [p.resta, p.cheg, p.i], SRTF: p => [p.resta, p.cheg, p.i],
        PRIO: p => [p.prio, p.cheg, p.i], 'PRIO-P': p => [p.prio, p.cheg, p.i]
    }[alg];
    const cmp = (a, b) => { const x = chave(a), y = chave(b); for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] - y[k]; return 0; };

    while (ps.some(p => p.resta > 0) && guarda++ < 2000) {
        const prontos = ps.filter(p => p.cheg <= t && p.resta > 0);
        let motivo = '';
        const antes = atual;
        if (alg === 'RR') {
            ps.filter(p => p.cheg === t).forEach(p => fila.push(p));
            let saiu = null;
            if (atual && (atual.resta === 0 || fatia === q)) { if (atual.resta > 0) { fila.push(atual); saiu = atual; } atual = null; }
            if (!atual) {
                atual = fila.shift() || null; fatia = 0;
                if (atual) {
                    if (saiu && saiu !== atual) motivo = `O quantum de ${saiu.nome} (${q}) acabou: ${saiu.nome} vai para o fim da fila e ${atual.nome} entra.`;
                    else if (anterior && anteriorTerminou) motivo = `${anterior} terminou; ${atual.nome} é o próximo da fila.`;
                    else motivo = `${atual.nome} é o primeiro da fila.`;
                    motivo += fila.length ? ` Fila agora: ${lista(fila)}.` : ' Ninguém esperando na fila.';
                }
            }
        } else {
            const pre = ALGORITMOS[alg].preempcao;
            if (!atual || atual.resta === 0 || pre) {
                const ordenados = [...prontos].sort(cmp);
                let melhor = ordenados[0] || null;
                if (pre && atual && atual.resta > 0 && melhor && cmp(atual, melhor) <= 0) melhor = atual;
                if (melhor && melhor !== atual) {
                    const outros = ordenados.filter(p => p !== melhor);
                    const tomou = pre && atual && atual.resta > 0;
                    if (alg === 'FCFS') motivo = `${melhor.nome} chegou primeiro (em ${melhor.cheg}) entre os prontos.`;
                    else if (alg === 'SJF') motivo = outros.length ? `${melhor.nome} é o mais curto entre os prontos (${ordenados.map(p => `${p.nome} ${p.resta}`).join(', ')}).` : `${melhor.nome} é o único pronto.`;
                    else if (alg === 'SRTF') motivo = tomou ? `${melhor.nome} precisa de ${melhor.resta}, menos que os ${atual.resta} que faltam para ${atual.nome}: ${atual.nome} perde a CPU (preempção).`
                        : (outros.length ? `${melhor.nome} é o que falta menos entre os prontos (${ordenados.map(p => `${p.nome} ${p.resta}`).join(', ')}).` : `${melhor.nome} é o único pronto.`);
                    else motivo = tomou ? `${melhor.nome} (prioridade ${melhor.prio}) é mais importante que ${atual.nome} (${atual.prio}): ${atual.nome} perde a CPU (preempção).`
                        : (outros.length ? `${melhor.nome} tem a maior prioridade entre os prontos (${ordenados.map(p => `${p.nome} ${p.prio}`).join(', ')}).` : `${melhor.nome} é o único pronto.`);
                    if (!tomou && anterior && anteriorTerminou && anterior !== melhor.nome) motivo = `${anterior} terminou. ` + motivo;
                }
                atual = melhor;
            }
        }
        if (!atual) { unidades.push({ p: null, motivo: 'CPU ociosa: nenhum processo pronto.' }); anterior = null; anteriorTerminou = false; t++; continue; }
        const troca = (anterior && anterior !== atual.nome) ? { de: anterior, para: atual.nome, salva: !anteriorTerminou } : null;
        if (inicio[atual.nome] === undefined) inicio[atual.nome] = t;
        unidades.push({ p: atual.nome, motivo: (antes !== atual || !unidades.length || unidades[unidades.length - 1].p !== atual.nome) ? (motivo || `${atual.nome} continua.`) : '', troca });
        atual.resta--; fatia++; t++;
        anterior = atual.nome; anteriorTerminou = atual.resta === 0;
        if (atual.resta === 0) fim[atual.nome] = t;
    }

    // Junta as unidades seguidas do mesmo processo em segmentos
    const segmentos = [];
    unidades.forEach((u, k) => {
        const ult = segmentos[segmentos.length - 1];
        if (ult && ult.p === u.p) ult.fim = k + 1;
        else segmentos.push({ p: u.p, ini: k, fim: k + 1, motivo: u.motivo || (u.p ? `${u.p} continua.` : 'CPU ociosa.'), troca: u.troca });
    });
    segmentos.forEach(s => { if (s.p && fim[s.p] === s.fim) s.terminou = true; });
    const trocas = segmentos.filter((s, k) => k > 0 && s.p && segmentos[k - 1].p).length;
    const tabela = procs.map(p => ({ nome: p.nome, cheg: p.cheg, dur: p.dur, prio: p.prio, termino: fim[p.nome], retorno: fim[p.nome] - p.cheg, espera: fim[p.nome] - p.cheg - p.dur, resposta: inicio[p.nome] - p.cheg }));
    const media = k => tabela.reduce((s, x) => s + x[k], 0) / (tabela.length || 1);
    return { segmentos, tabela, medias: { espera: media('espera'), retorno: media('retorno'), resposta: media('resposta') }, trocas, total: unidades.length };
}

// "3,33" — duas casas, vírgula, sem zeros sobrando
export const fmt = n => { const r = Math.round(n * 100) / 100; return String(Number.isInteger(r) ? r : r.toFixed(2).replace(/0$/, '')).replace('.', ','); };
