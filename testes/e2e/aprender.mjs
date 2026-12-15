// Checagens de js/aprender-materias.js (v291). As regras de js/aprender-tela.js são checadas no navegador (ap1.py).
const M = await import(new URL('../../js/aprender-materias.js', import.meta.url));
let ok = 0, falha = 0; const t = (n, a, b) => (JSON.stringify(a) === JSON.stringify(b) ? ok++ : (falha++, console.log('FALHA', n, JSON.stringify(a), JSON.stringify(b))));
import { readFileSync } from 'node:fs';
const cartoes = JSON.parse(readFileSync(new URL('../../data/aprender-cartoes.json', import.meta.url)));
const materias = [...new Set(cartoes.map(c => c.materia))];
t('toda matéria do banco tem descrição', materias.filter(m => !M.MATERIAS_APRENDER[m]), []);
t('nenhuma descrição sobrando', Object.keys(M.MATERIAS_APRENDER).filter(m => !materias.includes(m)), []);
t('matéria sem descrição: livro', M.infoDaMateria('Nova'), { icone: 'livro', descricao: '' });
t('descrições curtas (até 130 letras)', Object.values(M.MATERIAS_APRENDER).filter(x => x.descricao.length > 130).length, 0);
const icones = readFileSync(new URL('../../js/icones.js', import.meta.url), 'utf8');
t('ícones existem em js/icones.js', Object.values(M.MATERIAS_APRENDER).filter(x => !new RegExp(`\\n\\s*'?${x.icone}'?:`).test(icones)).map(x => x.icone), []);
console.log(`aprender: ${ok} ok, ${falha} falha(s)`);
if (falha) process.exit(1);
