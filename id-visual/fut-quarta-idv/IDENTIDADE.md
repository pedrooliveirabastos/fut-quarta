# Fut Quarta: identidade visual

Regras para aplicar a identidade em um app. O desenho das telas fica por conta do app; aqui estão as peças e os limites.

## Direção

O campo desenhado em linha grossa sobre musgo, com o círculo central fazendo o Q. O que não couber nessa frase fica de fora.

O app é de um grupo de amigos que joga toda quarta. O visual é direto, chapado e com poucas cores.

## Arquivos

- `logo/`: logo em SVG, em branco, musgo e quase preto. As letras já estão em curvas.
- `icone/`: ícone do app em SVG e PNG.
- `icones/`: 40 ícones de apoio em SVG. A cor vem de `currentColor`.
- `linhas/`: campo inteiro, círculo com meio-campo e área, em SVG. A cor vem de `currentColor`.
- `codigo/`: variáveis em CSS e JSON.
- `PROMPT.txt`: pedido pronto para colar na IA.

## Cores

| Nome | Hex | Função |
|---|---|---|
| Musgo | `#3F5B3A` | Fundo principal |
| Musgo claro | `#527149` | Linhas do campo atrás da informação |
| Folha | `#BDD08A` | Botão principal, o que está ao vivo e o MVP da rodada |
| Branco | `#FFFFFF` | Logo, texto sobre musgo, fundo de lista |
| Quase preto | `#161A16` | Texto sobre branco e sobre folha |
| Texto de apoio | `#566054` | Texto secundário, só sobre branco ou divisória |
| Divisória | `#DDE2DA` | Linha de lista e botão desativado |

- Não crie cores novas. Não use opacidade para gerar variações.
- As cores dos coletes mudam toda semana e não fazem parte da marca. Se precisar mostrar, use um ponto de 12 px com contorno branco de 2 px ao lado do nome do time.
- Não há tema escuro nesta versão. O app tem a mesma aparência nos dois modos do celular.

## Tipografia

Fontes gratuitas do Google Fonts:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600&family=Dela+Gothic+One&display=swap">
```

Dela Gothic One, peso 400: título, número e botão. Nunca em texto corrido, nunca abaixo de 16 px. Em números grandes, use `font-kerning: none` para os algarismos não colarem.

Archivo, pesos 500 e 600: nomes, listas, datas e avisos. Mínimo de 13 px.

| Uso | Fonte | Tamanho e entrelinha |
|---|---|---|
| Placar | Dela Gothic One | 150 px |
| Número em destaque | Dela Gothic One | 84/76 px |
| Abertura | Dela Gothic One | 40/46 px |
| Título de time | Dela Gothic One | 32/36 px |
| Título de tela | Dela Gothic One | 22/32 px |
| Botão | Dela Gothic One | 18 px |
| Nome no sorteio | Archivo 500 | 18/32 px |
| Texto e lista | Archivo 500 | 16/22 px |
| Apoio | Archivo 500 | 15/22 px |

Caixa normal em tudo. Maiúsculas só no logo.

## Logo e ícone

- Use o SVG. Não redigite o nome com a fonte, porque o Q é um desenho.
- A linha do Q sai do centro do círculo e nunca atravessa o círculo inteiro.
- Branco sobre musgo é a versão principal.
- Respiro em volta: a largura de dois traços do Q.
- Largura mínima de 96 px. Abaixo disso, use o ícone.
- Ícone sempre com Q branco sobre musgo. Nas lojas, envie o PNG quadrado de 1024 px. No Android, use `icone-android-maskable-512.png`.

## Linhas do campo

A linha tem três papéis. Escolha um antes de desenhar a tela.

1. Assunto: branca e muito ampliada. Só em logo, ícone e abertura. O texto fica fora dela.
2. Chão: musgo claro, sempre atrás. É o padrão em toda tela com informação.
3. Divisa: o meio-campo, em musgo claro, separa o topo verde da lista branca ou um time do outro.

Medidas em uma tela de 390 px de largura:

- Abertura: 92 px.
- Pedaço ampliado: 22 px.
- Campo inteiro: 14 px.

Outras regras:

- Pontas retas, cantos vivos, cor sólida.
- Texto e número ficam a pelo menos 8 px de qualquer linha e nunca passam por cima dela.
- O campo inteiro só aparece no placar. As outras telas mostram um pedaço.
- Em telas mais largas, aumente o desenho na mesma proporção, até 480 px. Depois disso, centralize o conteúdo.

## Uso das linhas nas telas

- Tela de abertura: Q branco gigante cortado pela borda, texto curto fora dele.
- Tela com lista: o meio-campo fecha um topo musgo, e o círculo central guarda o número principal. A lista fica sobre branco.
- Tela com dois times: o meio-campo separa um do outro.
- Placar: campo inteiro em musgo claro, um número em cada metade, tempo no círculo central. Folha com o jogo rolando, musgo claro com o jogo parado.

## Ícones de apoio

Servem para estatísticas, lances, eleições, presença e organização. Use os SVGs prontos antes de criar outro. Os ícones não obrigam o app a ter essas funções: use só os que fizerem sentido.

| Grupo | Arquivo em `icones/` | Significado |
|---|---|---|
| Estatísticas | `jogos` | Jogos |
| Estatísticas | `gol` | Gol |
| Estatísticas | `assistencia` | Assistência |
| Estatísticas | `defesa` | Defesa |
| Estatísticas | `vitoria` | Vitória |
| Estatísticas | `empate` | Empate |
| Estatísticas | `derrota` | Derrota |
| Estatísticas | `sequencia` | Sequência |
| Lances | `golaco` | Golaço |
| Lances | `gol-contra` | Gol contra |
| Lances | `hat-trick` | Hat-trick |
| Lances | `penalti` | Pênalti |
| Lances | `caneta` | Caneta |
| Lances | `chapeu` | Chapéu |
| Lances | `frango` | Frango |
| Lances | `cartao` | Cartão |
| Eleição | `mvp` | MVP |
| Eleição | `artilheiro` | Artilheiro |
| Eleição | `garcom` | Garçom |
| Eleição | `muralha` | Muralha |
| Eleição | `bagre` | Bagre |
| Eleição | `fominha` | Fominha |
| Eleição | `pipoqueiro` | Pipoqueiro |
| Eleição | `voto` | Voto |
| Presença | `vai` | Vai |
| Presença | `duvida` | Dúvida |
| Presença | `fora` | Fora |
| Presença | `convidado` | Convidado |
| Presença | `espera` | Espera |
| Presença | `assiduo` | Assíduo |
| Presença | `furao` | Furão |
| Presença | `lesionado` | Lesionado |
| Organização | `lista` | Lista |
| Organização | `sorteio` | Sorteio |
| Organização | `times` | Times |
| Organização | `tiers` | Tiers |
| Organização | `tempo` | Tempo |
| Organização | `racha` | Racha |
| Organização | `resenha` | Resenha |
| Organização | `ajustes` | Ajustes |

Alguns nomes são gíria de pelada:

- Garçom: quem mais deu assistência.
- Muralha: melhor defensor ou goleiro.
- Bagre: pior da rodada.
- Fominha: quem não passa a bola.
- Pipoqueiro: quem some na hora decisiva.
- Furão: confirmou e não apareceu.
- Caneta: bola entre as pernas.
- Chapéu: bola por cima do adversário.
- Frango: falha do goleiro.

### Para criar um ícone que falta

1. Convenção primeiro. Use o objeto que todo mundo já associa ao assunto, como bola para gol e chuteira para assistência.
2. Forma cheia, em uma cor só. Detalhes são cortes que deixam ver o fundo.
3. Círculo perfeito, reta grossa e ponta reta. Curva só quando o objeto pede.
4. `viewBox="0 0 24 24"`, cerca de 2 de margem, `fill="currentColor"`. Corte mínimo de 1,1.
5. Teste em 20 px. Se não der para reconhecer, simplifique.

### Uso

- Tamanhos: 20, 24, 32, 48 e 96 px.
- Cor: musgo sobre branco, branco sobre musgo, quase preto sobre folha. Uma cor por ícone.
- O nome vem sempre ao lado ou embaixo. Só `vai`, `fora` e `ajustes` podem aparecer sozinhos, com `aria-label`.
- Estatística: ícone de 32 px, nome em Archivo, número em Dela Gothic One. O número é o que mais pesa.
- Eleição: ícone de 96 px dentro de um círculo de 160 px, com o meio-campo passando atrás. Círculo folha só para o MVP. Nos outros, musgo claro com ícone branco.
- Últimos jogos: letras V, E e D em círculos de 40 px. V em musgo com letra branca, E em divisória com letra quase preta, D branco com contorno quase preto de 2 px.
- Ranking: ícone da estatística e número da posição. Sem ouro, prata e bronze.
- Não misture com emoji nem com bibliotecas de ícone fino.

## Componentes

- Margem lateral: 24 px.
- Botão: 58 px de altura, raio de 29 px. Um principal por tela.
  - Principal: fundo folha, texto quase preto.
  - Secundário: fundo branco, borda musgo de 2 px, texto quase preto.
  - Desativado: fundo divisória, texto de apoio.
- Foco de teclado: contorno de 3 px, quase preto em fundo claro e branco em fundo musgo, com 3 px de distância.
- Área de toque mínima: 44 px.
- Lista: linhas simples com divisória de 1 px, sem cartão. O estado vem escrito: vai, dúvida, fora.
- Tiers: título e nomes, todos no mesmo tamanho e na mesma cor. Sem medalha, estrela ou nota.
- Erro: texto quase preto, peso 600, dizendo o que fazer. Sem vermelho.

## Jeito de falar

Curto, como no grupo: "Tô dentro", "Na dúvida", "Hoje tem fut". Sem grito de guerra e sem gíria forçada.

## O que evitar

- Linha branca atrás de texto.
- Verde-limão, neon e verde com amarelo.
- Degradê, vidro fosco, sombra, textura de grama e foto de fundo.
- Emoji de bola, escudo, mascote e card de jogador.
- Logo esticado, inclinado, com contorno ou redigitado.
- Qualquer elemento da marca do Arena Futebol Clube: escudo redondo preto e branco com bola, azul royal, letra condensada inclinada sobre foto escura.

## Conferência

1. Alguma linha encosta em texto ou passa por trás dele?
2. Folha aparece fora do botão principal, do que está ao vivo e do MVP da rodada?
3. Existe alguma cor fora da tabela?
4. Há mais de um botão principal na tela?
5. Algum ícone é emoji, tem traço fino ou precisa de explicação?

Se a resposta for sim em qualquer uma, corrija.
