// ============================================================
// js/lab/deadlock.js - Laboratório de SO, parte 3: deadlock (FocoPro, 29/11/2026)
// ============================================================
// Puro (sem tela). Grafo de alocação de recursos com 1 instância por recurso:
//   - pedido livre: o recurso passa a ser do processo (aresta de atribuição R → P);
//   - pedido ocupado: o processo fica bloqueado esperando (aresta de pedido P → R);
//   - liberar: o recurso vai para o primeiro da fila de espera.
// Com 1 instância por recurso, ciclo no grafo de espera = deadlock.
// Estratégias: prevenção por ordem fixa de recursos (quebra a espera circular) e
// recuperação (encerrar processo ou tomar o recurso à força = preempção).

export function novoSistema(procs, recs, { ordem = false } = {}) {
    return {
        procs: procs.map(nome => ({ nome, encerrado: false, esperando: null })),
        recs: recs.map(nome => ({ nome, dono: null, fila: [] })),
        ordem, preempcoes: 0, encerrados: 0
    };
}
export const clonarSistema = s => JSON.parse(JSON.stringify(s));
const P = (s, nome) => s.procs.find(p => p.nome === nome);
const R = (s, nome) => s.recs.find(r => r.nome === nome);
export const recursosDe = (s, p) => s.recs.filter(r => r.dono === p).map(r => r.nome);

function passarAdiante(s, r) {
    r.dono = r.fila.shift() || null;
    if (r.dono) P(s, r.dono).esperando = null;
    return r.dono;
}

// Ações: { tipo: 'pedir' | 'liberar' | 'encerrar' | 'tomar', p, r }. Muda o sistema e devolve { ok, msg }.
export function agir(s, { tipo, p, r }) {
    const proc = p ? P(s, p) : null, rec = r ? R(s, r) : null;
    if (tipo === 'pedir') {
        if (!proc || !rec) return { ok: false, msg: 'Escolha um processo e um recurso.' };
        if (proc.encerrado) return { ok: false, msg: `${p} foi encerrado.` };
        if (proc.esperando) return { ok: false, msg: `${p} está bloqueado esperando ${proc.esperando}: um processo bloqueado não executa, então não pede mais nada.` };
        if (rec.dono === p) return { ok: false, msg: `${p} já tem ${r}.` };
        if (s.ordem) {
            const i = s.recs.indexOf(rec);
            const maior = s.recs.filter((x, k) => x.dono === p && k > i).map(x => x.nome);
            if (maior.length) return { ok: false, recusado: true, msg: `Recusado pela ordem fixa: ${p} já tem ${maior.join(', ')}, que vem depois de ${r} na ordem. Só se pede em ordem crescente: libere ${maior.join(', ')} antes.` };
        }
        if (!rec.dono) { rec.dono = p; return { ok: true, msg: `${r} estava livre: agora é de ${p}.` }; }
        rec.fila.push(p); proc.esperando = r;
        return { ok: true, espera: true, msg: `${r} está com ${rec.dono}: ${p} fica bloqueado esperando (posse e espera${recursosDe(s, p).length ? `: ele segura ${recursosDe(s, p).join(', ')} enquanto espera` : ''}).` };
    }
    if (tipo === 'liberar') {
        if (!proc || !rec) return { ok: false, msg: 'Escolha um processo e um recurso.' };
        if (rec.dono !== p) return { ok: false, msg: `${p} não tem ${r} para liberar.` };
        if (proc.esperando) return { ok: false, msg: `${p} está bloqueado esperando ${proc.esperando}: parado, ele não consegue liberar nada sozinho. É isso que prende o deadlock.` };
        const novo = passarAdiante(s, rec);
        return { ok: true, msg: `${p} liberou ${r}.${novo ? ` ${r} vai para ${novo}, que estava esperando e volta a rodar.` : ''}` };
    }
    if (tipo === 'encerrar') {
        if (!proc || proc.encerrado) return { ok: false, msg: 'Escolha um processo ativo.' };
        const tinha = recursosDe(s, p);
        s.recs.forEach(x => { x.fila = x.fila.filter(n => n !== p); });
        proc.esperando = null; proc.encerrado = true; s.encerrados++;
        const passou = tinha.map(n => { const novo = passarAdiante(s, R(s, n)); return novo ? `${n} → ${novo}` : `${n} livre`; });
        return { ok: true, msg: `${p} foi encerrado (recuperação por término). ${tinha.length ? `Recursos devolvidos: ${passou.join('; ')}.` : 'Ele não tinha recursos.'} O trabalho dele se perde.` };
    }
    if (tipo === 'tomar') {
        if (!rec || !rec.dono) return { ok: false, msg: 'Escolha um recurso que esteja com alguém.' };
        if (!rec.fila.length) return { ok: false, msg: `Ninguém espera ${r}: não há por que tomar.` };
        const antigo = rec.dono; s.preempcoes++;
        const novo = passarAdiante(s, rec);
        return { ok: true, msg: `O SO tomou ${r} de ${antigo} à força (preempção) e entregou a ${novo}. ${antigo} vai ter de pedir ${r} de novo depois.` };
    }
    return { ok: false, msg: 'Ação desconhecida.' };
}

// Ciclo no grafo de espera (P espera R, R é de Q ⇒ P → Q). Devolve a lista de processos do ciclo ou [].
export function cicloDeEspera(s) {
    const prox = {};
    s.procs.forEach(p => { if (p.esperando) { const dono = R(s, p.esperando).dono; if (dono) prox[p.nome] = dono; } });
    for (const ini of Object.keys(prox)) {
        const caminho = []; let a = ini;
        while (a && !caminho.includes(a)) { caminho.push(a); a = prox[a]; }
        if (a && caminho.includes(a)) return caminho.slice(caminho.indexOf(a));
    }
    return [];
}

// As 4 condições de Coffman, no estado atual
export function condicoes(s) {
    const ciclo = cicloDeEspera(s);
    return {
        exclusao: true, // cada recurso aqui só serve um processo por vez
        posseEspera: s.procs.some(p => p.esperando && recursosDe(s, p.nome).length > 0),
        naoPreempcao: true, // o SO só toma recurso se você mandar (botão de recuperação)
        esperaCircular: ciclo.length > 0,
        ciclo
    };
}
