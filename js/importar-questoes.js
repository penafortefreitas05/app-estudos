// ============================================================
// js/importar-questoes.js - Importação em massa de questões (só o administrador)
// ============================================================
// Saiu do app.js na refatoração parte 3 (12/2026), sem reescrever o código.
import { showToast } from './notifications.js';
import { nivelInformadoEhInvalido, normalizarQuestao } from './api.js';
import { temGabarito } from './ui.js';
import { salvarQuestoesEmMassa } from './supabase.js';
import { carregarBancoDeQuestoes, ehAdministrador, questoes } from './app.js';

// ==================== INÍCIO: SUBSTITUIR TODA A SEÇÃO 13 (até antes de "14. CARGA INICIAL") ====================
// ============================================================
// 13. IMPORTAÇÃO EM MASSA DE QUESTÕES
// ============================================================
const modalImportar = document.getElementById('modalImportar');
const btnAbrirImportar = document.getElementById('btnAbrirImportar');
const btnFecharImportar = document.getElementById('btnFecharImportar');
const btnProcessarImportacao = document.getElementById('btnProcessarImportacao');
const textoJsonQuestoes = document.getElementById('textoJsonQuestoes');

if (btnAbrirImportar && modalImportar) {
    btnAbrirImportar.addEventListener('click', () => { modalImportar.style.display = 'flex'; });
}
if (btnFecharImportar && modalImportar) {
    btnFecharImportar.addEventListener('click', () => { modalImportar.style.display = 'none'; });
}

if (btnProcessarImportacao && textoJsonQuestoes && modalImportar) {
    btnProcessarImportacao.addEventListener('click', async () => {
        try {
            const jsonBruto = textoJsonQuestoes.value.trim();
            if (!jsonBruto) {
                showToast('Cole o conteúdo JSON antes de prosseguir.', 'alerta');
                return;
            }

            const novasQuestoesBrutas = JSON.parse(jsonBruto);
            if (!Array.isArray(novasQuestoesBrutas)) {
                showToast('O formato deve ser uma lista (array) de questões válida.', 'erro');
                return;
            }

            // Nível inválido (ex.: 7) não vira "Avançado" calado: barra o lote inteiro e diz quais
            const nivelRuim = novasQuestoesBrutas.filter(q => q && nivelInformadoEhInvalido(q.nivel));
            if (nivelRuim.length > 0) {
                const ids = nivelRuim.slice(0, 5).map(q => `${q.id ?? '(sem id)'}: "${q.nivel}"`).join(', ');
                showToast(`${nivelRuim.length} questão(ões) com nível inválido (use 1 a 4 ou Iniciante/Intermediário/Avançado/Especialista): ${ids}. Nada foi salvo.`, 'erro', 9000);
                return;
            }

            // Só o admin publica questões (a RLS da tabela também garante isso no servidor)
            if (!ehAdministrador()) {
                showToast('Só o administrador pode importar questões.', 'erro');
                return;
            }

            const novasNormalizadas = novasQuestoesBrutas.map((q, idx) => normalizarQuestao(q, questoes.length + idx));

            // Sem gabarito não entra: antes virava "A" sem aviso e a questão nascia errada
            const semGabarito = novasNormalizadas.filter(q => !temGabarito(q));
            if (semGabarito.length > 0) {
                showToast(`${semGabarito.length} questão(ões) do JSON estão sem gabarito ("gabarito" ou "resposta_correta"). Corrija e importe de novo — nada foi salvo.`, 'erro', 8000);
                console.warn('[FocoPro] Questões sem gabarito no JSON:', semGabarito.map(q => q.id));
                return;
            }

            // Grava direto na nuvem e recarrega o banco de lá: a nuvem é a única fonte das questões
            try {
                await salvarQuestoesEmMassa(novasNormalizadas);
            } catch (erroNuvem) {
                showToast(`Falha ao salvar na nuvem: ${erroNuvem.message || 'erro desconhecido'}. Nada foi importado.`, 'erro', 6000);
                return;
            }

            modalImportar.style.display = 'none';
            textoJsonQuestoes.value = '';
            await carregarBancoDeQuestoes();
            showToast(`Sucesso! ${novasNormalizadas.length} questões salvas na nuvem.`, 'sucesso');
        } catch (erro) {
            showToast('Erro ao processar o JSON. Verifique o formato.', 'erro');
            console.error('[FocoPro] Erro ao importar questões:', erro);
        }
    });
}

