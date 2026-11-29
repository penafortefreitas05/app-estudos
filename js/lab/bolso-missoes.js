// ============================================================
// js/lab/bolso-missoes.js - Missões de bolso (celular, só toques, 100% offline) - FocoPro, 29/11/2026
// ============================================================
// Cada missão reaproveita a REDE de um chamado do Laboratório (campo base) e roda no mesmo motor:
// os comandos mostram a saída de verdade. O aluno: 1) investiga (toca no aparelho e no comando),
// 2) diagnostica (escolhe a causa), 3) conserta (escolhe a correção; o app aplica e testa de verdade).
// Conserto errado: o teste falha na tela e a rede volta ao estado anterior.
import * as M from './motor.js';

const ap = (r, nome) => r.aparelhos.find(a => a.nome === nome);
const P = (r, nome, porta) => M.porta(ap(r, nome), porta || ap(r, nome).portas[0].nome);
export const pingOk = (r, de, ip) => { const a = ap(r, de); return !!a && M.ping(r, M.novoEstado(), a.id, ip, 1).ok === 1; };
const renovar = (r, ...nomes) => nomes.forEach(n => M.obterIp(r, M.novoEstado(), ap(r, n).id));
const dhcpDe = r => ap(r, 'Servidor').servicoDhcp;

export const CAPITULOS = [
    { id: 'c1', titulo: 'Capítulo 1 · O escritório da Ana', sub: 'IP, máscara e porta do switch' },
    { id: 'c2', titulo: 'Capítulo 2 · Dois setores e um roteador', sub: 'Gateway e IP do roteador' },
    { id: 'c3', titulo: 'Capítulo 3 · Matriz e Filial', sub: 'Rotas estáticas: ida e volta' },
    { id: 'c4', titulo: 'Capítulo 4 · DHCP', sub: 'IP automático, APIPA e pool' }
];

export const MISSOES_BOLSO = [
    // ---------------- Capítulo 1 ----------------
    {
        id: 'b1-outra-rede', cap: 'c1', base: 'p1-chamado-outra-rede', titulo: 'O PC3 não fala com ninguém',
        chamado: 'A Ana reclama: "o PC3 não imprime e não acha os colegas". Os cabos parecem bons.',
        comandos: [['PC3', 'ipconfig'], ['PC3', 'ping 192.168.10.20'], ['PC1', 'ipconfig'], ['PC1', 'ping 192.168.10.20'], ['SW-Escritorio', 'show interfaces status']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O cabo do PC3 está com defeito', 'O IP do PC3 está em outra rede (192.168.20.x)', 'Falta gateway no PC3', 'A impressora está desligada'], certa: 1,
            porque: 'Com máscara /24, os três primeiros números definem a rede. 192.168.20.13 está na rede 20; os colegas e a impressora estão na rede 10. Para o PC3, eles estão "fora", e não há roteador.' },
        consertos: [
            { texto: 'Trocar o IP do PC3 para 192.168.10.13 /24', certo: true, faz: r => { P(r, 'PC3').ip = '192.168.10.13'; P(r, 'PC3').prefixo = 24; } },
            { texto: 'Pôr gateway 192.168.10.1 no PC3', faz: r => { ap(r, 'PC3').gateway = '192.168.10.1'; }, porque: 'Gateway leva para FORA da rede, e aqui nem existe roteador. O problema é o PC3 estar na rede errada.' },
            { texto: 'Trocar a máscara do PC3 para /16', faz: r => { P(r, 'PC3').prefixo = 16; }, porque: 'Com /16 o PC3 até acha que a impressora é vizinha, mas a impressora (/24) não acha o PC3: a resposta não volta. A conta é feita dos dois lados.' }
        ],
        teste: ['PC3', 'ping 192.168.10.20'], resolvido: r => pingOk(r, 'PC3', '192.168.10.20'),
        licao: 'Camada 3: a máscara define a rede. Compare o ipconfig de quem não funciona com o de quem funciona.'
    },
    {
        id: 'b1-mascara', cap: 'c1', base: 'p1-chamado-mascara', titulo: 'O PC2 fala com uns e não com outros',
        chamado: 'O PC2 (192.168.10.14) acessa o PC3, mas não acha o PC1 nem a impressora. E o PC1 também não fala com o PC2. O IP do PC2 é válido.',
        comandos: [['PC2', 'ipconfig'], ['PC2', 'ping 192.168.10.13'], ['PC2', 'ping 192.168.10.11'], ['PC1', 'ping 192.168.10.14'], ['PC1', 'ipconfig']],
        diagnostico: { pergunta: 'Por que o .13 responde e o .11 não?', opcoes: ['IP duplicado na rede', 'A máscara /30 do PC2 deixa a rede dele só de .12 a .15', 'O cabo do PC1 está ruim', 'Falta gateway no PC2'], certa: 1,
            porque: '/30 = blocos de 4 endereços. O bloco do .14 vai de .12 a .15: o .13 está dentro, o .11 e o .20 estão fora. E, mesmo que o pedido do PC1 chegue, a resposta do PC2 não volta.' },
        consertos: [
            { texto: 'Trocar a máscara do PC2 para /24', certo: true, faz: r => { P(r, 'PC2').prefixo = 24; } },
            { texto: 'Trocar a máscara do PC1 para /30', faz: r => { P(r, 'PC1').prefixo = 30; }, porque: 'Aí é o PC1 que fica num bloquinho (.8 a .11) e perde o resto. O defeito está no PC2.' },
            { texto: 'Pôr gateway no PC2', faz: r => { ap(r, 'PC2').gateway = '192.168.10.1'; }, porque: 'Não há roteador, e o problema é a conta da máscara, não a saída da rede.' }
        ],
        teste: ['PC1', 'ping 192.168.10.14'], resolvido: r => pingOk(r, 'PC2', '192.168.10.11') && pingOk(r, 'PC1', '192.168.10.14'),
        licao: 'A máscara define até onde vai a "vizinhança". Ping é ida E volta: a conta vale para os dois lados.'
    },
    {
        id: 'b1-porta', cap: 'c1', base: 'p1-chamado-porta', titulo: 'O PC3 sumiu da rede',
        chamado: 'Ontem tudo funcionava. Hoje o PC3 não responde a ninguém. Ninguém mexeu no IP dele.',
        comandos: [['PC3', 'ipconfig'], ['PC3', 'ping 192.168.10.11'], ['PC1', 'ping 192.168.10.13'], ['SW-Escritorio', 'show interfaces status']],
        diagnostico: { pergunta: 'Onde está o problema?', opcoes: ['IP do PC3 errado', 'A porta Fa0/3 do switch está desligada (shutdown)', 'O PC3 está sem gateway', 'A tabela MAC do switch está cheia'], certa: 1,
            porque: 'O ipconfig do PC3 está certo. O "show interfaces status" mostra a Fa0/3 em disabled: o enlace (camada 1/2) está parado. Na bancada, a luz fica vermelha.' },
        consertos: [
            { texto: 'Ligar a porta Fa0/3 do switch (no shutdown)', certo: true, faz: r => { P(r, 'SW-Escritorio', 'Fa0/3').ligada = true; } },
            { texto: 'Trocar o IP do PC3 para 192.168.10.33', faz: r => { P(r, 'PC3').ip = '192.168.10.33'; }, porque: 'O IP estava certo. Com a porta parada, nenhum IP passa.' },
            { texto: 'Pôr gateway 192.168.10.1 no PC3', faz: r => { ap(r, 'PC3').gateway = '192.168.10.1'; }, porque: 'Gateway não ajuda quando o próprio cabo/porta está parado.' }
        ],
        teste: ['PC3', 'ping 192.168.10.11'], resolvido: r => pingOk(r, 'PC3', '192.168.10.11'),
        licao: 'Diagnóstico de baixo para cima: primeiro o físico (luz/porta), depois o IP.'
    },
    // ---------------- Capítulo 2 ----------------
    {
        id: 'b2-gateway', cap: 'c2', base: 'p2-chamado-gateway', titulo: 'O Fin1 só fala com o próprio setor',
        chamado: 'O Fin1 acessa o Servidor normalmente, mas não alcança ninguém do Administrativo. O resto da empresa funciona.',
        comandos: [['Fin1', 'ipconfig'], ['Fin1', 'ping 192.168.20.10'], ['Fin1', 'ping 192.168.10.11'], ['Fin1', 'ping 192.168.20.1'], ['R1', 'show ip interface brief']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['Falta uma rota no R1', 'O gateway do Fin1 é 192.168.20.254, que não existe', 'O IP do Fin1 está errado', 'A porta Gi0/1 do R1 está desligada'], certa: 1,
            porque: '"Dentro funciona, fora não" aponta para o gateway. O roteador do Financeiro é 192.168.20.1; o .254 não existe, então o Fin1 entrega o pacote a ninguém.' },
        consertos: [
            { texto: 'Gateway do Fin1 = 192.168.20.1', certo: true, faz: r => { ap(r, 'Fin1').gateway = '192.168.20.1'; } },
            { texto: 'Gateway do Fin1 = 192.168.10.1', faz: r => { ap(r, 'Fin1').gateway = '192.168.10.1'; }, porque: 'O gateway precisa estar na MESMA rede do PC. 192.168.10.1 é a porta do outro setor: o Fin1 nem consegue falar com ela.' },
            { texto: 'Criar no R1 uma rota para 192.168.10.0/24', faz: r => { ap(r, 'R1').rotas.push({ rede: '192.168.10.0', prefixo: 24, proximo: '192.168.10.1' }); }, porque: 'O R1 já conhece as duas redes (rotas C, diretamente conectadas). O pacote nem chega até ele.' }
        ],
        teste: ['Fin1', 'ping 192.168.10.11'], resolvido: r => pingOk(r, 'Fin1', '192.168.10.11'),
        licao: '"Local ok, fora não" = suspeite do gateway. Ele tem que ser o IP do roteador NA REDE do PC.'
    },
    {
        id: 'b2-volta', cap: 'c2', base: 'p2-chamado-volta', titulo: 'O Servidor recebe, mas não responde',
        chamado: 'O pessoal do Administrativo não alcança o Servidor. No Financeiro, o Fin1 usa o Servidor normalmente. O roteador parece bem.',
        comandos: [['Adm1', 'ping 192.168.20.10'], ['Adm1', 'tracert 192.168.20.10'], ['Servidor', 'ipconfig'], ['Fin1', 'ping 192.168.20.10'], ['Adm1', 'ipconfig']],
        diagnostico: { pergunta: 'O pedido do Adm1 chega ao Servidor. Por que não há resposta?', opcoes: ['O Servidor está desligado', 'O Servidor não tem gateway: a resposta não tem por onde sair', 'O R1 não tem rota para o Administrativo', 'O Adm1 está sem gateway'], certa: 1,
            porque: 'Ping é ida e volta. A ida funciona (o Adm1 tem gateway). Para responder a outra rede, o Servidor também precisa de gateway, e o dele está vazio.' },
        consertos: [
            { texto: 'Gateway do Servidor = 192.168.20.1', certo: true, faz: r => { ap(r, 'Servidor').gateway = '192.168.20.1'; } },
            { texto: 'Gateway do Adm1 = 192.168.10.1', faz: r => { ap(r, 'Adm1').gateway = '192.168.10.1'; }, porque: 'O Adm1 já está certo: a ida funciona. O que falta é a volta.' },
            { texto: 'Gateway do Servidor = 192.168.10.1', faz: r => { ap(r, 'Servidor').gateway = '192.168.10.1'; }, porque: 'O gateway tem que estar na rede do Servidor (192.168.20.x).' }
        ],
        teste: ['Adm1', 'ping 192.168.20.10'], resolvido: r => pingOk(r, 'Adm1', '192.168.20.10'),
        licao: 'Confira os dois lados: quem pede E quem responde precisam saber sair da rede.'
    },
    {
        id: 'b2-roteador', cap: 'c2', base: 'p2-chamado-roteador', titulo: 'Ninguém do Financeiro sai do setor',
        chamado: 'Depois de uma "manutenção" no roteador, Financeiro e Administrativo não se alcançam. Dentro de cada setor, tudo normal. Os cabos estão verdes.',
        comandos: [['Fin1', 'ipconfig'], ['Fin1', 'ping 192.168.20.1'], ['R1', 'show ip interface brief'], ['R1', 'show ip route'], ['Adm1', 'ping 192.168.10.1']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['Cabo do Financeiro com defeito', 'A Gi0/1 do R1 está com IP de outra rede (192.168.21.1)', 'Os gateways dos PCs estão errados', 'Falta uma rota estática no R1'], certa: 1,
            porque: 'Os PCs usam 192.168.20.1 como gateway, mas a porta do R1 virou 192.168.21.1. Ninguém responde no .20.1: o Financeiro perdeu a saída.' },
        consertos: [
            { texto: 'IP da Gi0/1 do R1 = 192.168.20.1 /24', certo: true, faz: r => { const p = P(r, 'R1', 'Gi0/1'); p.ip = '192.168.20.1'; p.prefixo = 24; } },
            { texto: 'Gateway de todo o Financeiro = 192.168.21.1', faz: r => { ['Fin1', 'Servidor'].forEach(n => { if (ap(r, n)) ap(r, n).gateway = '192.168.21.1'; }); }, porque: '192.168.21.1 está fora da rede dos PCs (192.168.20.0/24): eles não conseguem nem falar com o gateway.' },
            { texto: 'Rota no R1: 192.168.20.0/24 via 192.168.21.1', faz: r => { ap(r, 'R1').rotas.push({ rede: '192.168.20.0', prefixo: 24, proximo: '192.168.21.1' }); }, porque: 'Rota não conserta uma porta com IP errado: o R1 precisa ESTAR na rede 192.168.20.0.' }
        ],
        teste: ['Fin1', 'ping 192.168.10.11'], resolvido: r => pingOk(r, 'Fin1', '192.168.10.11') && pingOk(r, 'Adm1', '192.168.20.11'),
        licao: 'O roteador conhece de cara só as redes das suas portas (rotas C). Porta com IP errado = rede sumida.'
    },
    // ---------------- Capítulo 3 ----------------
    {
        id: 'b3-volta', cap: 'c3', base: 'p3-chamado-volta', titulo: 'A rota está lá, mas não funciona',
        chamado: 'O técnico configurou a rota para a Filial no R-Matriz (e está certa). Mesmo assim, o M1 não alcança o F1. O link entre os roteadores responde ping.',
        comandos: [['M1', 'ping 192.168.30.11'], ['M1', 'tracert 192.168.30.11'], ['R-Matriz', 'show ip route'], ['R-Filial', 'show ip route'], ['R-Matriz', 'ping 10.0.0.2']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['A rota do R-Matriz está errada', 'Falta no R-Filial a rota de volta para 192.168.10.0/24', 'O link entre os roteadores caiu', 'O F1 está sem gateway'], certa: 1,
            porque: 'O pedido chega ao F1 (o "Por quê" diz isso). A resposta volta para 192.168.10.11, e o R-Filial não conhece essa rede. Roteamento é de mão dupla.' },
        consertos: [
            { texto: 'No R-Filial: rota 192.168.10.0/24 via 10.0.0.1', certo: true, faz: r => { ap(r, 'R-Filial').rotas.push({ rede: '192.168.10.0', prefixo: 24, proximo: '10.0.0.1' }); } },
            { texto: 'No R-Filial: rota 192.168.10.0/24 via 10.0.0.2', faz: r => { ap(r, 'R-Filial').rotas.push({ rede: '192.168.10.0', prefixo: 24, proximo: '10.0.0.2' }); }, porque: '10.0.0.2 é o próprio R-Filial. O próximo salto é o vizinho do outro lado do link: 10.0.0.1.' },
            { texto: 'No R-Matriz: outra rota para 192.168.30.0/24', faz: r => { ap(r, 'R-Matriz').rotas.push({ rede: '192.168.30.0', prefixo: 24, proximo: '10.0.0.2' }); }, porque: 'A ida já funcionava. O que falta é a volta, no outro roteador.' }
        ],
        teste: ['M1', 'ping 192.168.30.11'], resolvido: r => pingOk(r, 'M1', '192.168.30.11'),
        licao: 'Cada roteador precisa conhecer a rede do OUTRO lado. "Request timed out" com pedido chegando = falta a volta.'
    },
    {
        id: 'b3-digitacao', cap: 'c3', base: 'p3-chamado-digitacao', titulo: 'Depois da alteração, a Filial sumiu',
        chamado: 'Ontem à noite alguém "revisou" as rotas do R-Matriz. Hoje a Matriz não alcança a Filial, e o ping mostra uma mensagem diferente de antes.',
        comandos: [['M1', 'ping 192.168.30.11'], ['M1', 'tracert 192.168.30.11'], ['R-Matriz', 'show ip route'], ['R-Filial', 'show ip route']],
        diagnostico: { pergunta: '"Destination host unreachable" vindo de 192.168.10.1. O que isso indica?', opcoes: ['Falta a rota de volta no R-Filial', 'A rota do R-Matriz foi digitada como 192.168.3.0/24 em vez de 192.168.30.0/24', 'O link entre os roteadores caiu', 'O F1 está com a máscara errada'], certa: 1,
            porque: 'Unreachable vindo do próprio gateway = o R-Matriz não tem rota para o destino. Leia a rota número por número: 192.168.3.0 não é 192.168.30.0.' },
        consertos: [
            { texto: 'Trocar a rota por 192.168.30.0/24 via 10.0.0.2', certo: true, faz: r => { ap(r, 'R-Matriz').rotas = ap(r, 'R-Matriz').rotas.filter(x => x.rede !== '192.168.3.0'); ap(r, 'R-Matriz').rotas.push({ rede: '192.168.30.0', prefixo: 24, proximo: '10.0.0.2' }); } },
            { texto: 'Criar rota padrão no R-Filial', faz: r => { ap(r, 'R-Filial').rotas.push({ rede: '0.0.0.0', prefixo: 0, proximo: '10.0.0.1' }); }, porque: 'O R-Filial não foi mexido e a volta já existia. Quem não sabe chegar é o R-Matriz.' },
            { texto: 'Trocar o próximo salto da rota para 10.0.0.1', faz: r => { ap(r, 'R-Matriz').rotas.forEach(x => { x.proximo = '10.0.0.1'; }); }, porque: '10.0.0.1 é o próprio R-Matriz, e a rede continua errada (192.168.3.0).' }
        ],
        teste: ['M1', 'ping 192.168.30.11'], resolvido: r => pingOk(r, 'M1', '192.168.30.11'),
        licao: 'Unreachable = um roteador da ida sabe que não tem caminho (e avisa). Timed out = sumiu sem aviso.'
    },
    // ---------------- Capítulo 4 ----------------
    {
        id: 'b4-apipa', cap: 'c4', base: 'p4-chamado-apipa', titulo: 'O notebook novo ficou com 169.254',
        chamado: 'Chegou o notebook da Ana. Ela ligou no cabo e ele ficou com um IP 169.254.x.x e não acessa nada. Os PCs antigos continuam funcionando.',
        comandos: [['Note-Ana', 'ipconfig'], ['Note-Ana', 'ipconfig /renew'], ['PC1', 'ipconfig'], ['Servidor', 'show dhcp']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O cabo do notebook está ruim', 'O serviço DHCP do Servidor está desligado (os PCs antigos ainda usam o IP emprestado)', 'O pool de endereços acabou', 'O notebook está com IP estático'], certa: 1,
            porque: '169.254.x.x (APIPA) é o IP que o próprio Windows inventa quando nenhum DHCP responde. Os PCs antigos ainda estão com a concessão de antes; o serviço está desligado.' },
        consertos: [
            { texto: 'Ligar o serviço DHCP e pedir IP de novo no notebook', certo: true, faz: r => { dhcpDe(r).ativo = true; renovar(r, 'Note-Ana'); } },
            { texto: 'Pedir IP de novo no notebook, sem mexer no Servidor', faz: r => { renovar(r, 'Note-Ana'); }, porque: 'Sem servidor DHCP respondendo, o notebook volta para 169.254.' },
            { texto: 'Reiniciar o switch', faz: () => {}, porque: 'O switch não tem nada com isso: os PCs antigos funcionam pelo mesmo switch.' }
        ],
        teste: ['Note-Ana', 'ipconfig'], resolvido: r => /^192\.168\.10\./.test(P(r, 'Note-Ana').ip) && pingOk(r, 'Note-Ana', '192.168.10.20'),
        licao: '169.254 = APIPA = o DHCP não respondeu. Olhe o servidor antes do cliente.'
    },
    {
        id: 'b4-pool', cap: 'c4', base: 'p4-chamado-pool', titulo: 'DHCP ligado, e mesmo assim 169.254',
        chamado: 'Desta vez o serviço DHCP está ligado (confira!). Os três PCs pegaram IP sem problema. O notebook novo, não: 169.254 de novo.',
        comandos: [['Note-Ana', 'ipconfig /renew'], ['Servidor', 'show dhcp'], ['PC1', 'ipconfig'], ['PC3', 'ipconfig']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O serviço DHCP está desligado', 'O pool tem só 3 endereços (.100 a .102) e os 3 PCs já pegaram todos', 'O notebook está sem cabo', 'O gateway do pool está errado'], certa: 1,
            porque: 'De .100 a .102 cabem 3 endereços. As 3 concessões já foram para os PCs: não sobrou nenhum para o notebook (pool esgotado).' },
        consertos: [
            { texto: 'Aumentar o pool para .100 a .150 e pedir IP de novo no notebook', certo: true, faz: r => { dhcpDe(r).pools[0].fim = '192.168.10.150'; renovar(r, 'Note-Ana'); } },
            { texto: 'Desligar e ligar o serviço DHCP', faz: r => { dhcpDe(r).ativo = true; renovar(r, 'Note-Ana'); }, porque: 'O serviço já estava ligado e as concessões continuam lá: o pool segue cheio.' },
            { texto: 'Pôr gateway 192.168.10.1 no pool', faz: r => { dhcpDe(r).pools[0].gateway = '192.168.10.1'; renovar(r, 'Note-Ana'); }, porque: 'Gateway não cria endereço novo: o problema é a falta de IP livre.' }
        ],
        teste: ['Note-Ana', 'ipconfig'], resolvido: r => /^192\.168\.10\./.test(P(r, 'Note-Ana').ip) && pingOk(r, 'Note-Ana', '192.168.10.20'),
        licao: 'Pool esgotado também dá APIPA. Conte: quantos IPs cabem × quantas concessões existem.'
    },
    {
        id: 'b4-gateway', cap: 'c4', base: 'p4-chamado-gateway', titulo: 'Pega IP, mas não sai do setor',
        chamado: 'No Administrativo, Adm1 e Adm2 pegam IP pelo DHCP e conversam entre si. Mas ninguém do Administrativo alcança o Financeiro. Ninguém mexeu nos PCs.',
        comandos: [['Adm1', 'ipconfig'], ['Adm1', 'ping 192.168.10.101'], ['Adm1', 'ping 192.168.20.10'], ['Servidor', 'show dhcp'], ['R1', 'show ip interface brief']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O R1 não tem rota para o Financeiro', 'O pool do Administrativo entrega gateway 192.168.10.254, que não existe', 'Falta o ip helper-address no R1', 'O IP do Servidor está errado'], certa: 1,
            porque: 'O DHCP entrega IP, máscara E gateway. O ipconfig do Adm1 mostra o gateway .254; o R1 está no .1. O erro está no pool, não nos PCs.' },
        consertos: [
            { texto: 'Corrigir o gateway do pool para 192.168.10.1 e renovar o IP do Adm1 e do Adm2', certo: true, faz: r => { dhcpDe(r).pools.forEach(p => { if (p.inicio.startsWith('192.168.10.')) p.gateway = '192.168.10.1'; }); renovar(r, 'Adm1', 'Adm2'); } },
            { texto: 'Criar no R1 uma rota para 192.168.20.0/24', faz: r => { ap(r, 'R1').rotas.push({ rede: '192.168.20.0', prefixo: 24, proximo: '192.168.20.1' }); }, porque: 'O R1 já conhece as duas redes. O pacote do Adm1 nem chega a ele: vai para o .254.' },
            { texto: 'Corrigir o pool, mas sem renovar os PCs', faz: r => { dhcpDe(r).pools.forEach(p => { if (p.inicio.startsWith('192.168.10.')) p.gateway = '192.168.10.1'; }); }, porque: 'Os PCs continuam com a concessão antiga (gateway .254) até pedir IP de novo (ipconfig /renew).' }
        ],
        teste: ['Adm1', 'ping 192.168.20.10'], resolvido: r => pingOk(r, 'Adm1', '192.168.20.10') && pingOk(r, 'Adm2', '192.168.20.10'),
        licao: 'Erro no pool vira erro em todo PC que pega IP dele. Corrigiu o servidor? Renove os clientes.'
    }
];
