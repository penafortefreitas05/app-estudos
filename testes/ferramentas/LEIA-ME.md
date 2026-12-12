# Ferramentas da refatoração parte 3 (dividir o app.js)

Leem o código com o `acorn` (`npm i acorn acorn-walk` numa pasta à parte e rode de lá; os caminhos apontam para `/home/claude/app-estudos`).

| Script | Para que serve |
|---|---|
| `an.js A B` | Trecho de linhas A..B do app.js: o que ele usa de fora, o que é usado fora dele e quem escreve em variável do outro lado |
| `tdz.js A B` | O que o trecho lê do app.js **já na carga** (fora de função). Tem que dar "nada" antes de mover, senão dá erro de "antes de definir" |
| `stm.js A B` | Lista o que o trecho executa na carga (escutadores, IIFEs). Escutador em elemento compartilhado (container, document) vira função `ligar...()` chamada pelo app.js no mesmo ponto de antes, para a ordem não mudar |
| `mover.js A B arquivo.js "título"` | Move o trecho para `js/arquivo.js` sem reescrever: põe `export` no que é usado fora, importa do app.js o que o trecho usa e põe o import no app.js |
| `corrige.js` | Confere todos os imports entre módulos do app (nome que mudou de arquivo) |
| `naousados.js f` / `limpar.js f` | Lista / tira imports que o arquivo não usa mais |
| `stm2.js f` | Lista o que um módulo executa na carga |

Regras que funcionaram (11/12, v267):
- Escrita em variável do app.js a partir de um módulo: setter no app.js (`definirFoco`, `definirRetestes`, `definirTagSelecionada`).
- Depois de cada fatia: subir `CACHE_NAME`, pôr os arquivos novos no pré-cache do `service-worker.js`, `corrige.js` com "faltando: 0" e a bateria de testes comparada com a linha de base (saída igual, tirando a versão).
