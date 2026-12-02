// ============================================================
// js/lab-feitas.js - Missões do Laboratório e de bolso que contam no Meu dia (pedido do Nathan, 01/12/2026)
// ============================================================
// Cada missão concluída entra num registro com data e hora (focopro_lab_feitas_log; o prefixo focopro_lab_ faz ele
// entrar no backup "Salvar meu progresso"). Para os dias antes deste registro existir, usa a data "em" que cada
// laboratório já guardava no seu progresso. A mesma missão conta uma vez por dia. Tudo local: funciona sem internet.

const LOG = 'focopro_lab_feitas_log';
const MAX_LOG = 800;
// [chave do progresso, tipo]
const FONTES = [
    ['focopro_lab_missoes', 'lab'], ['focopro_lab_so_missoes', 'lab'], ['focopro_lab_bd_missoes', 'lab'], ['focopro_lab_es_missoes', 'lab'],
    ['focopro_lab_bolso_missoes', 'bolso'], ['focopro_lab_bolso_bd_missoes', 'bolso']
];
const ler = (k, padrao) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? padrao : v; } catch (e) { return padrao; } };

// Data local AAAA-MM-DD (o toISOString daria o dia de Greenwich: depois das 21h no Brasil já seria amanhã)
export function diaLocal(d = new Date()) {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export function registrarMissaoFeita(fonte, id) {
    try {
        const log = ler(LOG, []);
        log.push({ fonte, id: String(id), em: new Date().toISOString() });
        localStorage.setItem(LOG, JSON.stringify(log.slice(-MAX_LOG)));
    } catch (e) { /* sem armazenamento: segue */ }
    // avisa o app (o atalho "Hoje" da tela Questões se redesenha)
    try { window.dispatchEvent(new CustomEvent('focopro:missao-feita', { detail: { fonte, id } })); } catch (e) { /* segue */ }
}

// Devolve [{ dia: 'AAAA-MM-DD', lab, bolso }] dos últimos `dias` dias, o último é hoje
export function missoesPorDia(dias = 7, agora = Date.now()) {
    const tipoDe = Object.fromEntries(FONTES);
    const vistos = new Set();
    const conta = {};
    const somar = (fonte, id, dia) => {
        const k = `${fonte}|${id}|${dia}`;
        if (!dia || vistos.has(k)) return;
        vistos.add(k);
        const t = tipoDe[fonte] || 'lab';
        conta[dia] = conta[dia] || { lab: 0, bolso: 0 };
        conta[dia][t]++;
    };
    ler(LOG, []).forEach(r => somar(r.fonte, r.id, diaLocal(r.em)));
    FONTES.forEach(([fonte]) => {
        const prog = ler(fonte, {});
        Object.entries(prog || {}).forEach(([id, p]) => {
            if (!p || !p.em) return;
            // data curta (gravada antes de 01/12) fica como está; data com hora vira o dia local
            somar(fonte, id, String(p.em).length <= 10 ? String(p.em) : diaLocal(p.em));
        });
    });
    const saida = [];
    for (let i = dias - 1; i >= 0; i--) {
        const d = new Date(agora); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
        const dia = diaLocal(d);
        saida.push({ dia, ...(conta[dia] || { lab: 0, bolso: 0 }) });
    }
    return saida;
}
