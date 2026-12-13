# Frequências Perdidas

Uma rádio fictícia que permite explorar transmissões de lugares imaginários.
Projeto independente, sem frameworks, bibliotecas externas ou servidor.

## Como executar

1. Extraia o arquivo ZIP.
2. Abra `index.html` em um navegador moderno (Chrome, Firefox ou Edge).
3. Mova o seletor de frequência ou use **Buscar sinal**.
4. Quando uma transmissão for identificada, clique em **Arquivar fragmento**.
5. Encontre as cinco estações. O som é opcional e inicia apenas após um clique.

Se o navegador limitar o armazenamento de páginas abertas diretamente do disco,
o projeto ainda funciona, mas o progresso pode não persistir. Para executar em
localhost, abra a pasta em um terminal e use `python -m http.server 8000` (Python 3
instalado), depois acesse `http://localhost:8000`.

## Arquivos

- `index.html`: estrutura semântica, controles do rádio e arquivo de fragmentos.
- `style.css`: identidade visual, responsividade e estados da interface.
- `script.js`: sintonia, intensidade simulada, busca, áudio e persistência.

## Conceitos de JavaScript

Manipulação do DOM, eventos, arrays e objetos, funções, `Set`, `localStorage`,
`setInterval`, `requestAnimationFrame` e Web Audio API.

As estações, histórias, sinais e sons são ficcionais e gerados localmente.
O projeto não recebe ondas de rádio reais e não necessita de internet.
