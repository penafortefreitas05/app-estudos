// ============================================================
// js/lab/transacoes.js - Laboratório de BD, parte 2: transações concorrentes (FocoPro, 29/11/2026)
// ============================================================
// Puro (sem tela). Duas transações (T1, T2) mexem num único item: o saldo de uma conta.
// O aluno escolhe a ordem dos passos (o "escalonamento") e o nível de isolamento.
// Modelo didático, com bloqueios (locks), como os livros de prova descrevem:
//   - escrever pega bloqueio exclusivo até o fim da transação (em todos os níveis);
//   - READ UNCOMMITTED: a leitura vê o valor ainda não confirmado de outra transação (leitura suja);
//   - READ COMMITTED: a leitura vê só o valor confirmado e não segura bloqueio;
//   - REPEATABLE READ e SERIALIZABLE: a leitura pega bloqueio compartilhado até o fim; quem quer
//     escrever espera. (Com um item só, os dois se comportam igual; a diferença é o fantasma.)
//   - espera circular entre T1 e T2 = deadlock: o SGBD desfaz (ROLLBACK) quem pediu por último.

export const NIVEIS = {
    RU: { nome: 'READ UNCOMMITTED', curto: 'Lê o não confirmado' },
    RC: { nome: 'READ COMMITTED', curto: 'Lê só o confirmado' },
    RR: { nome: 'REPEATABLE READ', curto: 'Leitura segura bloqueio até o fim' },
    SER: { nome: 'SERIALIZABLE', curto: 'Como se uma rodasse depois da outra' }
};

// roteiro: { T1: [ops], T2: [ops] }, op = { tipo: 'ler' } | { tipo: 'escrever', delta } | { tipo: 'commit' } | { tipo: 'rollback' }
export function novaSimulacao(roteiro, nivel = 'RC', inicial = 100) {
    const tx = {};
    for (const t of ['T1', 'T2']) tx[t] = { ops: roteiro[t] || [], i: 0, lido: null, leituras: [], escreveu: null, estado: 'ativa', esperando: false };
    return { nivel, confirmado: inicial, inicial, tx, lockX: null, lockS: [], log: [], fim: false };
}
const outra = t => (t === 'T1' ? 'T2' : 'T1');
export const opTexto = op => op.tipo === 'ler' ? 'LER saldo' : op.tipo === 'escrever' ? `ESCREVER saldo = lido ${op.delta >= 0 ? '+' : '−'} ${Math.abs(op.delta)}` : op.tipo === 'commit' ? 'COMMIT' : 'ROLLBACK';

function encerrar(s, t, confirmar) {
    const x = s.tx[t];
    if (confirmar && x.escreveu !== null) s.confirmado = x.escreveu;
    x.estado = confirmar ? 'confirmada' : 'desfeita';
    x.esperando = false;
    if (s.lockX === t) s.lockX = null;
    s.lockS = s.lockS.filter(n => n !== t);
}
// Valor que t enxerga ao ler
function valorVisto(s, t) {
    const x = s.tx[t];
    if (x.escreveu !== null) return x.escreveu; // a própria escrita
    const o = s.tx[outra(t)];
    if (s.nivel === 'RU' && o.escreveu !== null && o.estado === 'ativa') return o.escreveu;
    return s.confirmado;
}

// Executa o próximo passo de t. Devolve { ok, msg, tipo: 'feito' | 'espera' | 'deadlock' | 'fim' }.
export function passo(s, t) {
    const x = s.tx[t], o = s.tx[outra(t)];
    if (x.estado !== 'ativa') return { ok: false, tipo: 'fim', msg: `${t} já terminou (${x.estado}).` };
    const op = x.ops[x.i];
    if (!op) return { ok: false, tipo: 'fim', msg: `${t} não tem mais passos.` };
    const registrar = (msg, tipo = 'feito') => { s.log.push({ t, op: opTexto(op), msg, tipo }); return { ok: tipo === 'feito', tipo, msg }; };
    const travaLeitura = s.nivel === 'RR' || s.nivel === 'SER';

    if (op.tipo === 'ler') {
        if (travaLeitura && s.lockX === outra(t)) return esperar(s, t, op, `${outra(t)} tem bloqueio de escrita no saldo: ${t} espera para ler.`);
        const v = valorVisto(s, t);
        if (travaLeitura && !s.lockS.includes(t)) s.lockS.push(t);
        x.lido = v; x.leituras.push(v); x.i++; x.esperando = false;
        const suja = s.nivel === 'RU' && o.escreveu !== null && o.estado === 'ativa' && x.escreveu === null;
        return registrar(`${t} leu ${v}.${suja ? ` ⚠ Valor ainda não confirmado por ${outra(t)} (leitura suja).` : ''}${travaLeitura ? ' (bloqueio compartilhado até o fim)' : ''}`);
    }
    if (op.tipo === 'escrever') {
        if (s.lockX === outra(t)) return esperar(s, t, op, `${outra(t)} já escreveu e ainda não terminou: ${t} espera o bloqueio de escrita.`);
        if (travaLeitura && s.lockS.includes(outra(t))) return esperar(s, t, op, `${outra(t)} leu o saldo com bloqueio compartilhado: ${t} só escreve quando ${outra(t)} terminar.`);
        s.lockX = t;
        if (x.lido === null) x.lido = valorVisto(s, t); // escrita "às cegas": lê na hora de escrever
        x.escreveu = x.lido + op.delta; x.i++; x.esperando = false;
        return registrar(`${t} escreveu ${x.escreveu} (= ${x.lido} ${op.delta >= 0 ? '+' : '−'} ${Math.abs(op.delta)}), ainda sem confirmar.`);
    }
    if (op.tipo === 'commit') { x.i++; encerrar(s, t, true); return registrar(`${t} confirmou (COMMIT). Saldo no banco: ${s.confirmado}.`); }
    if (op.tipo === 'rollback') { x.i++; encerrar(s, t, false); return registrar(`${t} desfez (ROLLBACK). Saldo no banco continua ${s.confirmado}.`); }
    return { ok: false, tipo: 'fim', msg: 'Passo desconhecido.' };
}
function esperar(s, t, op, msg) {
    const x = s.tx[t], o = s.tx[outra(t)];
    x.esperando = true;
    if (o.esperando) {
        // T1 espera T2 e T2 espera T1: deadlock. O SGBD escolhe uma vítima: quem pediu agora.
        s.log.push({ t, op: opTexto(op), msg: `${msg} Mas ${outra(t)} também está esperando ${t}: deadlock! O SGBD desfaz ${t} (vítima) para ${outra(t)} seguir.`, tipo: 'deadlock' });
        encerrar(s, t, false); x.vitima = true; o.esperando = false;
        return { ok: false, tipo: 'deadlock', msg: s.log[s.log.length - 1].msg };
    }
    s.log.push({ t, op: opTexto(op), msg, tipo: 'espera' });
    return { ok: false, tipo: 'espera', msg };
}

// Resumo para as missões
export function resumo(s) {
    const terminou = ['T1', 'T2'].every(t => s.tx[t].estado !== 'ativa');
    const esperado = s.inicial + ['T1', 'T2'].reduce((soma, t) => {
        const x = s.tx[t]; if (x.estado !== 'confirmada') return soma;
        return soma + x.ops.filter(o => o.tipo === 'escrever').reduce((a, o) => a + o.delta, 0);
    }, 0);
    const naoRepetivel = ['T1', 'T2'].some(t => { const l = s.tx[t].leituras; return s.tx[t].escreveu === null && l.length > 1 && l.some(v => v !== l[0]); });
    const leituraSuja = s.log.some(e => /leitura suja/.test(e.msg));
    return { terminou, final: s.confirmado, esperado, perdida: terminou && s.confirmado !== esperado, naoRepetivel, leituraSuja, deadlock: s.log.some(e => e.tipo === 'deadlock') };
}
