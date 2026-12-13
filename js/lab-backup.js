// ==================== Progresso do Laboratório no backup (v235, auditoria L1) ====================
// O Laboratório guarda tudo no localStorage deste navegador (missões feitas, acertos, redes salvas).
// Aqui: ler tudo para pôr no arquivo de backup e juntar de volta, sem apagar o que já está no aparelho.
const PREFIXO = 'focopro_lab_';
// v252: as Anotações das aulas (focopro_notas_aulas) também vão no backup
const aceita = (k) => !!k && (k.startsWith(PREFIXO) || k.startsWith('focopro_notas_') || k === 'focopro_causas_erro' || k === 'focopro_provas_mes' || k === 'focopro_cartoes_memoria');

/** { chave: objeto } de todas as chaves do Laboratório que têm dados. */
export function lerProgressoLab() {
    const out = {};
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!aceita(k)) continue;
            try { out[k] = JSON.parse(localStorage.getItem(k)); } catch (e) { /* valor estragado: fica fora */ }
        }
    } catch (e) { /* sem localStorage */ }
    return out;
}

export function contarMissoesLab(lab) {
    let n = 0;
    Object.entries(lab || {}).forEach(([k, v]) => {
        if (!/_missoes$/.test(k) || !v || typeof v !== 'object') return;
        Object.values(v).forEach(x => { if (x && (x.feita || x.melhor != null)) n++; });
    });
    return n;
}

/** Junta o Laboratório de um arquivo com o do aparelho. O que já está no aparelho vence (não apaga nada). */
export function mesclarProgressoLab(lab) {
    if (!lab || typeof lab !== 'object') return { ok: false, chaves: 0 };
    let chaves = 0;
    Object.entries(lab).forEach(([k, v]) => {
        if (!aceita(k) || v == null) return;
        let atual = null;
        try { atual = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { atual = null; }
        let final = v;
        if (atual && typeof atual === 'object' && !Array.isArray(atual) && typeof v === 'object' && !Array.isArray(v)) final = { ...v, ...atual };
        else if (atual != null) final = atual;
        try { localStorage.setItem(k, JSON.stringify(final)); chaves++; } catch (e) { /* sem espaço */ }
    });
    return { ok: true, chaves };
}
