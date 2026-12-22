// ============================================================
// js/jogo/extras-redes.js - Plantão de TI: o que cada fase ganha além do chamado do bolso (12/2026)
// ============================================================
// O motor (js/jogo/plantao.js) joga qualquer chamado de js/lab/bolso-missoes.js. Este arquivo enriquece
// fase por fase, sem mexer no conteúdo do bolso:
//   pessoa   : quem abre o chamado { nome, setor, texto } (o texto substitui o "chamado" do bolso)
//   prioridade: 'alta' | 'normal'
//   naoE     : por que cada causa ERRADA não é (mesma ordem de diagnostico.opcoes; null na certa)
//   pista    : para cada causa errada, a pista que já mostrava isso (texto curto, mostrado no erro)
//   questao  : questão no estilo da banca { estilo: 'ce', texto, certo: boolean, explicacao }
//   ajuda    : 'completa' (marcador + nota) | 'marcador' (só onde parou) | 'sintoma' (nada)
//   depois   : o que aconteceu em seguida (mostrado no fechamento): liga um chamado ao próximo
//   v2       : (v297) o chamado no formato 2.0: investigar com ferramentas e consertar agindo no aparelho.
//              { alvo: aparelho com o defeito, rede: { ip, prefixo } da sala, curto: o caminho mais curto
//                ([aparelho, comando]), acoes: { 'tipo' | 'tipo|Aparelho': por que essa ação não resolve aqui } }
// Fase sem extras: o motor usa textos neutros, o chamado do bolso e a pergunta do Laboratório.

export const EXTRAS = {
    // ---------------- Capítulo 1 · O escritório da Ana (um switch, nenhum roteador) ----------------
    'b1-outra-rede': {
        pessoa: { nome: 'Bruno', setor: 'Recepção', texto: 'Oi! Primeiro dia no PC3 e ele não imprime, nem aparece ninguém na rede. O cabo está bem preso, já conferi duas vezes.' },
        prioridade: 'normal',
        naoE: [
            'Com o cabo ruim, a porta do PC3 nem subiria. O switch mostra a Fa0/3 conectada: o enlace está bom.',
            null,
            'Gateway serve para SAIR da rede, e o escritório é uma sala só, com um switch e nenhum roteador. Entre vizinhos, gateway não entra na conta.',
            'O PC1 faz ping na impressora (192.168.10.20) e recebe resposta. Ela está ligada.'
        ],
        pista: [
            'show interfaces status: Fa0/3 connected',
            null,
            'mapa: um switch, nenhum roteador',
            'ping do PC1 em 192.168.10.20: resposta'
        ],
        questao: {
            estilo: 'ce',
            texto: 'Os hosts 192.168.10.11/24 e 192.168.20.13/24, ligados ao mesmo switch e sem roteador, conseguem se comunicar diretamente por estarem no mesmo meio físico.',
            certo: false,
            explicacao: 'Mesmo switch não basta. Com /24, os três primeiros números definem a rede: 10 e 20 são redes diferentes, e sem roteador uma não alcança a outra.'
        },
        ajuda: 'completa',
        depois: 'O Bruno imprimiu. No fim da manhã, o Diego, do PC2, liga: ele acha o PC do Bruno, mas não acha o resto do escritório.',
        v2: {
            alvo: 'PC3', rede: { ip: '192.168.10.0', prefixo: 24 },
            curto: [['PC3', 'ping 192.168.10.20'], ['PC3', 'ipconfig'], ['PC1', 'ipconfig']],
            acoes: {
                gateway: 'Gateway leva para FORA da rede, e aqui nem existe roteador. O PC3 não precisa sair da sala: precisa estar na mesma rede dos colegas.',
                mascara: 'Mudar a máscara não tira o PC3 da rede 20. Com /16 ele até acha que a impressora é vizinha, mas a impressora (/24) não acha o PC3, e a resposta não volta.',
                ligar: 'A porta do PC3 já está ligada (connected). O enlace está bom: o problema é de endereço.',
                desligar: 'Desligar uma porta isola quem está nela. Isso nunca conserta comunicação.'
            }
        }
    },
    'b1-mascara': {
        pessoa: { nome: 'Diego', setor: 'Contabilidade', texto: 'Coisa estranha: o PC do Bruno eu acho, mas o PC1 e a impressora não. Meu IP continua 192.168.10.14, ninguém mexeu nele. Mexeu?' },
        prioridade: 'normal',
        naoE: [
            'IP duplicado faz a rede falhar de vez em quando, para um ou outro. Aqui o padrão é fixo: o .13 sempre responde, o .11 e o .20 nunca.',
            null,
            'O defeito acompanha o PC2, não o PC1: o PC2 é o único com máscara diferente dos outros.',
            'Todo mundo está na mesma sala e não há roteador. Gateway não decide quem é vizinho: quem decide é a máscara.'
        ],
        pista: [
            'ping do PC2: .13 responde sempre, .11 nunca',
            null,
            'ipconfig do PC2: máscara 255.255.255.252 (/30)',
            'mapa: um switch, nenhum roteador'
        ],
        questao: {
            estilo: 'ce',
            texto: 'Um host configurado com 192.168.10.14/30 considera o endereço 192.168.10.11 parte da sua própria rede.',
            certo: false,
            explicacao: '/30 forma blocos de 4 endereços. O bloco do .14 vai de .12 (rede) a .15 (broadcast). O .11 fica no bloco anterior, fora da rede dele.'
        },
        ajuda: 'completa',
        depois: 'Diego voltou a imprimir. No dia seguinte cedo, o Bruno abre outro chamado: agora o PC3 sumiu de vez.',
        v2: {
            alvo: 'PC2', rede: { ip: '192.168.10.0', prefixo: 24 },
            curto: [['PC2', 'ping 192.168.10.11'], ['PC2', 'ipconfig'], ['PC1', 'ipconfig']],
            acoes: {
                'ip|PC2': 'O IP do PC2 (192.168.10.14) é válido e está na rede certa. O que encolheu a rede dele foi a máscara.',
                'mascara|PC1': 'Aí é o PC1 que fica num bloquinho e perde o resto da sala. O PC1 estava certo (/24): o defeito está no PC2.',
                gateway: 'Não há roteador, e ninguém aqui precisa sair da sala. Quem decide quem é vizinho é a máscara, não o gateway.',
                ligar: 'As portas estão todas ligadas (connected): o .13 responde ao PC2. O enlace está bom.',
                desligar: 'Desligar uma porta isola quem está nela. Isso nunca conserta comunicação.'
            }
        }
    },
    'b1-porta': {
        pessoa: { nome: 'Bruno', setor: 'Recepção', texto: 'De novo eu, desculpa! Ontem, depois do conserto, tudo funcionou. Hoje o PC3 não fala com ninguém. O IP é o mesmo de ontem.' },
        prioridade: 'alta',
        naoE: [
            'O ipconfig do PC3 mostra 192.168.10.13 /24, exatamente o IP que funcionou ontem.',
            null,
            'Sem roteador, gateway não muda nada dentro da sala. E ontem o PC3 funcionava assim.',
            'Tabela MAC cheia faz o switch espalhar quadros para todas as portas, não isolar uma só. Aqui só a Fa0/3 parou.'
        ],
        pista: [
            'ipconfig do PC3: 192.168.10.13 /24',
            null,
            'mapa: um switch, nenhum roteador',
            'show interfaces status: só a Fa0/3 disabled'
        ],
        questao: {
            estilo: 'ce',
            texto: 'Uma porta de switch desligada administrativamente (shutdown) continua encaminhando quadros de camada 2, mas descarta os pacotes IP.',
            certo: false,
            explicacao: 'Shutdown para a porta inteira: nada passa, de nenhuma camada. Por isso o IP certo não adiantava.'
        },
        ajuda: 'completa',
        depois: 'Com o escritório da Ana estável, a empresa cresceu: agora são dois setores, Financeiro e Administrativo, ligados por um roteador. Capítulo 2.',
        v2: {
            alvo: 'SW-Escritorio', rede: { ip: '192.168.10.0', prefixo: 24 },
            curto: [['PC3', 'ping 192.168.10.11'], ['PC3', 'ipconfig'], ['SW-Escritorio', 'show interfaces status']],
            acoes: {
                'ip|PC3': 'O IP do PC3 já estava certo (192.168.10.13, o mesmo de ontem). Com a porta parada, nenhum IP passa.',
                'mascara|PC3': 'A máscara do PC3 está certa (/24). O problema é físico: a porta do switch.',
                gateway: 'Gateway não ajuda quando a própria porta está parada. E aqui nem há roteador.',
                desligar: 'Desligar uma porta isola quem está nela. A Fa0/3 já estava desligada: esse é o defeito, não o conserto.'
            }
        }
    },

    // ---------------- Capítulo 2 · Dois setores e um roteador ----------------
    'b2-gateway': {
        pessoa: { nome: 'Carla', setor: 'Financeiro', texto: 'Bom dia! Trocaram meu PC ontem e agora não acho ninguém do Administrativo. O servidor do meu setor abre normal. Preciso mandar a folha para o Adm até as 10h!' },
        prioridade: 'alta',
        naoE: [
            'O R1 está ligado direto nas duas redes (Gi0/0 e Gi0/1). Rede diretamente conectada entra sozinha na tabela, com C. Não falta rota.',
            null,
            '192.168.20.11 /24 está na rede 192.168.20.0, a mesma do servidor do setor. Tanto que o ping no servidor responde.',
            'Se a Gi0/1 estivesse desligada, o cabo do R1 ficaria vermelho e o ping no 192.168.20.1 falharia. Ele responde.'
        ],
        pista: [
            'show ip interface brief no R1: uma porta em cada rede, as duas up',
            null,
            'ping do Fin1 no Servidor (192.168.20.10): resposta',
            'ping do Fin1 no 192.168.20.1: resposta · cabo verde'
        ],
        questao: {
            estilo: 'ce',
            texto: 'Um host com IP 192.168.20.11/24 precisa acessar um servidor em 192.168.10.11/24. Nessa situação, o gateway padrão do host deve ser um endereço da rede 192.168.10.0/24.',
            certo: false,
            explicacao: 'O gateway fica na rede do próprio host: 192.168.20.1, a porta do roteador no setor. É o roteador que leva o pacote até a 192.168.10.0.'
        },
        ajuda: 'completa',
        depois: 'A Carla mandou a folha a tempo. À tarde, quem liga é o Administrativo: eles não conseguem abrir o Servidor do Financeiro.'
    },
    'b2-volta': {
        pessoa: { nome: 'Rafael', setor: 'Administrativo', texto: 'Preciso conferir a folha que a Carla mandou, mas o Servidor do Financeiro não abre daqui. Ela diz que lá funciona normal. O problema é no meu PC?' },
        prioridade: 'normal',
        naoE: [
            'O Fin1 usa o Servidor normalmente: ele está ligado e responde dentro do setor.',
            null,
            'O R1 tem as duas redes nas portas (rotas C). O pedido do Adm1 passa pelo R1 e chega ao Servidor: o tracert mostra o primeiro salto no 192.168.10.1.',
            'Se o Adm1 estivesse sem gateway, o pedido nem sairia da rede dele. O ipconfig mostra o gateway 192.168.10.1, e a ida funciona.'
        ],
        pista: [
            'ping do Fin1 no Servidor: resposta',
            null,
            'tracert do Adm1: 1º salto 192.168.10.1',
            'ipconfig do Adm1: gateway 192.168.10.1'
        ],
        questao: {
            estilo: 'ce',
            texto: 'Para que um host da rede A receba a resposta de um servidor da rede B, basta que o host da rede A tenha o gateway padrão configurado corretamente.',
            certo: false,
            explicacao: 'Ping é ida e volta. O servidor também precisa de gateway para mandar a resposta para fora da rede dele.'
        },
        ajuda: 'completa',
        depois: 'Na semana seguinte, alguém fez uma "manutenção" no R1 de madrugada. De manhã, os dois setores pararam de se falar.'
    },
    'b2-roteador': {
        pessoa: { nome: 'Carla', setor: 'Financeiro', texto: 'Socorro! Desde a manutenção de ontem, nenhum de nós acha o Administrativo, e eles também não acham a gente. Dentro do setor está tudo normal.' },
        prioridade: 'alta',
        naoE: [
            'Os cabos estão verdes e, dentro de cada setor, todo mundo se fala. O enlace está bom.',
            null,
            'Os PCs continuam com gateway 192.168.20.1, o mesmo de antes da manutenção. Quem mudou foi a porta do roteador.',
            'Rede ligada direto numa porta não precisa de rota estática. O show ip route mostra 192.168.21.0 como C: a porta está na rede errada.'
        ],
        pista: [
            'mapa: todos os cabos verdes',
            null,
            'ipconfig do Fin1: gateway 192.168.20.1',
            'show ip route: C 192.168.21.0/24'
        ],
        questao: {
            estilo: 'ce',
            texto: 'As redes configuradas nas interfaces ativas de um roteador aparecem na tabela de roteamento como diretamente conectadas, sem necessidade de rota estática.',
            certo: true,
            explicacao: 'É o código C do show ip route. Por isso, quando o IP da porta muda, a rede antiga some da tabela e o setor perde a saída.'
        },
        ajuda: 'completa',
        depois: 'Os dois setores voltaram a se falar. Próximo passo da empresa: abrir uma filial em outra cidade. Capítulo 3.'
    }
};
