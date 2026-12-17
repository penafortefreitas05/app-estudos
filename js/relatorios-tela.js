// ============================================================
// js/relatorios-tela.js - Tela "Relatórios" (IA analista, fatia 2, 12/2026)
// ============================================================
// Dia / Semana / Mês, só números (as contas estão em js/relatorios.js).
// Abre na hora com o que está guardado no aparelho (funciona offline) e, com internet,
// busca na nuvem as respostas novas de todos os aparelhos e redesenha.
// O texto da IA (fatia 3) entra depois, no lugar marcado no rodapé.
import { esc, lerLocal, diaLocal, plural } from './util.js';
import { icone } from './icones.js';
import { lerRetratos } from './retrato.js';
import { usuarioAtual, questoes, historico } from './app.js';
import { termometro } from './questoes-prova.js';
import { lerRespostasParaRelatorio, pedirLeituraIA, lerLeituraIANuvem } from './supabase.js';
import * as R from './relatorios.js';
import { TIPOS } from './dia.js';
import { CAUSAS, ORDEM_CAUSAS, contarCausas, leituraDasCausas } from './causas-erro.js';
import { calcularEquilibrio, atrasadas, razaoTexto, JANELA_DIAS } from './equilibrio.js';
import { MODELOS } from './modelo-prova.js';
import { resumirItens } from './lab/itens-prova.js';
import { lerUltimoAgora } from './agora.js';
import { medidasDoPeriodo, ineditasPorMateria, provaDoPeriodo, provasOrdenadas, registrarProva, apagarProva, METAS, MIN_MEDIDA, DIAS_RETENCAO } from './medidas.js';

const ATRIBUTOS = [['logica', 'Lógica'], ['precisao', 'Precisão'], ['estrategia', 'Estratégia'], ['analise', 'Análise'], ['consistencia', 'Consistência']];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const dt = (d) => { const [a, m, x] = d.split('-').map(Number); return new Date(a, m - 1, x, 12); };
const ddmm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const sinal = (n) => (n > 0 ? `+${n}` : String(n));

function rotulo(p, hoje) {
    if (p.tipo === 'dia') {
        if (p.de === hoje) return 'Hoje';
        if (p.de === R.andar(R.periodo('dia', hoje), -1).de) return 'Ontem';
        return `${SEMANA[dt(p.de).getDay()]}, ${ddmm(p.de)}`;
    }
    if (p.tipo === 'semana') return `Semana de ${ddmm(p.de)} a ${ddmm(p.ate)}`;
    const d = dt(p.de); return `${MESES[d.getMonth()][0].toUpperCase()}${MESES[d.getMonth()].slice(1)} de ${d.getFullYear()}`;
}

// inverter: quando descer é bom (erro com certeza), a cor troca
function delta(n, unidade = 'ponto', inverter = false) {
    if (n == null) return '';
    const cl = n === 0 ? 'igual' : (n > 0) !== inverter ? 'sobe' : 'desce';
    const u = unidade ? ` ${unidade}${Math.abs(n) === 1 ? '' : 's'}` : '';
    return `<span class="rel-delta ${cl}">${n === 0 ? 'igual' : `${sinal(n).replace('-', '−')}${u}`}</span>`;
}

// ---------- blocos ----------
function blocoTopoNumeros(rel) {
    const { atual: a, comp, p } = rel;
    const ant = p.tipo === 'semana' ? 'à semana anterior' : 'ao mês anterior';
    const subResp = p.tipo === 'dia'
        ? (comp.mediaResp != null ? `média dos 7 dias antes: ${comp.mediaResp}` : 'sem dias antes para comparar')
        : (comp.porDia != null ? `${comp.porDia} por dia; ${p.tipo === 'semana' ? 'semana anterior' : 'mês anterior'}: ${comp.porDiaAntes}` : 'sem período anterior para comparar');
    const antPct = p.tipo === 'dia' ? 'aos 7 dias antes' : ant;
    const subPct = comp.deltaPct != null ? (comp.deltaPct === 0 ? `igual ${antPct}` : `${delta(comp.deltaPct)} em relação ${antPct}`) : 'pouca base para comparar';
    const terceiro = p.tipo === 'dia'
        ? (() => { const r = lerRetratos()[p.de]; const t = r && TIPOS[r.tipo]; return `<div class="rel-num"><span class="rel-num-r">Tipo do dia</span><b class="rel-num-txt">${t ? esc(t.nome) : '—'}</b><small>${r && r.resultado ? 'dia fechado' : t ? 'dia não fechado' : 'sem registro'}</small></div>`; })()
        : `<div class="rel-num"><span class="rel-num-r">Dias estudados</span><b>${a.diasEstudados}<span class="rel-de"> de ${a.diasPossiveis}</span></b><small>${a.diasPossiveis < R.listaDias(a.de, a.ate).length ? 'até hoje' : 'no período'}</small></div>`;
    return `<div class="rel-nums">
        <div class="rel-num"><span class="rel-num-r">Respostas</span><b>${a.n}</b><small>${subResp}</small></div>
        <div class="rel-num"><span class="rel-num-r">Acerto</span><b>${a.pct}%</b><small>${subPct}</small></div>
        ${terceiro}</div>`;
}

function blocoCerteza(a) {
    const partes = [
        ['cOk', 'Certo com certeza', 'ok'], ['dOk', 'Certo na dúvida', 'alerta'],
        ['dErr', 'Errado na dúvida', 'erros'], ['cErr', 'Errado com certeza', 'erro'],
    ];
    const barra = partes.filter(([k]) => a[k] > 0).map(([k, nome, cor]) => `<span class="rel-seg rel-${cor}" style="flex:${a[k]}" title="${nome}: ${a[k]}"></span>`).join('');
    const lista = partes.map(([k, nome, cor]) => `<li><span class="rel-ponto rel-${cor}" aria-hidden="true"></span>${nome}<b>${a[k]}</b></li>`).join('');
    const nota = a.cErr > 0
        ? `<p class="rel-nota">${icone('alerta')}<span><b>${plural(a.cErr, 'erro', 'erros')} com certeza</b>: o tipo de erro que mais custa na prova. Eles estão no Caderno de erros.</span></p>`
        : (a.dOk > 0 ? `<p class="rel-nota">${icone('duvida')}<span><b>${plural(a.dOk, 'acerto', 'acertos')} na dúvida</b>: ainda não contam na Precisão; voltam na revisão.</span></p>` : '');
    return `<section class="rel-sec"><h3>Como você acertou</h3><div class="rel-barra" role="img" aria-label="${partes.map(([k, n]) => `${n}: ${a[k]}`).join(', ')}">${barra}</div><ul class="rel-leg">${lista}</ul>${nota}</section>`;
}

function blocoPorDia(a, p) {
    const dias = a.porDia; const max = Math.max(1, ...dias.map((d) => d.n));
    const mes = p.tipo === 'mes';
    const cols = dias.map((d) => {
        const pct = d.n ? Math.round((d.ok * 100) / d.n) : null;
        const texto = `${SEMANA[dt(d.dia).getDay()]} ${ddmm(d.dia)}: ${d.n ? `${plural(d.n, 'resposta', 'respostas')}, ${pct}% de acerto` : 'sem respostas'}`;
        const num = Number(d.dia.slice(8));
        const rot = mes ? ([1, 8, 15, 22, 29].includes(num) ? String(num) : '') : SEMANA[dt(d.dia).getDay()];
        const h = d.n ? Math.max(3, Math.round((100 * d.n) / max)) : 0;
        return `<button type="button" class="rel-col" data-rel="dia" data-txt="${esc(texto)}" aria-label="${esc(texto)}" title="${esc(texto)}"><span class="rel-col-area">${h ? `<i style="height:${h}%"></i>` : ''}</span><span class="rel-col-r">${rot}</span></button>`;
    }).join('');
    return `<section class="rel-sec"><h3>Respostas por dia</h3>
        <div class="rel-graf${mes ? ' mes' : ''}"><span class="rel-max">${max}</span><div class="rel-cols">${cols}</div></div>
        <p class="rel-leitura" aria-live="polite">Toque numa barra para ver o dia.</p></section>`;
}

function blocoEquilibrio(dias, hoje) {
    const eq = calcularEquilibrio({ dias, pesos: MODELOS.ti.pesos, hoje });
    const cab = '<h3>Equilíbrio pela prova</h3>';
    if (eq.semBase) return `<section class="rel-sec">${cab}<p class="rel-vazio-sec">Poucas respostas nas últimas ${JANELA_DIAS / 7} semanas para medir o equilíbrio.</p></section>`;
    const rotulo = { atrasada: 'atrasada', ritmo: 'no ritmo', adiantada: 'adiantada' };
    const linhas = eq.materias.map((m) => `<li class="rel-eq rel-eq-${m.faixa}">
        <span class="rel-eq-nome">${esc(m.materia)}</span>
        <span class="rel-eq-num">${razaoTexto(m.razao)}</span>
        <span class="rel-eq-faixa">${rotulo[m.faixa]}</span>
        <span class="rel-eq-det">${Math.round(m.fatia * 100)}% das respostas · ${Math.round(m.peso * 100)}% da prova</span></li>`).join('');
    const atr = atrasadas(eq);
    const prioridade = atr.length ? `<p class="rel-nota">${icone('alvo')}<span><b>Prioridade agora: ${esc(atr[0].materia)}</b> (${razaoTexto(atr[0].razao)} do peso). ${atr.length > 1 ? `Depois: ${atr.slice(1, 3).map((m) => esc(m.materia)).join(' e ')}.` : ''}</span></p>` : '';
    return `<section class="rel-sec">${cab}
        <p class="rel-rodape-sec">Últimas ${JANELA_DIAS / 7} semanas (${ddmm(eq.de)} a ${ddmm(eq.ate)}), ${plural(eq.total, 'resposta', 'respostas')}, contra o peso da prova Bacen TI. 1× = na medida; abaixo de 0,7× está atrasada; acima de 1,5×, adiantada (só revisão até as outras subirem).</p>
        ${prioridade}<ul class="rel-eqs">${linhas}</ul></section>`;
}

function blocoLab(rel) {
    const { total, porMateria } = resumirItens(rel.p.de, rel.p.ate);
    if (!total.n) return '';
    const pct = Math.round((total.ok * 100) / total.n);
    const linhas = Object.entries(porMateria).sort(([, a], [, b]) => b.n - a.n)
        .map(([m, x]) => `<li class="rel-mat"><span class="rel-mat-nome">${esc(m)}</span><span class="rel-mat-pct">${Math.round((x.ok * 100) / x.n)}%</span><span class="rel-mat-barra" aria-hidden="true"><i style="width:${Math.round((x.ok * 100) / x.n)}%"></i></span><span class="rel-mat-n">${plural(x.n, 'item', 'itens')}</span></li>`).join('');
    return `<section class="rel-sec"><h3>Laboratório na prova</h3>
        <p class="rel-sec-txt"><b>${total.ok} de ${total.n}</b> itens certo/errado acertados depois das missões (${pct}%)${total.branco ? `, ${total.branco} em branco` : ''}.</p>
        <ul class="rel-mats">${linhas}</ul>
        <p class="rel-rodape-sec">Mostra se a missão virou acerto de prova. Fica neste aparelho e não entra no equilíbrio das matérias.</p></section>`;
}

function blocoCausas(rel) {
    const a = rel.atual, erros = a.n - a.ok;
    if (!erros) return '';
    const cont = contarCausas(rel.p.de, rel.p.ate);
    const marcados = ORDEM_CAUSAS.reduce((s, k) => s + cont[k], 0);
    const leitura = leituraDasCausas(cont);
    const itens = ORDEM_CAUSAS.map((k) => `<li class="${leitura && leitura.causa === k ? 'top' : ''}"><b>${cont[k]}</b><span>${esc(CAUSAS[k].rotulo)}</span></li>`).join('');
    return `<section class="rel-sec"><h3>Por que você errou</h3>
        ${marcados ? `<ul class="rel-causas">${itens}</ul>` : ''}
        ${leitura ? `<p class="rel-nota">${icone('lampada')}<span>${esc(leitura.texto)}</span></p>` : ''}
        <p class="rel-rodape-sec">${marcados ? `${marcados} de ${plural(erros, 'erro', 'erros')} com causa marcada neste aparelho.` : 'Nenhum erro com causa marcada neste período.'} Marque a causa logo depois de errar: é ela que decide o conserto.</p></section>`;
}

function blocoMaterias(rel) {
    const mats = rel.atual.materias;
    const linhas = mats.map((x) => `<li class="rel-mat">
        <span class="rel-mat-nome">${esc(x.materia)}</span>
        <span class="rel-mat-pct">${x.pct}%${x.delta != null ? ` ${delta(x.delta, '')}` : ''}</span>
        <span class="rel-mat-barra" aria-hidden="true"><i style="width:${x.pct}%"></i></span>
        <span class="rel-mat-n">${plural(x.n, 'resposta', 'respostas')}${x.n < R.MIN_MATERIA ? ' · pouca base' : ''}</span></li>`).join('');
    const fx = [rel.forte && `<p class="rel-fx rel-fx-forte">${icone('estrela')}<span>Mais forte: <b>${esc(rel.forte.materia)}</b> (${rel.forte.pct}%)</span></p>`,
        rel.fraca && `<p class="rel-fx rel-fx-fraca">${icone('alvo')}<span>Onde mais perde: <b>${esc(rel.fraca.materia)}</b> (${rel.fraca.pct}%)</span></p>`].filter(Boolean).join('');
    return `<section class="rel-sec"><h3>Por matéria</h3>${fx}<ul class="rel-mats">${linhas}</ul>
        ${rel.p.tipo !== 'dia' ? `<p class="rel-rodape-sec">Forte e fraca só com ${R.MIN_MATERIA} ou mais respostas na matéria. O número verde ou vermelho compara com o período anterior, em pontos.</p>` : ''}</section>`;
}

function blocoAtributos(rel) {
    const at = rel.atributos;
    if (!at) return `<section class="rel-sec"><h3>Atributos do candidato</h3><p class="rel-vazio-sec">O app começou a guardar os atributos dia a dia em 12/12/2026. Daqui para a frente aparecem aqui.</p></section>`;
    const umDia = at.inicio.dia === at.fim.dia;
    const fmt = (v) => (v == null ? '<span class="rel-medindo">medindo</span>' : `${v}`);
    const linhas = ATRIBUTOS.map(([id, nome]) => {
        const i = at.inicio.valores[id], f = at.fim.valores[id];
        const d = !umDia && i != null && f != null ? delta(f - i, '') : '';
        return `<li><span>${nome}</span>${umDia ? '' : `<span class="rel-at-v">${fmt(i)}</span><span class="rel-seta" aria-hidden="true">→</span>`}<span class="rel-at-v"><b>${fmt(f)}</b></span>${d}</li>`;
    }).join('');
    return `<section class="rel-sec"><h3>Atributos do candidato</h3>
        <p class="rel-rodape-sec">${umDia ? `Em ${ddmm(at.fim.dia)}.` : `De ${ddmm(at.inicio.dia)} a ${ddmm(at.fim.dia)}.`} Medidos sobre todas as questões já respondidas, como no personagem; "medindo" = ainda sem base.</p>
        <ul class="rel-ats${umDia ? ' um' : ''}">${linhas}</ul></section>`;
}

function blocoRotina(rel) {
    const { rotina: r, simulados: s } = rel;
    const tipos = Object.entries(r.tipos).filter(([t]) => TIPOS[t]).map(([t, n]) => `${TIPOS[t].nome}: ${n}`).join(' · ');
    const linhas = [
        r.completos ? `<li>${icone('feito')}<span>${plural(r.completos, 'dia fechado', 'dias fechados')} no motor do dia</span></li>` : '',
        tipos ? `<li>${icone('calendario')}<span>${esc(tipos)}</span></li>` : '',
        r.lab + r.bolso ? `<li>${icone('rede')}<span>${plural(r.lab + r.bolso, 'missão', 'missões')} do Laboratório</span></li>` : '',
        ...s.map((x) => `<li>${icone('relogio')}<span>Simulado de ${ddmm(x.dia)}: ${x.acertos} de ${x.total} (${x.pct}%)</span></li>`),
    ].filter(Boolean).join('');
    if (!linhas) return '';
    return `<section class="rel-sec"><h3>Rotina</h3><ul class="rel-rotina">${linhas}</ul>
        <p class="rel-rodape-sec">Tipo do dia, missões e simulados vêm deste aparelho.</p></section>`;
}

// ---------- medidas do Protocolo (v277) ----------
// v294: o termômetro das questões de prova real (desde o começo; o período tem pouca base)
function cartaoQuestoesProva() {
    const t = termometro(questoes || [], historico || {});
    const app = t.app.pct == null ? '' : ` · nas do app: ${t.app.pct}%`;
    return cartaoMedida({ nome: 'Questões de prova', m: t.prova, quando: 'de prova', texto: `${t.prova.x} de ${t.prova.n} na 1ª vez${app}` });
}
function cartaoMedida({ nome, m, texto, quando, menorMelhor = false }) {
    if (!m.base) {
        return `<div class="rel-med-c base"><span class="rel-num-r">${nome}</span><b>${m.pct == null ? '—' : `${m.pct}%`}</b>
            <small>${m.n ? `${m.x} de ${m.n} · ` : ''}pouca base (${MIN_MEDIDA}+ ${quando})</small><small class="rel-med-meta">meta: ${menorMelhor ? 'até ' : ''}${m.meta}%</small></div>`;
    }
    const d = m.delta == null ? '' : ` ${delta(m.delta, 'ponto', menorMelhor)}`;
    return `<div class="rel-med-c ${m.naMeta ? 'ok' : 'abaixo'}"><span class="rel-num-r">${nome}</span><b>${m.pct}%</b>
        <small>${texto}${d}</small><small class="rel-med-meta">${m.naMeta ? 'na meta' : menorMelhor ? 'acima do limite' : 'abaixo da meta'} (${menorMelhor ? 'até ' : ''}${m.meta}%)</small></div>`;
}

function cartaoProva(p) {
    const { atual, anterior, doMes } = provaDoPeriodo(p.ate);
    if (!atual) {
        return `<div class="rel-med-c falta"><span class="rel-num-r">Prova do mês</span><b class="rel-num-txt">nenhuma</b>
            <small>Faça uma prova oficial anterior completa e registre a nota abaixo.</small></div>`;
    }
    const comp = anterior ? ` ${delta(atual.pct - anterior.pct, 'ponto')}` : '';
    return `<div class="rel-med-c ${doMes ? 'feita' : 'falta'}"><span class="rel-num-r">Prova do mês</span><b>${atual.liquida}<span class="rel-de"> líquida</span></b>
        <small>${esc(atual.nome)}, ${ddmm(atual.dia)}: ${atual.pct}% do total${comp}</small>
        <small class="rel-med-meta">${doMes ? 'feita neste mês' : 'falta a deste mês'}</small></div>`;
}

function formularioProva(hoje, erro) {
    return `<form class="rel-prova-form" data-rel-form="prova" novalidate>
        <p class="rel-sec-txt"><b>Registrar prova oficial</b>: a prova anterior inteira, com o tempo da prova, sem consulta. Branco = itens − certos − errados.</p>
        <label class="rel-campo rel-campo-larga">Prova<input name="nome" type="text" maxlength="60" placeholder="Ex.: Bacen 2024 TI" autocomplete="off"></label>
        <label class="rel-campo">Data<input name="dia" type="date" value="${hoje}" max="${hoje}"></label>
        <label class="rel-campo">Itens<input name="itens" type="number" inputmode="numeric" min="10" max="300" value="120"></label>
        <label class="rel-campo">Certos<input name="certos" type="number" inputmode="numeric" min="0" max="300"></label>
        <label class="rel-campo">Errados<input name="errados" type="number" inputmode="numeric" min="0" max="300"></label>
        ${erro ? `<p class="rel-ia-erro rel-campo-larga" role="alert">${icone('alerta')}<span>${esc(erro)}</span></p>` : ''}
        <div class="rel-prova-acoes rel-campo-larga"><button type="submit" class="rel-pedir">${icone('certo')}Salvar a nota</button><button type="button" class="rel-link" data-rel="prova-cancelar">Cancelar</button></div>
    </form>`;
}

function listaProvas(apagando) {
    const lista = provasOrdenadas();
    if (!lista.length) return '';
    const itens = [...lista].reverse().map((x) => `<li><span>${ddmm(x.dia)} · ${esc(x.nome)}</span><span class="rel-prova-n"><b>${x.liquida}</b> (${x.pct}%) · ${x.certos} C, ${x.errados} E, ${x.brancos} em branco</span>
        <button type="button" class="rel-link${apagando === x.id ? ' perigo' : ''}" data-rel="prova-apagar" data-id="${esc(x.id)}">${apagando === x.id ? 'Toque de novo para apagar' : 'Apagar'}</button></li>`).join('');
    return `<details class="rel-provas"><summary>Provas registradas (${lista.length})</summary><ul>${itens}</ul></details>`;
}

function blocoMedidas(rel, hoje, ui) {
    const md = medidasDoPeriodo(rel.atual, rel.antes);
    const quando = rel.p.tipo === 'dia' ? 'hoje' : rel.p.tipo === 'semana' ? 'na semana' : 'no mês';
    const cartoes = [
        cartaoMedida({ nome: 'Inéditas', m: md.inedita, quando: 'inéditas', texto: `${md.inedita.x} de ${md.inedita.n} na primeira vez` }),
        cartaoMedida({ nome: 'Retenção', m: md.retencao, quando: 'voltas', texto: `${md.retencao.x} de ${md.retencao.n} depois de ${DIAS_RETENCAO}+ dias` }),
        cartaoMedida({ nome: 'Erro com certeza', m: md.certezaErro, quando: 'com certeza', menorMelhor: true, texto: `${md.certezaErro.x} de ${md.certezaErro.n} marcadas com certeza` }),
        cartaoProva(rel.p),
        cartaoQuestoesProva(),
    ].join('');
    const niveis = rel.p.tipo !== 'dia' ? ineditasPorMateria(rel.atual) : [];
    const linhasNiv = niveis.map((x) => `<li class="rel-mat${x.naMeta ? '' : ' abaixo'}"><span class="rel-mat-nome">${esc(x.materia)}</span><span class="rel-mat-pct">${x.pct}%</span>
        <span class="rel-mat-barra rel-mat-meta" style="--meta:${METAS.inedita}%" aria-hidden="true"><i style="width:${x.pct}%"></i></span><span class="rel-mat-n">${plural(x.n, 'inédita', 'inéditas')}</span></li>`).join('');
    const nivel = niveis.length ? `<h4 class="rel-sub">Inéditas por matéria</h4><ul class="rel-mats">${linhasNiv}</ul>
        <p class="rel-rodape-sec">Só matérias com 8 ou mais inéditas ${quando}. A linha marca a meta de ${METAS.inedita}%: abaixo dela, a matéria ainda não está pronta para avançar.</p>` : '';
    const acao = ui.formProva ? formularioProva(hoje, ui.erroProva) : `<button type="button" class="rel-pedir rel-pedir-2" data-rel="prova-abrir">${icone('lapis')}Registrar prova do mês</button>`;
    return `<section class="rel-sec rel-med"><h3>Medidas do Protocolo</h3>
        <div class="rel-meds">${cartoes}</div>
        <p class="rel-rodape-sec"><b>Questões de prova</b>: acerto na primeira vez nas questões que caíram em prova (aba do Simulado), desde o começo. <b>Inéditas</b>: questão respondida pela primeira vez (a que mais parece prova). <b>Retenção</b>: a questão voltou depois de ${DIAS_RETENCAO} dias ou mais. <b>Erro com certeza</b>: das que você marcou "Tenho certeza", quantas estavam erradas. <b>Prova do mês</b>: certos − errados, como no Cebraspe. Contam todas as respostas, de todos os aparelhos.</p>
        ${nivel}${acao}${listaProvas(ui.apagando)}</section>`;
}

// ---------- v283: o "Agora" do Bloco do dia, no espaço da IA (Dia de hoje) ----------
function blocoAgora(hoje) {
    const u = lerUltimoAgora(hoje);
    const abrir = `<button type="button" class="rel-pedir" data-rel="abrir-bloco">${icone('alvo')}Abrir o Bloco do dia</button>`;
    if (!u) return `<section class="rel-sec rel-agora"><h3>Agora</h3><p class="rel-sec-txt">Abra o Bloco do dia: o app monta o que fazer agora, com os botões.</p>${abrir}</section>`;
    if (u.tudoFeito || !u.principal) return `<section class="rel-sec rel-agora"><h3>Agora</h3><p class="rel-sec-txt">${icone('certo')} Tudo o que o app tinha para hoje está feito.</p></section>`;
    return `<section class="rel-sec rel-agora"><h3>Agora</h3>
        <p class="rel-agora-tit"><b>${esc(u.principal.titulo)}</b> · cerca de ${u.principal.minutos} min</p>
        ${u.texto ? `<p class="rel-agora-ia">${icone('ia')}<span>${esc(u.texto)}</span></p>` : `<p class="rel-sec-txt">${esc(u.principal.porque)}</p>`}
        ${u.extras.length ? `<p class="rel-rodape-sec">Depois: ${u.extras.map(esc).join(' · ')}</p>` : ''}
        ${abrir}</section>`;
}

// ---------- leitura da IA ----------
const quando = (iso) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? `${ddmm(diaLocal(d))} às ${hora(d.getTime())}` : ''; };

/** estadoIA: { carregando, erro } da chave atual. ctx: { pacote, chave, motivoSemPacote, online, logado } */
function blocoLeitura(ctx, estadoIA) {
    const titulo = ctx.tipo === 'dia' ? 'Leitura de hoje' : ctx.tipo === 'semana' ? 'Leitura da semana' : 'Leitura do mês';
    const cab = `<h3 class="rel-ia-tit">${icone('ia')}${titulo}</h3>`;
    if (!ctx.pacote) return `<section class="rel-sec rel-leit">${cab}<p class="rel-vazio-sec">${esc(ctx.motivoSemPacote)}</p></section>`;
    const salva = R.lerLeitura(ctx.tipo, ctx.de);
    const marca = R.marcaDe(ctx.pacote);
    const podePedir = ctx.online && ctx.logado && !estadoIA.carregando;
    const botao = (rotulo) => `<button type="button" class="rel-pedir" data-rel="ia" ${podePedir ? '' : 'disabled'}>${icone('ia')}${rotulo}</button>`;
    let corpo = '';
    if (estadoIA.carregando) corpo = `<p class="rel-ia-carregando" role="status"><span class="rel-ponto-pulsa" aria-hidden="true"></span>A IA está lendo os seus números…</p>`;
    else if (salva) corpo = `<div class="rel-ia-texto">${R.textoParaHtml(salva.texto, esc)}</div>`;
    const meta = salva && !estadoIA.carregando
        ? `<p class="rel-ia-meta">Escrita em ${quando(salva.criadoEm)}.${salva.marca && salva.marca !== marca ? ' Os números mudaram depois disso.' : ''}</p>` : '';
    const erro = estadoIA.erro ? `<p class="rel-ia-erro" role="alert">${icone('alerta')}<span>${esc(estadoIA.erro)}</span></p>` : '';
    let acao = '';
    if (!estadoIA.carregando) {
        if (!ctx.logado) acao = '<p class="rel-ia-meta">Entre na conta para pedir a leitura da IA.</p>';
        else if (!ctx.online) acao = `<p class="rel-ia-meta">Sem internet: ${salva ? 'esta é a última leitura guardada.' : 'a leitura chega quando houver sinal. Os números acima já valem.'}</p>`;
        else if (!salva) acao = botao('Pedir a leitura da IA');
        else if (salva.marca && salva.marca !== marca) acao = botao('Atualizar a leitura');
    }
    return `<section class="rel-sec rel-leit">${cab}${corpo}${meta}${erro}${acao}
        <p class="rel-rodape-sec">A IA recebe só estes números (nunca as questões) e não decide o seu dia: quem decide é o app. Até 6 leituras novas por dia.</p></section>`;
}

// ---------- tela ----------
export function abrirRelatorios() {
    document.querySelector('.rel')?.remove();
    const el = document.createElement('div');
    el.className = 'rel';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Relatórios');
    document.body.appendChild(el);
    document.body.classList.add('rel-aberta');

    const hoje = diaLocal();
    let tipo = 'semana', p = R.periodo(tipo, hoje);
    let cache = R.lerCache(usuarioAtual ? usuarioAtual.id : null);
    let estado = navigator.onLine === false ? 'offline' : (usuarioAtual ? 'buscando' : 'sem-login');

    const estadoIA = {};   // chave -> { carregando, erro }
    const ui = { formProva: false, erroProva: null, apagando: null };   // prova do mês (v277)
    let ctxIA = null;
    const buscadasNuvem = new Set();

    function montarCtxIA(dias, rel) {
        const logado = Boolean(usuarioAtual), online = navigator.onLine !== false;
        if (p.tipo === 'dia') {
            const base = { tipo: 'dia', de: hoje, chave: `dia|${hoje}`, logado, online };
            if (p.de !== hoje) return { ...base, de: p.de, chave: `dia|${p.de}`, pacote: null, motivoSemPacote: 'A leitura da IA do Dia é a de hoje: volte para "Hoje".' };
            const salvo = lerLocal('focopro_lab_dia_tipo', null);
            if (!salvo || salvo.dia !== hoje || !TIPOS[salvo.escolhido || salvo.sugerido]) return { ...base, pacote: null, motivoSemPacote: 'Abra a tela inicial uma vez hoje para o app escolher o tipo do dia; depois a IA explica o porquê.' };
            const ontem = R.andar(R.periodo('dia', hoje), -1);
            const relOntem = R.relatorio({ dias, retratos: lerRetratos(), simulados: lerLocal('appEstudos_Simulados', []), p: ontem, hoje });
            const ult7 = R.resumir(dias, R.anterior(R.periodo('dia', hoje)).de, ontem.de, hoje);
            if (!relOntem.atual.n && !ult7.n) return { ...base, pacote: null, motivoSemPacote: 'Sem respostas nos últimos 7 dias: ainda não há o que ler.' };
            const pacote = R.resumoParaIA(relOntem, { hoje: { tipo: salvo.escolhido || salvo.sugerido, motivo: salvo.motivo }, ultimos7: ult7, de: hoje, ate: hoje });
            return { ...base, pacote };
        }
        const base = { tipo: p.tipo, de: p.de, chave: `${p.tipo}|${p.de}`, logado, online };
        if (!rel.atual.n) return { ...base, pacote: null, motivoSemPacote: 'Sem respostas neste período.' };
        return { ...base, pacote: R.resumoParaIA(rel) };
    }

    async function pedirLeitura() {
        const ctx = ctxIA; if (!ctx || !ctx.pacote) return;
        const k = ctx.chave;
        estadoIA[k] = { carregando: true };
        desenhar();
        const r = await pedirLeituraIA(ctx.pacote);
        if (r && r.ok && r.texto) { R.guardarLeitura(ctx.tipo, ctx.de, { texto: r.texto, criadoEm: r.criadoEm, marca: R.marcaDe(ctx.pacote) }); estadoIA[k] = {}; }
        else estadoIA[k] = { erro: (r && r.message) || 'A IA não respondeu. Tente de novo mais tarde.' };
        if (el.isConnected) desenhar();
    }

    // sem leitura neste aparelho: procura uma pedida em outro aparelho (uma vez por período)
    function procurarNaNuvem(ctx) {
        if (!ctx || !ctx.logado || !ctx.online || buscadasNuvem.has(ctx.chave) || R.lerLeitura(ctx.tipo, ctx.de)) return;
        buscadasNuvem.add(ctx.chave);
        lerLeituraIANuvem(ctx.tipo, ctx.de).then((x) => {
            if (!x || R.lerLeitura(ctx.tipo, ctx.de)) return;
            R.guardarLeitura(ctx.tipo, ctx.de, { texto: x.texto, criadoEm: x.criadoEm, marca: null });
            if (el.isConnected) desenhar();
        });
    }

    const fechar = () => { el.remove(); document.body.classList.remove('rel-aberta'); document.removeEventListener('keydown', tecla); };
    const tecla = (e) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', tecla);

    function linhaEstado(rel) {
        const quando = cache && cache.atualizadoEm ? `${diaLocal(cache.atualizadoEm) === hoje ? 'hoje' : ddmm(diaLocal(cache.atualizadoEm))} às ${hora(cache.atualizadoEm)}` : null;
        if (estado === 'buscando') return `${icone('nuvem')}<span>Buscando as respostas de todos os aparelhos…</span>`;
        if (estado === 'ok') return `${icone('certo')}<span>Atualizado agora, com todos os aparelhos.</span>`;
        const parcial = rel && rel.atual.soAparelho ? ' Os dias depois disso contam só as respostas deste aparelho.' : '';
        if (estado === 'offline') return `${icone('nuvem')}<span>Sem internet. ${quando ? `Nuvem lida ${quando}.` : 'Ainda sem leitura da nuvem.'}${parcial}</span>`;
        if (estado === 'sem-login') return `${icone('nuvem')}<span>Entre na conta para somar as respostas de todos os aparelhos.${parcial}</span>`;
        return `${icone('alerta')}<span>Não deu para falar com a nuvem. ${quando ? `Números de ${quando}.` : ''}${parcial}</span>`;
    }

    function desenhar() {
        const dias = R.montarDias(cache, lerRetratos());
        const rel = R.relatorio({ dias, retratos: lerRetratos(), simulados: lerLocal('appEstudos_Simulados', []), p, hoje });
        const proximoFuturo = R.andar(p, 1).de > hoje;
        const temAlgo = Object.keys(dias).length > 0;
        ctxIA = montarCtxIA(dias, rel);
        const leitura = blocoLeitura(ctxIA, estadoIA[ctxIA.chave] || {});
        const corpo = rel.atual.n
            ? `${blocoTopoNumeros(rel)}${p.tipo === 'dia' && p.de === hoje ? blocoAgora(hoje) : ''}${blocoMedidas(rel, hoje, ui)}${leitura}${blocoCerteza(rel.atual)}${blocoCausas(rel)}${blocoLab(rel)}${p.tipo !== 'dia' ? blocoPorDia(rel.atual, p) : ''}${blocoMaterias(rel)}${p.tipo !== 'dia' ? blocoEquilibrio(dias, hoje) : ''}${blocoAtributos(rel)}${p.tipo !== 'dia' ? blocoRotina(rel) : ''}`
            : `<p class="rel-vazio">${!temAlgo && estado === 'buscando' ? 'Carregando…' : 'Nenhuma resposta neste período.'}</p>${p.tipo === 'dia' && p.de === hoje ? blocoAgora(hoje) : ''}${blocoMedidas(rel, hoje, ui)}${p.tipo === 'dia' && p.de === hoje ? leitura : ''}${blocoLab(rel)}${p.tipo !== 'dia' ? blocoRotina(rel) : ''}`;
        el.innerHTML = `<header class="rel-topo"><p class="rel-titulo">${icone('calendario')}Relatórios</p><button type="button" class="rel-x" data-rel="fechar" aria-label="Fechar">${icone('fechar')}</button></header>
            <div class="rel-corpo">
                <div class="rel-abas" role="tablist">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([v, n]) => `<button type="button" role="tab" aria-selected="${tipo === v}" class="${tipo === v ? 'ativa' : ''}" data-rel="aba" data-v="${v}">${n}</button>`).join('')}</div>
                <div class="rel-nav"><button type="button" class="rel-seta-nav" data-rel="ant" aria-label="Período anterior">‹</button><p class="rel-periodo">${esc(rotulo(p, hoje))}</p><button type="button" class="rel-seta-nav" data-rel="prox" aria-label="Próximo período" ${proximoFuturo ? 'disabled' : ''}>›</button></div>
                <p class="rel-estado" role="status">${linhaEstado(rel)}</p>
                ${corpo}
                <p class="rel-ia">${icone('certo')}<span>Os números são calculados no aparelho e funcionam sem internet. A leitura da IA é guardada aqui depois de pedida.</span></p>
            </div>`;
        procurarNaNuvem(ctxIA);
    }

    el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rel]'); if (!b) return;
        const a = b.dataset.rel;
        if (a === 'fechar') return fechar();
        if (a === 'abrir-bloco') { fechar(); document.getElementById('btn-bloco-dia')?.click(); return; }
        if (a === 'prova-abrir') { ui.formProva = true; ui.erroProva = null; desenhar(); el.querySelector('.rel-prova-form input[name="nome"]')?.focus(); return; }
        if (a === 'prova-cancelar') { ui.formProva = false; ui.erroProva = null; desenhar(); return; }
        if (a === 'prova-apagar') {
            const id = b.dataset.id;
            if (ui.apagando === id) { apagarProva(id); ui.apagando = null; } else ui.apagando = id;
            desenhar();
            el.querySelector('.rel-provas')?.setAttribute('open', '');
            return;
        }
        if (a === 'ia') { pedirLeitura(); return; }
        if (a === 'aba') { const ancora = p.ate > hoje ? hoje : p.ate; tipo = b.dataset.v; p = R.periodo(tipo, ancora); desenhar(); return; }
        if (a === 'ant') { p = R.andar(p, -1); desenhar(); return; }
        if (a === 'prox') { const n = R.andar(p, 1); if (n.de <= hoje) { p = n; desenhar(); } return; }
        if (a === 'dia') { const l = el.querySelector('.rel-leitura'); if (l) l.textContent = b.dataset.txt; el.querySelectorAll('.rel-col.sel').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); }
    });

    el.addEventListener('submit', (e) => {
        const f = e.target.closest('[data-rel-form="prova"]'); if (!f) return;
        e.preventDefault();
        const v = Object.fromEntries(new FormData(f).entries());
        const r = registrarProva(v);
        if (!r.ok) {
            ui.erroProva = r.erro; desenhar();
            const nf = el.querySelector('.rel-prova-form');
            if (nf) Object.entries(v).forEach(([k, x]) => { const i = nf.querySelector(`[name="${k}"]`); if (i) i.value = x; });
            return;
        }
        ui.formProva = false; ui.erroProva = null;
        // a prova entra no mês em que foi feita: mostra esse período
        if (r.prova.dia < p.de || r.prova.dia > p.ate) p = R.periodo(tipo, r.prova.dia);
        desenhar();
    });

    desenhar();
    if (estado !== 'buscando') return;
    atualizarDiasDaNuvem().then((c) => {
        if (!el.isConnected) return;
        if (!c) { estado = navigator.onLine === false ? 'offline' : 'falhou'; desenhar(); return; }
        cache = c;
        estado = 'ok';
        desenhar();
    });
}

/**
 * Busca na nuvem as respostas novas (todos os aparelhos) e atualiza o resumo por dia guardado no aparelho.
 * Devolve o cache novo, ou null (sem login, sem rede ou erro). Usado pelos Relatórios e pela sugestão do Simulado.
 */
export async function atualizarDiasDaNuvem() {
    if (!usuarioAtual || navigator.onLine === false) return null;
    const uid = usuarioAtual.id;
    const guardado = R.lerCache(uid);
    const atual = R.precisaRefazer(guardado) ? null : guardado;   // v1: lê tudo de novo (medidas do Protocolo)
    const desde = R.desdeQuando(atual);
    // v279: sem o banco de questões carregado, não dá para saber o assunto de cada resposta (Regra 3): espera
    if (!questoes || !questoes.length) return null;
    let mapa = null;
    const doBanco = (id) => { if (!mapa) mapa = new Map(questoes.map((q) => [String(q.id), q])); return mapa.get(String(id)); };
    const materiaDe = (id) => { const q = doBanco(id); return q ? q.materia : undefined; };
    const assuntoDe = (id) => { const q = doBanco(id); return q && q.assunto ? { materia: q.materia, assunto: q.assunto } : null; };
    const res = await lerRespostasParaRelatorio(desde);
    if (!res || res.userId !== uid) return null;
    const novo = R.juntarLinhas(atual, res.linhas, desde, materiaDe, res.userId, Date.now(), assuntoDe);
    R.gravarCache(novo);
    return novo;
}
