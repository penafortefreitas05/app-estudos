const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => delete mem[k] };
const d = await import('/home/claude/app-estudos/js/dia.js');
const r = await import('/home/claude/app-estudos/js/revisao.js');
const ok = (n, c, extra='') => console.log((c ? 'OK  ' : 'FALHA ') + n + ' ' + extra);
const N = (o={}) => ({ cadernoAberto: 0, errosCerteza3d: 0, travadas: 0, retestesVencidos: 0, anotacoesVencidas: 0, horas: 1.5, ...o });
const dia = (s) => new Date(s + 'T10:00:00');  // 2026-12-07 = segunda
let t;
t = d.sugerirTipo(N(), { agora: dia('2026-12-07') }); ok('seg sem nada = novo', t.tipo === 'novo', t.motivo);
t = d.sugerirTipo(N({ cadernoAberto: 3 }), { agora: dia('2026-12-08') }); ok('ter = erros', t.tipo === 'erros', t.motivo);
t = d.sugerirTipo(N(), { agora: dia('2026-12-08') }); ok('ter caderno zerado = novo', t.tipo === 'novo', t.motivo);
t = d.sugerirTipo(N({ anotacoesVencidas: 1 }), { agora: dia('2026-12-10') }); ok('qui com 1 anotação = reteste', t.tipo === 'reteste', t.motivo);
t = d.sugerirTipo(N(), { agora: dia('2026-12-10') }); ok('qui sem nada = novo', t.tipo === 'novo', t.motivo);
t = d.sugerirTipo(N({ cadernoAberto: 15 }), { agora: dia('2026-12-09') }); ok('qua caderno 15 = erros', t.tipo === 'erros', t.motivo);
t = d.sugerirTipo(N({ cadernoAberto: 14 }), { agora: dia('2026-12-09') }); ok('qua caderno 14 = novo', t.tipo === 'novo');
t = d.sugerirTipo(N({ cadernoAberto: 40 }), { agora: dia('2026-12-09'), anteriores: ['erros', 'erros'] }); ok('trava 3 dias', t.tipo === 'novo');
t = d.sugerirTipo(N({ retestesVencidos: 1, cadernoAberto: 40 }), { agora: dia('2026-12-11') }); ok('sex: reteste do app antes de erros', t.tipo === 'reteste');
t = d.sugerirTipo(N({ anotacoesVencidas: 17 }), { agora: dia('2026-12-07') }); ok('v258: seg com 17 anotações = novo', t.tipo === 'novo', t.motivo);
t = d.sugerirTipo(N({ anotacoesVencidas: 17, cadernoAberto: 4 }), { agora: dia('2026-12-04') }); ok('v258: sex com 17 anotações = novo', t.tipo === 'novo');
t = d.sugerirTipo(N({ anotacoesVencidas: 16 }), { agora: dia('2026-12-10') }); ok('v258: qui com anotações = reteste', t.tipo === 'reteste', t.motivo);
let ps = d.passosDoTipo('novo', null, { lote: 3, faltam: 3 }); ok('v258: novo tem passo anotações em 2º', ps[1].id === 'anotacoes' && ps[1].titulo.includes('3 anotações'), ps.map(p=>p.id).join(','));
ps = d.passosDoTipo('erros', { n: 2, assunto: 'X', nAssunto: 2 }, { lote: 2 }); ok('v258: erros = revisar, anotações, reestudar, ...', ps.map(p=>p.id).slice(0,3).join(',') === 'revisar,anotacoes,reestudar', ps.map(p=>p.id).join(','));
ps = d.passosDoTipo('reteste', null, { lote: 3 }); ok('v258: reteste sem passo duplicado', ps.filter(p=>p.id==='anotacoes').length === 1);
ps = d.passosDoTipo('leve', null, { lote: 3 }); ok('v258: leve sem anotações', !ps.some(p=>p.id==='anotacoes'));
t = d.sugerirTipo(N({ cadernoAberto: 40 }), { agora: dia('2026-12-12') }); ok('sáb simulado', t.tipo === 'simulado');
t = d.sugerirTipo(N({ cadernoAberto: 40 }), { agora: dia('2026-12-13') }); ok('dom leve', t.tipo === 'leve');
t = d.sugerirTipo(N({ horas: 0.5 }), { agora: dia('2026-12-07') }); ok('30 min leve', t.tipo === 'leve');
// numeros: travadas fora do caderno
const hist = { a: { erros: 3, ultimaResposta: 'errado', travada: true }, b: { erros: 1, ultimaResposta: 'errado' } };
const n = d.numerosDoDia({ historico: hist }); ok('caderno sem travadas', n.cadernoAberto === 1 && n.travadas === 1, JSON.stringify(n));
// passos com reestudar
ok('passos novo com reestudar', d.passosDoTipo('novo', { n: 4, assunto: 'X', nAssunto: 2 })[1].id === 'reestudar');
ok('passos simulado sem reestudar', !d.passosDoTipo('simulado', { n: 4, assunto: 'X', nAssunto: 2 }).some(p => p.id === 'reestudar'));
// travar pela resposta
const h = r.novoRegistro(); const ag = Date.now();
r.aplicarResposta(h, { acertou: false, confianca: 'certeza', momento: ag - 3e8 }); r.aplicarResposta(h, { acertou: false, confianca: 'certeza', momento: ag - 2e8 });
ok('2 erros não trava', !h.travada && h.revisaoEm);
r.aplicarResposta(h, { acertou: false, confianca: 'duvida', momento: ag - 1e8 }); ok('3º erro trava', h.travada && h.revisaoEm === null);
const H = { q1: h };
r.liberarTravadas(H, ['q1'], ag); ok('liberar volta hoje', !h.travada && h.revisaoEm === r.somarDias(d.diaLocal(), 0));
r.aplicarTravadas(H); ok('carga mantém liberada', !h.travada && h.revisaoEm);
r.aplicarResposta(h, { acertou: false, confianca: 'certeza', momento: ag + 1000 }); ok('erra de novo trava', h.travada);
r.aplicarResposta(h, { acertou: true, confianca: 'certeza', momento: ag + 2000 }); ok('acertar destrava', !h.travada && h.revisaoEm);
// carga: rebuild sem liberação
const h2 = { erros: 4, ultimaResposta: 'errado', ultimaData: ag, revisaoEm: '2026-01-01' }; const H2 = { z: h2 };
r.aplicarTravadas(H2); ok('carga trava antigos', h2.travada && h2.revisaoEm === null);
const qs = [{ id: 'z', materia: 'M', assunto: 'A' }, { id: 'q1', materia: 'M', assunto: 'B' }];
ok('reestudar lista', JSON.stringify(r.assuntosParaReestudar(qs, H2)) === JSON.stringify([{ materia: 'M', assunto: 'A', ids: ['z'], n: 1 }]));
// pendência
mem['focopro_lab_dia_log'] = JSON.stringify([{ dia: '2026-12-06', sugerido: 'leve' }, { dia: '2026-12-07', sugerido: 'novo', progresso: { feitos: 2, total: 5, miolo: false } }]);
let p = d.pendenciaDeOntem(dia('2026-12-08')); ok('ontem pela metade', p && p.tipo === 'novo' && p.motivo === 'ficou pela metade', JSON.stringify(p));
mem['focopro_lab_dia_log'] = JSON.stringify([{ dia: '2026-12-07', sugerido: 'novo', progresso: { miolo: true } }]);
ok('ontem completo = sem pendência', d.pendenciaDeOntem(dia('2026-12-08')) === null);
mem['focopro_lab_dia_log'] = JSON.stringify([{ dia: '2026-12-06', sugerido: 'leve' }]);
p = d.pendenciaDeOntem(dia('2026-12-08')); ok('ontem sem abrir (seg) = novo pendente', p && p.tipo === 'novo' && p.motivo === 'ficou sem estudo');
d.decidirPendencia('manter', 'novo', dia('2026-12-08')); ok('decidiu: não pergunta de novo', d.pendenciaDeOntem(dia('2026-12-08')) === null);
ok('manter troca o tipo', JSON.parse(mem['focopro_lab_dia_tipo']).escolhido === 'novo');
// plano
const pl = d.diasDoPlano('erros', 4, dia('2026-12-09'));
ok('plano 28 dias, começa segunda', pl.length === 28 && pl[0].dia === '2026-12-07' && pl[2].quando === 'hoje' && pl[2].tipo === 'erros', pl.slice(0,7).map(x=>x.tipo+':'+x.quando+':'+x.estado).join(' '));
ok('futuro pelo modelo', pl[3].tipo === 'reteste' && pl[5].tipo === 'simulado' && pl[6].tipo === 'leve');
