// Funções pequenas usadas em vários arquivos (refatoração parte 2, 12/2026).
// Antes cada arquivo tinha a sua cópia; um conserto num lugar esquecia os outros.
// Este arquivo não importa nada: qualquer módulo pode importar daqui sem risco de import circular.

// ---------- localStorage (sempre em JSON) ----------
// Valor guardado; ausente, null, JSON quebrado ou sem armazenamento → padrao
export function lerLocal(chave, padrao) {
    try {
        const v = JSON.parse(localStorage.getItem(chave));
        return v == null ? padrao : v;
    } catch (e) {
        return padrao;
    }
}

// Devolve true se gravou (false: sem espaço ou sem armazenamento; o app segue sem guardar)
export function gravarLocal(chave, valor) {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
        return true;
    } catch (e) {
        return false;
    }
}

// ---------- texto ----------
// Escapa texto para entrar no HTML (null/undefined → "")
export function esc(texto) {
    if (texto === null || texto === undefined) return "";
    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Sem acento e em minúsculas (para buscar e comparar)
export function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// "1 questão" / "3 questões"
export function plural(n, um, varios) {
    return `${n} ${n === 1 ? um : varios}`;
}

// ---------- datas (calendário do aparelho, formato AAAA-MM-DD) ----------
// O toISOString daria o dia de Greenwich: depois das 21h no Brasil já seria amanhã.
// Aceita Date, número (ms) ou texto de data; sem argumento, hoje.
export function diaLocal(d = new Date()) {
    const x = d instanceof Date ? d : new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

// Soma n dias (pode ser negativo) a uma data "AAAA-MM-DD"
export function somarDias(dia, n) {
    const [a, m, d] = dia.split('-').map(Number);
    return diaLocal(new Date(a, m - 1, d + n));
}

// ---------- ordem ----------
// Embaralha sempre do mesmo jeito para a mesma semente (ex.: a alternativa certa não fica
// sempre na mesma posição, mas a ordem não muda a cada vez que a tela abre)
export function ordemFixa(n, semente) {
    let h = 0; for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
}
