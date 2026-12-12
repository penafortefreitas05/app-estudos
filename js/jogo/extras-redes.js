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
// Fase sem extras: o motor usa textos neutros, o chamado do bolso e a pergunta do Laboratório.

export const EXTRAS = {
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
        ajuda: 'completa'
    }
};
