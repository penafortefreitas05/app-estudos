// Checagens de js/equilibrio.js (node testes/e2e/equilibrio.mjs, na pasta do app)
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const E = await import(new URL('../../js/equilibrio.js', import.meta.url));
const { MODELOS } = await import(new URL('../../js/modelo-prova.js', import.meta.url));
let ok = 0, falha = 0; const t = (nome, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', nome, JSON.stringify(a), JSON.stringify(b))));
const P = MODELOS.ti.pesos;
const D = (m) => ({ m });
// os números reais do Nathan de 29/10 a 11/12 (1.302 respostas), num dia só dentro da janela
const dias = {
    '2026-12-01': D({ 'Redes & Segurança da Informação': [359, 300], 'Sistemas Operacionais & Hardware': [245, 200], 'Engenharia de Software & Agilidade': [166, 140], 'Banco de Dados & Dados': [146, 110], 'Desenvolvimento, POO & Linguagens': [127, 90], 'Português': [56, 45], 'Governança, Gestão & Projetos de TI': [56, 50], 'Raciocínio Lógico & Matemática': [49, 40], 'Arquitetura de TI & Nuvem': [36, 30], 'Micro e Macroeconomia': [32, 28], 'Direito Administrativo': [30, 25], 'Matéria fora da prova': [100, 50] }),
    '2026-11-01': D({ 'Português': [500, 400] }),   // fora da janela de 28 dias
};
const eq = E.calcularEquilibrio({ dias, pesos: P, hoje: '2026-12-12' });
t('janela de 28 dias', [eq.de, eq.ate], ['2026-11-15', '2026-12-12']);
t('total só das matérias da prova', eq.total, 1302);
t('ordem do peso: Português primeiro', eq.materias[0].materia, 'Português');
const r = Object.fromEntries(eq.materias.map((m) => [m.materia, [Math.round(m.razao * 10) / 10, m.faixa]]));
t('Português 0,2 atrasada', r['Português'], [0.2, 'atrasada']);
t('BD 0,7 no ritmo (0,75)', r['Banco de Dados & Dados'], [0.7, 'ritmo']);
t('Dev 1,5 no ritmo (1,46)', r['Desenvolvimento, POO & Linguagens'], [1.5, 'ritmo']);
t('Redes 2,8 adiantada', r['Redes & Segurança da Informação'], [2.8, 'adiantada']);
t('SO 5,6 adiantada', r['Sistemas Operacionais & Hardware'], [5.6, 'adiantada']);
t('atrasadas na ordem do peso', E.atrasadas(eq).map((m) => m.materia), ['Português', 'Micro e Macroeconomia', 'Raciocínio Lógico & Matemática', 'Arquitetura de TI & Nuvem', 'Direito Administrativo']);
t('razão em texto', E.razaoTexto(0.214), '0,2×');
t('pouca base', E.calcularEquilibrio({ dias: { '2026-12-10': D({ 'Português': [10, 5] }) }, pesos: P, hoje: '2026-12-12' }).semBase, true);
t('sem base: nenhuma atrasada', E.atrasadas(E.calcularEquilibrio({ dias: {}, pesos: P, hoje: '2026-12-12' })), []);
t('matéria sem resposta = atrasada com 0', r['Português'] && E.calcularEquilibrio({ dias: { '2026-12-10': D({ 'Redes & Segurança da Informação': [50, 40] }) }, pesos: P, hoje: '2026-12-12' }).materias.find((m) => m.materia === 'Português').faixa, 'atrasada');
console.log(`equilibrio.mjs: ${ok} ok, ${falha} falha(s)`);
process.exit(falha ? 1 : 0);
