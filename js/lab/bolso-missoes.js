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
    { id: 'c4', titulo: 'Capítulo 4 · DHCP', sub: 'IP automático, APIPA e pool' },
    { id: 'c5', titulo: 'Capítulo 5 · VLAN', sub: 'Porta de acesso, trunk e VLANs permitidas' },
    { id: 'c6', titulo: 'Capítulo 6 · Internet: NAT e DNS', sub: 'Nome × IP, inside × outside, rota padrão' },
    { id: 'c7', titulo: 'Capítulo 7 · Sub-redes', sub: 'Blocos, broadcast e gateway do bloco' },
    { id: 'c8', titulo: 'Capítulo 8 · Diagnóstico do caminho', sub: 'Até onde o pacote vai; nome certo × nome resolvido' },
    { id: 'c9', titulo: 'Capítulo 9 · Portas e firewall (ACL)', sub: 'TCP, serviço, ACL sem estado, ordem das regras' },
    { id: 'c10', titulo: 'Capítulo 10 · STP', sub: 'Raiz, laço e cabo redundante' }
];
const conecta = (r, de, ip, porta) => M.conectar(r, M.novoEstado(), ap(r, de).id, ip, porta).estado;
const raizStp = r => { const x = Object.values(M.calcularStp(r).porSwitch)[0]; return x ? x.raiz.nome : null; };
const nomeOk = (r, de, nome) => { const a = ap(r, de); const rn = M.resolverNome(r, M.novoEstado(), a.id, nome); return rn.ok && pingOk(r, de, rn.ip); };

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
    },
    // ---------------- Capítulo 5 ----------------
    {
        id: 'b5-porta', cap: 'c5', base: 'p5-chamado-porta', titulo: 'O Fin2 ficou ilhado',
        chamado: 'Depois de trocar o Fin2 de mesa, ele não fala com ninguém: nem com o Fin1, nem com o gateway. O IP e o gateway do Fin2 estão certos e o cabo está verde.',
        comandos: [['Fin2', 'ipconfig'], ['Fin2', 'ping 192.168.20.11'], ['Fin2', 'ping 192.168.20.1'], ['SW-Empresa', 'show vlan brief'], ['Fin1', 'ping 192.168.20.1']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O IP do Fin2 está errado', 'A porta Fa0/4 (do Fin2) está na VLAN 10; o Financeiro é a VLAN 20', 'O trunk para o R1 caiu', 'O gateway do Fin2 está errado'], certa: 1,
            porque: 'Quem decide a VLAN é a PORTA do switch, não o PC. A Fa0/4 ficou na VLAN 10 (Administrativo): o Fin2 está fisicamente no domínio de broadcast errado.' },
        consertos: [
            { texto: 'Pôr a Fa0/4 na VLAN 20', certo: true, faz: r => { P(r, 'SW-Empresa', 'Fa0/4').vlan = 20; } },
            { texto: 'Trocar o IP do Fin2 para 192.168.10.14', faz: r => { P(r, 'Fin2').ip = '192.168.10.14'; ap(r, 'Fin2').gateway = '192.168.10.1'; }, porque: 'Funciona "por fora" (o pacote passa pelo roteador), mas é gambiarra: o Fin2 é do Financeiro e o IP dele estava certo. Quem estava errada é a porta. Na prova: VLAN é da porta.' },
            { texto: 'Pôr a Fa0/8 (trunk) em access VLAN 20', faz: r => { const p = P(r, 'SW-Empresa', 'Fa0/8'); p.modo = 'access'; p.vlan = 20; }, porque: 'Isso derruba o trunk: as duas VLANs perdem a saída. A porta errada é a do Fin2.' }
        ],
        teste: ['Fin2', 'ping 192.168.20.11'], resolvido: r => P(r, 'Fin2').ip === '192.168.20.12' && pingOk(r, 'Fin2', '192.168.20.11') && pingOk(r, 'Fin2', '192.168.10.11'),
        licao: 'VLAN é da porta, não do PC. Mudou de mesa? Confira a VLAN da porta nova (show vlan brief).'
    },
    {
        id: 'b5-trunk', cap: 'c5', base: 'p5-chamado-trunk', titulo: 'Ninguém sai do próprio setor',
        chamado: 'Depois de uma "padronização" no switch, cada setor fala internamente, mas o Administrativo não alcança o Financeiro e vice-versa. O roteador não foi mexido.',
        comandos: [['Adm1', 'ping 192.168.10.12'], ['Adm1', 'ping 192.168.20.11'], ['Adm1', 'ping 192.168.10.1'], ['SW-Empresa', 'show vlan brief'], ['R1', 'show ip interface brief']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O R1 perdeu as subinterfaces', 'A Fa0/8 (para o R1) virou porta access e não leva mais a etiqueta 802.1Q', 'As VLANs dos PCs estão trocadas', 'O cabo do R1 está com defeito'], certa: 1,
            porque: 'As subinterfaces .10 e .20 do R1 só entendem quadros com etiqueta. A Fa0/8 em access manda tudo sem etiqueta, de uma VLAN só: o roteamento entre VLANs para.' },
        consertos: [
            { texto: 'Pôr a Fa0/8 em modo trunk', certo: true, faz: r => { const p = P(r, 'SW-Empresa', 'Fa0/8'); p.modo = 'trunk'; } },
            { texto: 'Pôr a Fa0/8 em access VLAN 20', faz: r => { P(r, 'SW-Empresa', 'Fa0/8').vlan = 20; }, porque: 'Continua access: uma VLAN só e sem etiqueta. Router-on-a-stick precisa de trunk.' },
            { texto: 'Pôr todas as portas dos PCs na VLAN 1', faz: r => { ['Fa0/1', 'Fa0/2', 'Fa0/3', 'Fa0/4'].forEach(n => { P(r, 'SW-Empresa', n).vlan = 1; }); }, porque: 'Isso desfaz a separação dos setores e ainda não liga o roteador. O problema é o modo da Fa0/8.' }
        ],
        teste: ['Adm1', 'ping 192.168.20.11'], resolvido: r => pingOk(r, 'Adm1', '192.168.20.11') && pingOk(r, 'Fin1', '192.168.10.11'),
        licao: 'Router-on-a-stick = trunk (802.1Q) entre switch e roteador + uma subinterface por VLAN.'
    },
    {
        id: 'b5-permitidas', cap: 'c5', base: 'p5-chamado-permitidas', titulo: 'Só o Financeiro ficou sem saída',
        chamado: 'O Administrativo funciona, inclusive para sair da VLAN. Mas o Financeiro não alcança o gateway 192.168.20.1. O trunk está ligado e as subinterfaces do R1 existem.',
        comandos: [['Fin1', 'ping 192.168.20.12'], ['Fin1', 'ping 192.168.20.1'], ['Adm1', 'ping 192.168.10.1'], ['SW-Empresa', 'show vlan brief']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O Fin1 está com IP errado', 'O trunk Fa0/8 só permite a VLAN 10', 'Falta a subinterface da VLAN 20 no R1', 'A Fa0/3 está na VLAN errada'], certa: 1,
            porque: 'O show vlan brief mostra "Trunks: Fa0/8 (VLANs 10)". Um trunk pode limitar as VLANs que passam; a 20 ficou de fora, e os quadros do Financeiro morrem ali.' },
        consertos: [
            { texto: 'VLANs permitidas na Fa0/8: 10,20', certo: true, faz: r => { P(r, 'SW-Empresa', 'Fa0/8').permitidas = '10,20'; } },
            { texto: 'VLANs permitidas na Fa0/8: 20', faz: r => { P(r, 'SW-Empresa', 'Fa0/8').permitidas = '20'; }, porque: 'Aí quem fica sem saída é o Administrativo. As duas VLANs precisam passar.' },
            { texto: 'Pôr a Fa0/8 em access VLAN 20', faz: r => { const p = P(r, 'SW-Empresa', 'Fa0/8'); p.modo = 'access'; p.vlan = 20; delete p.permitidas; }, porque: 'Sem trunk, nenhuma subinterface recebe quadro etiquetado: os dois setores perdem a saída.' }
        ],
        teste: ['Fin1', 'ping 192.168.20.1'], resolvido: r => pingOk(r, 'Fin1', '192.168.20.1') && pingOk(r, 'Adm1', '192.168.20.11'),
        licao: 'Trunk ligado não basta: confira a lista de VLANs permitidas (switchport trunk allowed vlan).'
    },
    // ---------------- Capítulo 6 ----------------
    {
        id: 'b6-dns', cap: 'c6', base: 'p6-chamado-dns', titulo: '"A internet caiu" (mas só pelo nome)',
        chamado: 'O PC1 reclama que nenhum site abre. O PC2 navega normal. O técnico mediu: ping 8.8.8.8 no PC1 funciona.',
        comandos: [['PC1', 'ping 8.8.8.8'], ['PC1', 'ping www.focopro.com.br'], ['PC1', 'nslookup www.focopro.com.br'], ['PC1', 'ipconfig'], ['PC2', 'ipconfig']],
        diagnostico: { pergunta: 'Por IP funciona e por nome não. Qual é a causa?', opcoes: ['O NAT do roteador parou', 'O DNS do PC1 é 8.8.4.4, que não existe nesta rede', 'O gateway do PC1 está errado', 'O site está fora do ar'], certa: 1,
            porque: 'Se o ping por IP passa, rede, gateway e NAT estão bons. Falha só a tradução nome → IP: o PC1 pergunta a um DNS (8.8.4.4) que não responde. O PC2 usa 8.8.8.8.' },
        consertos: [
            { texto: 'DNS do PC1 = 8.8.8.8', certo: true, faz: r => { ap(r, 'PC1').dns = '8.8.8.8'; } },
            { texto: 'Gateway do PC1 = 8.8.8.8', faz: r => { ap(r, 'PC1').gateway = '8.8.8.8'; }, porque: 'O gateway tem que estar na rede do PC (192.168.10.1). E o problema não era o caminho, era o nome.' },
            { texto: 'DNS do PC1 = 192.168.10.1 (o roteador)', faz: r => { ap(r, 'PC1').dns = '192.168.10.1'; }, porque: 'O roteador desta rede não faz papel de servidor DNS. O DNS que existe é o 8.8.8.8.' }
        ],
        teste: ['PC1', 'ping www.focopro.com.br'], resolvido: r => nomeOk(r, 'PC1', 'www.focopro.com.br'),
        licao: 'Por IP sim, por nome não = DNS. Compare o "DNS Servers" do ipconfig com o de quem funciona.'
    },
    {
        id: 'b6-nat', cap: 'c6', base: 'p6-chamado-nat', titulo: 'Depois da troca do roteador, ninguém navega',
        chamado: 'Trocaram o R-Empresa e copiaram a configuração "de cabeça". O NAT está ligado, a rota padrão existe, os cabos estão verdes. Mesmo assim, nenhum PC alcança a internet.',
        comandos: [['PC1', 'ping 8.8.8.8'], ['R-Empresa', 'show ip nat translations'], ['R-Empresa', 'show ip nat statistics'], ['R-Empresa', 'show ip route']],
        diagnostico: { pergunta: 'A tabela NAT fica vazia mesmo depois do ping. Por quê?', opcoes: ['Falta a rota padrão', 'Inside e outside estão trocados: a porta dos PCs (Gi0/0) está como outside', 'O provedor está fora do ar', 'O DNS dos PCs está errado'], certa: 1,
            porque: 'O NAT traduz o que entra pelo inside e sai pelo outside. Com as portas trocadas, nada é traduzido: o pacote sai com IP privado (192.168.x) e o provedor não sabe devolver.' },
        consertos: [
            { texto: 'Gi0/0 = inside e Gi0/1 = outside', certo: true, faz: r => { P(r, 'R-Empresa', 'Gi0/0').nat = 'inside'; P(r, 'R-Empresa', 'Gi0/1').nat = 'outside'; } },
            { texto: 'Desligar o NAT', faz: r => { ap(r, 'R-Empresa').nat = false; }, porque: 'Sem NAT o pacote sai com IP privado, e IP privado não é roteado na internet.' },
            { texto: 'Rota padrão via 192.168.10.1', faz: r => { ap(r, 'R-Empresa').rotas = [{ rede: '0.0.0.0', prefixo: 0, proximo: '192.168.10.1' }]; }, porque: '192.168.10.1 é o próprio R-Empresa. A rota padrão estava certa (provedor 200.10.10.1).' }
        ],
        teste: ['PC1', 'ping 8.8.8.8'], resolvido: r => pingOk(r, 'PC1', '8.8.8.8'),
        licao: 'Inside = lado da rede interna; outside = lado do provedor. Tabela NAT vazia = nada foi traduzido.'
    },
    {
        id: 'b6-rota', cap: 'c6', base: 'p6-chamado-rota', titulo: '"Destination host unreachable" ao sair',
        chamado: 'Os PCs falam entre si e com o gateway, o NAT está certo, mas qualquer ping para a internet volta "Destination host unreachable", vindo do 192.168.10.1.',
        comandos: [['PC1', 'ping 8.8.8.8'], ['PC1', 'tracert 8.8.8.8'], ['R-Empresa', 'show ip route'], ['R-Empresa', 'show ip nat statistics']],
        diagnostico: { pergunta: 'Quem avisou "unreachable" e por quê?', opcoes: ['O provedor, porque bloqueou o IP', 'O R-Empresa: ele não tem rota padrão para o provedor', 'O PC1, porque está sem gateway', 'O servidor 8.8.8.8, porque está desligado'], certa: 1,
            porque: 'O aviso vem do 192.168.10.1, o próprio R-Empresa: ele não sabe para onde mandar. A internet tem milhões de redes; a saída é UMA rota padrão (0.0.0.0/0) para o provedor.' },
        consertos: [
            { texto: 'No R-Empresa: rota 0.0.0.0/0 via 200.10.10.1', certo: true, faz: r => { ap(r, 'R-Empresa').rotas.push({ rede: '0.0.0.0', prefixo: 0, proximo: '200.10.10.1' }); } },
            { texto: 'No R-Empresa: rota 0.0.0.0/0 via 192.168.10.1', faz: r => { ap(r, 'R-Empresa').rotas.push({ rede: '0.0.0.0', prefixo: 0, proximo: '192.168.10.1' }); }, porque: 'O próximo salto é o vizinho do lado da internet (o provedor, 200.10.10.1), não o próprio roteador.' },
            { texto: 'Gateway dos PCs = 200.10.10.1', faz: r => { ['PC1', 'PC2'].forEach(n => { ap(r, n).gateway = '200.10.10.1'; }); }, porque: 'O gateway do PC tem que estar na rede dele (192.168.10.x). Quem precisa conhecer o provedor é o roteador.' }
        ],
        teste: ['PC1', 'ping 8.8.8.8'], resolvido: r => pingOk(r, 'PC1', '8.8.8.8'),
        licao: 'Rede stub (uma saída só) = rota padrão. Unreachable vindo do gateway = o roteador não tem rota.'
    },
    // ---------------- Capítulo 7 ----------------
    {
        id: 'b7-vizinho', cap: 'c7', base: 'p7-chamado-vizinho', titulo: 'Mesmo switch, e não se falam',
        chamado: 'O PC-A (192.168.10.50) e o PC-B (192.168.10.70) estão no mesmo switch, cabos verdes, os dois com máscara /26 e sem gateway. Mesmo assim, um não alcança o outro.',
        comandos: [['PC-A', 'ipconfig'], ['PC-A', 'ping 192.168.10.70'], ['PC-B', 'ipconfig'], ['PC-B', 'ping 192.168.10.50']],
        diagnostico: { pergunta: 'Por que, com /26?', opcoes: ['Um dos cabos está ruim', 'Com /26 o passo é 64: .50 está no bloco 0–63 e .70 no bloco 64–127', 'Falta gateway nos dois', 'O switch precisa de VLAN'], certa: 1,
            porque: '/26 = blocos de 64 (0, 64, 128, 192). O .50 e o .70 caem em blocos diferentes, ou seja, em redes diferentes. Vizinho no switch não é vizinho de rede.' },
        consertos: [
            { texto: 'IP do PC-B = 192.168.10.60 /26', certo: true, faz: r => { P(r, 'PC-B').ip = '192.168.10.60'; } },
            { texto: 'Máscara dos dois = /25', certo: true, faz: r => { P(r, 'PC-A').prefixo = 25; P(r, 'PC-B').prefixo = 25; } },
            { texto: 'Máscara só do PC-B = /24', faz: r => { P(r, 'PC-B').prefixo = 24; }, porque: 'O PC-B passa a ver o PC-A como vizinho, mas o PC-A (/26) continua achando o .70 de outra rede: a resposta não volta. A conta é dos dois lados.' }
        ],
        teste: ['PC-A', 'ping 192.168.10.70'], resolvido: r => { const b = P(r, 'PC-B').ip; return pingOk(r, 'PC-A', b) && pingOk(r, 'PC-B', P(r, 'PC-A').ip); },
        licao: 'Ache o passo (256 − último octeto da máscara) e o início do bloco de cada IP. Blocos diferentes = redes diferentes.'
    },
    {
        id: 'b7-broadcast', cap: 'c7', base: 'p7-chamado-broadcast', titulo: 'O IP parece válido, mas a impressora sumiu',
        chamado: 'O escritório agora usa /26 (192.168.10.0/26). Alguém configurou a impressora com 192.168.10.63 "porque é o último número da faixa". Ninguém consegue imprimir.',
        comandos: [['PC1', 'ping 192.168.10.63'], ['Impressora', 'ipconfig'], ['PC1', 'ipconfig'], ['PC1', 'ping 192.168.10.12']],
        diagnostico: { pergunta: 'O que há com o .63?', opcoes: ['A impressora está desligada', 'No bloco 192.168.10.0/26, o .63 é o broadcast: não pode ser de um aparelho', 'A máscara do PC1 está errada', 'O cabo da impressora está ruim'], certa: 1,
            porque: 'Bloco .0 a .63: o primeiro (.0) é a rede e o último (.63) é o broadcast. Hosts válidos: .1 a .62. Um ping para o .63 vai para todo mundo, não para a impressora.' },
        consertos: [
            { texto: 'IP da impressora = 192.168.10.20 /26', certo: true, faz: r => { P(r, 'Impressora').ip = '192.168.10.20'; } },
            { texto: 'IP da impressora = 192.168.10.64 /26', faz: r => { P(r, 'Impressora').ip = '192.168.10.64'; }, porque: '.64 é o início do PRÓXIMO bloco (endereço de rede de 64–127): outra rede, e nem é host.' },
            { texto: 'Máscara da impressora = /24', faz: r => { P(r, 'Impressora').prefixo = 24; }, porque: 'Para os PCs (/26) o .63 continua sendo o broadcast deles. O endereço precisa ser um host válido do bloco.' }
        ],
        teste: ['PC1', 'ping 192.168.10.20'], resolvido: r => pingOk(r, 'PC1', P(r, 'Impressora').ip) && /^192\.168\.10\.([1-9]|[1-5][0-9]|6[0-2])$/.test(P(r, 'Impressora').ip),
        licao: 'Em cada bloco: primeiro = rede, último = broadcast. Hosts = do segundo ao penúltimo.'
    },
    {
        id: 'b7-gateway', cap: 'c7', base: 'p7-chamado-gateway', titulo: 'O Estoque1 fala com o setor, mas não sai',
        chamado: 'Na rede de Vendas e Estoque (/26), o Estoque1 conversa com o Estoque2, mas não alcança nenhum PC de Vendas. O Estoque2 sai normalmente.',
        comandos: [['Estoque1', 'ipconfig'], ['Estoque1', 'ping 192.168.10.71'], ['Estoque1', 'ping 192.168.10.10'], ['Estoque2', 'ipconfig'], ['R1', 'show ip interface brief']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['O R1 não tem rota para Vendas', 'O gateway do Estoque1 (.1) está no bloco de Vendas (0–63), fora da sub-rede dele (64–127)', 'O IP do Estoque1 está errado', 'O switch do Estoque está com a porta desligada'], certa: 1,
            porque: 'O Estoque1 (.70) está no bloco 64–127. O gateway precisa estar no MESMO bloco: a porta do R1 nesse bloco é a .65, a que o Estoque2 usa.' },
        consertos: [
            { texto: 'Gateway do Estoque1 = 192.168.10.65', certo: true, faz: r => { ap(r, 'Estoque1').gateway = '192.168.10.65'; } },
            { texto: 'Gateway do Estoque1 = 192.168.10.64', faz: r => { ap(r, 'Estoque1').gateway = '192.168.10.64'; }, porque: '.64 é o endereço da REDE do bloco, não é aparelho nenhum.' },
            { texto: 'Gateway do Estoque1 = 192.168.10.127', faz: r => { ap(r, 'Estoque1').gateway = '192.168.10.127'; }, porque: '.127 é o broadcast do bloco 64–127.' }
        ],
        teste: ['Estoque1', 'ping 192.168.10.10'], resolvido: r => pingOk(r, 'Estoque1', '192.168.10.10'),
        licao: 'O gateway fica dentro do bloco do PC. Com /26: confira o bloco do IP e o do gateway.'
    },
    // ---------------- Capítulo 8 ----------------
    {
        id: 'b8-onde', cap: 'c8', base: 'p8-onde-quebra', titulo: 'A Matriz perdeu a Filial inteira',
        chamado: 'De manhã, a Matriz perdeu a Filial: o M1 não alcança nenhum PC de lá. Antes de mexer, descubra ATÉ ONDE o pacote vai. Método: cabo → ipconfig → gateway → tracert → rotas.',
        comandos: [['M1', 'ping 192.168.30.11'], ['M1', 'tracert 192.168.30.11'], ['R-Matriz', 'show ip interface brief'], ['R-Matriz', 'show ip route'], ['R-Filial', 'show ip interface brief']],
        diagnostico: { pergunta: 'O que derrubou a Filial?', opcoes: ['Falta a rota para a Filial no R-Matriz', 'A Gi0/1 do R-Filial está em shutdown: o link caiu e a rota sumiu', 'O M1 está sem gateway', 'O DNS da Matriz parou'], certa: 1,
            porque: 'O tracert para no R-Matriz, que avisa "unreachable". No R-Matriz a Gi0/1 está down/down SEM shutdown: a outra ponta (Gi0/1 do R-Filial) está desligada. Link caído = rota conectada some.' },
        consertos: [
            { texto: 'Ligar a Gi0/1 do R-Filial (no shutdown)', certo: true, faz: r => { P(r, 'R-Filial', 'Gi0/1').ligada = true; } },
            { texto: 'Criar no R-Matriz outra rota para 192.168.30.0/24', faz: r => { ap(r, 'R-Matriz').rotas.push({ rede: '192.168.30.0', prefixo: 24, proximo: '10.0.0.2' }); }, porque: 'A rota já existe; o próximo salto (10.0.0.2) é que ficou inalcançável com o link parado.' },
            { texto: 'Ligar a Gi0/1 do R-Matriz', faz: r => { P(r, 'R-Matriz', 'Gi0/1').ligada = true; }, porque: 'Ela não está em shutdown: está down porque a OUTRA ponta está desligada.' }
        ],
        teste: ['M1', 'ping 192.168.30.11'], resolvido: r => pingOk(r, 'M1', '192.168.30.11'),
        licao: 'O tracert mostra até onde o pacote vai. Porta down/down sem shutdown = olhe a outra ponta do cabo.'
    },
    {
        id: 'b8-dns', cap: 'c8', base: 'p8-chamado-dns', titulo: 'Resolve o nome, mas vai para o lugar errado',
        chamado: 'Na Filial, o sistema www.matriz.local não abre. O F1 jura que o DNS funciona: "o nslookup responde!". Por IP (192.168.10.10), o servidor responde normalmente.',
        comandos: [['F1', 'nslookup www.matriz.local'], ['F1', 'ping www.matriz.local'], ['F1', 'ping 192.168.10.10'], ['Servidor', 'show dns'], ['Servidor', 'ipconfig']],
        diagnostico: { pergunta: 'O nslookup responde. Então o que está errado?', opcoes: ['O DNS do F1 está errado', 'O registro A de www.matriz.local aponta para 192.168.10.100, e o servidor é o .10', 'Falta rota para a Matriz', 'O serviço DNS está desligado'], certa: 1,
            porque: 'Nome resolvido não é nome certo. O DNS responde, mas com o IP errado (.100), que não existe. O sistema está no .10.' },
        consertos: [
            { texto: 'Corrigir o registro: www.matriz.local → 192.168.10.10', certo: true, faz: r => { ap(r, 'Servidor').servicoDns.registros['www.matriz.local'] = '192.168.10.10'; } },
            { texto: 'Trocar o DNS do F1 para 8.8.8.8', faz: r => { ap(r, 'F1').dns = '8.8.8.8'; }, porque: 'O DNS que conhece o nome interno é o da Matriz. Trocar de servidor só faz o nome sumir.' },
            { texto: 'Mudar o IP do Servidor para 192.168.10.100', faz: r => { P(r, 'Servidor').ip = '192.168.10.100'; }, porque: 'Aí o servidor muda de endereço e tudo que usava o .10 (inclusive o próprio DNS dos PCs) quebra. Conserte o registro, não o servidor.' }
        ],
        teste: ['F1', 'ping www.matriz.local'], resolvido: r => P(r, 'Servidor').ip === '192.168.10.10' && nomeOk(r, 'F1', 'www.matriz.local'),
        licao: 'Por IP funciona e por nome não? Confira QUAL IP o DNS devolveu, não só se ele respondeu.'
    },
    // ---------------- Capítulo 9 ----------------
    {
        id: 'b9-https', cap: 'c9', base: 'p9-chamado-https', titulo: 'O site abre, mas o endereço seguro não',
        chamado: 'O Financeiro reclama: "http funciona, mas o https:// do mesmo servidor dá erro". Descubra qual porta está ouvindo e qual não.',
        comandos: [['PC-Fin', 'curl 192.168.20.10'], ['PC-Fin', 'curl https://192.168.20.10'], ['PC-Fin', 'ping 192.168.20.10'], ['Servidor', 'show servicos']],
        diagnostico: { pergunta: 'O que o "recusada" (RST) na porta 443 indica?', opcoes: ['Uma ACL está bloqueando a 443', 'O servidor está lá, mas o serviço HTTPS (porta 443) está desligado', 'Falta rota para o servidor', 'O certificado venceu'], certa: 1,
            porque: 'RST = o servidor respondeu "aqui não tem nada nessa porta". Se fosse ACL, nada voltaria (timeout). O ping passa e a 80 abre: só a 443 não tem serviço.' },
        consertos: [
            { texto: 'Ligar o serviço HTTPS (443) no Servidor', certo: true, faz: r => { ap(r, 'Servidor').servicos.https = true; } },
            { texto: 'Criar uma ACL permitindo a porta 443', faz: r => { const a = ap(r, 'R1'); a.acls = a.acls || {}; a.acls['110'] = [{ acao: 'permit', proto: 'tcp', origem: null, destino: null, po: null, pd: 443 }]; }, porque: 'Não havia nada bloqueando: RST vem do servidor. Sem serviço ouvindo, liberar a porta não muda nada.' },
            { texto: 'Desligar o serviço Web (80)', faz: r => { ap(r, 'Servidor').servicos.web = false; }, porque: 'Isso só tira o que funcionava. O que falta é alguém ouvindo na 443.' }
        ],
        teste: ['PC-Fin', 'curl https://192.168.20.10'], resolvido: r => conecta(r, 'PC-Fin', '192.168.20.10', 443) === 'aberta' && conecta(r, 'PC-Fin', '192.168.20.10', 80) === 'aberta',
        licao: 'Ping não testa porta. Recusada (RST) = servidor sem serviço; timeout = algo no caminho (ACL, rota).'
    },
    {
        id: 'b9-sem-volta', cap: 'c9', base: 'p9-chamado-sem-volta', titulo: 'Depois da ACL, o site parou de abrir',
        chamado: 'A ACL 101 (permit tcp host 192.168.10.11 host 192.168.20.10 eq 80) foi aplicada na SAÍDA da Gi0/0 do R1, a porta que volta para o escritório. Agora o PC-Fin não abre o site.',
        comandos: [['PC-Fin', 'curl 192.168.20.10'], ['R1', 'show access-lists'], ['R1', 'show ip interface brief'], ['PC-Fin', 'ping 192.168.20.10']],
        diagnostico: { pergunta: 'O pedido chega ao servidor. O que barra a resposta?', opcoes: ['O servidor está sem o serviço Web', 'A ACL está na saída da Gi0/0: a resposta (origem .20.10 porta 80) não casa com a regra e cai no deny implícito', 'Falta rota de volta', 'O PC-Fin está sem gateway'], certa: 1,
            porque: 'ACL não tem memória. A regra só permite PC-Fin → servidor porta 80. A resposta vem no sentido contrário e, na saída da Gi0/0, não casa com nada: deny implícito.' },
        consertos: [
            { texto: 'Aplicar a ACL 101 na ENTRADA da Gi0/0 (e tirar da saída)', certo: true, faz: r => { const p = P(r, 'R1', 'Gi0/0'); p.aclOut = null; p.aclIn = '101'; } },
            { texto: 'Ligar de novo o serviço Web no Servidor', faz: r => { ap(r, 'Servidor').servicos.web = true; }, porque: 'O serviço está ligado: o pedido chega e o servidor responde. Quem barra é a ACL, na volta.' },
            { texto: 'Aplicar a ACL 101 também na entrada (mantendo a saída)', faz: r => { P(r, 'R1', 'Gi0/0').aclIn = '101'; }, porque: 'A da saída continua barrando a resposta. A regra foi escrita para o sentido de entrada: aplique só lá.' }
        ],
        teste: ['PC-Fin', 'curl 192.168.20.10'], resolvido: r => conecta(r, 'PC-Fin', '192.168.20.10', 80) === 'aberta' && conecta(r, 'PC-Visita', '192.168.20.10', 80) !== 'aberta',
        licao: 'ACL sem estado: a volta também precisa casar. Escreva a regra no sentido em que o tráfego ENTRA na porta.'
    },
    {
        id: 'b9-ordem', cap: 'c9', base: 'p9-chamado-ordem', titulo: 'A regra que bloqueia o SSH não funciona',
        chamado: 'Pediram: "libere tudo para o PC-Fin, mas bloqueie o SSH". A ACL 102, na entrada da Gi0/0, ficou: 10 permit ip any any · 20 deny tcp any host 192.168.20.10 eq 22. O SSH continua abrindo.',
        comandos: [['PC-Fin', 'telnet 192.168.20.10 22'], ['R1', 'show access-lists'], ['PC-Fin', 'curl 192.168.20.10']],
        diagnostico: { pergunta: 'Por que o deny da linha 20 nunca age?', opcoes: ['A ACL não está aplicada', 'A primeira regra que casa vence: "permit ip any any" casa com tudo, então a 20 nunca é lida', 'O SSH usa UDP', 'Falta o deny implícito'], certa: 1,
            porque: 'O show access-lists mostra os matches todos na linha 10. A ACL é lida de cima para baixo e para na primeira que casa. Específico antes do geral.' },
        consertos: [
            { texto: 'Refazer a ACL 102: primeiro o deny do SSH, depois o permit ip any any', certo: true, faz: r => { const a = ap(r, 'R1'); a.acls['102'] = [a.acls['102'][1], a.acls['102'][0]]; } },
            { texto: 'Acrescentar outra linha "deny tcp any any eq 22" no fim', faz: r => { ap(r, 'R1').acls['102'].push({ acao: 'deny', proto: 'tcp', origem: null, destino: null, po: null, pd: 22 }); }, porque: 'Também fica DEPOIS do permit ip any any: nunca é lida.' },
            { texto: 'Desligar o SSH no Servidor', faz: r => { ap(r, 'Servidor').servicos.ssh = false; }, porque: 'Some o SSH para todo mundo, inclusive para quem administra. O pedido era bloquear na ACL.' }
        ],
        teste: ['PC-Fin', 'telnet 192.168.20.10 22'], resolvido: r => ap(r, 'Servidor').servicos.ssh && conecta(r, 'PC-Fin', '192.168.20.10', 22) === 'bloqueada' && conecta(r, 'PC-Fin', '192.168.20.10', 80) === 'aberta',
        licao: 'ACL: primeira que casa vence. Regras específicas antes das gerais; no fim, sempre o deny implícito.'
    },
    // ---------------- Capítulo 10 ----------------
    {
        id: 'b10-raiz', cap: 'c10', base: 'p10-raiz-errada', titulo: 'O tráfego dá a volta pelo switch errado',
        chamado: 'O SW-Core é o switch novo e rápido no centro. Mesmo assim, o tráfego do PC1 para o Servidor passa pelo SW-B, um switch antigo de canto. Nada está caído.',
        comandos: [['SW-A', 'show spanning-tree'], ['SW-Core', 'show spanning-tree'], ['SW-B', 'show spanning-tree'], ['PC1', 'tracert 192.168.1.10']],
        diagnostico: { pergunta: 'Por que o caminho passa pelo SW-B?', opcoes: ['O cabo SW-A–SW-Core está ruim', 'Todos têm prioridade 32768, então o SW-B virou raiz por ter o menor MAC', 'O SW-Core está com STP desligado', 'O PC1 está na VLAN errada'], certa: 1,
            porque: 'Raiz = menor Bridge ID (prioridade, depois MAC). Com prioridades iguais, ganhou o menor MAC: o SW-B. Por isso a porta do SW-Core para o SW-A ficou bloqueada.' },
        consertos: [
            { texto: 'Prioridade 4096 no SW-Core', certo: true, faz: r => { ap(r, 'SW-Core').prioridade = 4096; } },
            { texto: 'Prioridade 61440 no SW-Core', faz: r => { ap(r, 'SW-Core').prioridade = 61440; }, porque: 'Menor prioridade é que vence. 61440 joga o SW-Core para o fim da fila.' },
            { texto: 'Desligar o STP no SW-B', faz: r => { ap(r, 'SW-B').stp = false; }, porque: 'Os outros dois continuam calculando e elegem o SW-A (MAC menor que o do Core). E mexer no STP de um switch do laço é arriscado.' }
        ],
        teste: ['SW-Core', 'show spanning-tree'], resolvido: r => raizStp(r) === 'SW-Core',
        licao: 'A raiz deve ser o switch central, e quem decide é o administrador (prioridade), não o MAC.'
    },
    {
        id: 'b10-cabo', cap: 'c10', base: 'p10-cabo-a-mais', titulo: 'A rede travou depois de um cabo a mais',
        chamado: 'Duas salas, um switch em cada. Um técnico ligou um segundo cabo entre eles "para garantir". Desde então nenhum PC se fala. Os dois switches estão com o STP desligado.',
        comandos: [['PC1', 'ping 192.168.1.12'], ['SW-Sala1', 'show spanning-tree'], ['SW-Sala1', 'show interfaces status']],
        diagnostico: { pergunta: 'Qual é a causa?', opcoes: ['IP duplicado', 'Dois cabos entre os mesmos switches sem STP = laço e tempestade de broadcast', 'O segundo cabo está com defeito', 'Falta gateway nos PCs'], certa: 1,
            porque: 'Dois cabos já fecham um círculo. Sem STP, o broadcast do ARP roda para sempre (o quadro Ethernet não tem TTL) e a rede para.' },
        consertos: [
            { texto: 'Ligar o STP nos dois switches', certo: true, faz: r => { ap(r, 'SW-Sala1').stp = true; ap(r, 'SW-Sala2').stp = true; } },
            { texto: 'Pôr gateway nos PCs', faz: r => { ['PC1', 'PC2'].forEach(n => { ap(r, n).gateway = '192.168.1.1'; }); }, porque: 'Os PCs estão na mesma rede: o problema é o laço na camada 2.' },
            { texto: 'Trocar o IP do PC2', faz: r => { P(r, 'PC2').ip = '192.168.1.22'; }, porque: 'Não há IP duplicado. Com o laço, nenhum IP passa.' }
        ],
        teste: ['PC1', 'ping 192.168.1.12'], resolvido: r => r.cabos.length === 4 && pingOk(r, 'PC1', '192.168.1.12'),
        licao: 'Cabo redundante entre switches só com STP. Para somar velocidade de cabos em paralelo: EtherChannel.'
    }
];
