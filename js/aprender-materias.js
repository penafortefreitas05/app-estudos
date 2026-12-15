// ============================================================
// js/aprender-materias.js - Apresentação das matérias no Aprender (v291, 15/12/2026)
// ============================================================
// Uma linha por matéria, escrita a partir dos ASSUNTOS QUE EXISTEM no banco de cartões (data/aprender-cartoes.json),
// sem objetivo curricular inventado (regra da proposta da Sala Design aprovada pelo Nathan em 15/12).
// Ícone: só os de traço de js/icones.js. Matéria nova sem linha aqui aparece com o ícone de livro e sem descrição.

export const MATERIAS_APRENDER = {
    'Banco de Dados & Dados': { icone: 'banco', descricao: 'SGBD, modelagem, SQL, transações, NoSQL, BI e engenharia de dados, e os fundamentos de machine learning e IA.' },
    'Redes & Segurança da Informação': { icone: 'rede', descricao: 'Modelos OSI e TCP/IP, roteamento e protocolos; criptografia, identidade, ataques e gestão de segurança.' },
    'Desenvolvimento, POO & Linguagens': { icone: 'codigo', descricao: 'Orientação a objetos, estruturas de dados e algoritmos, linguagens, web, APIs e Git.' },
    'Engenharia de Software & Agilidade': { icone: 'pilha', descricao: 'Processos e requisitos, métodos ágeis e Scrum, UML e padrões, testes, DevOps e qualidade.' },
    'Arquitetura de TI & Nuvem': { icone: 'nuvem', descricao: 'Nuvem, virtualização, contêineres, alta disponibilidade, observabilidade e arquitetura de software.' },
    'Sistemas Operacionais & Hardware': { icone: 'chip', descricao: 'Processos e memória, Linux, Windows Server, arquitetura de computadores e sistemas distribuídos.' },
    'Governança, Gestão & Projetos de TI': { icone: 'maleta', descricao: 'ITIL, COBIT, governança de dados, PMBOK, BPM e contratações de TI.' },
    'Raciocínio Lógico & Matemática': { icone: 'calculo', descricao: 'Lógica proposicional, conjuntos, combinatória, probabilidade, estatística descritiva e matemática financeira.' },
    'Português': { icone: 'lapis', descricao: 'Interpretação de texto, gramática (crase, concordância, regência, pontuação) e reescrita.' },
    'Micro e Macroeconomia': { icone: 'grafico', descricao: 'Consumidor, firma e mercados; contas nacionais, moeda, política fiscal e monetária, câmbio.' },
    'Direito Administrativo': { icone: 'balanca', descricao: 'Atos administrativos, poderes, organização da administração, serviços públicos e agentes públicos.' },
    'Estatística e Econometria': { icone: 'niveis', descricao: 'Distribuições, inferência e testes de hipóteses, regressão, séries temporais e dados em painel.' },
};

/** { icone, descricao } da matéria (padrão quando não está na lista). */
export function infoDaMateria(materia) {
    return MATERIAS_APRENDER[materia] || { icone: 'livro', descricao: '' };
}
