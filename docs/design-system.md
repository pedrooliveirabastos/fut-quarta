# Design system do Fut Quarta

Vale para toda tela nova e para toda mudança em tela existente.

**Fonte da verdade:** [IDENTIDADE.md](../id-visual/fut-quarta-idv/IDENTIDADE.md) e
[tokens.css](../id-visual/fut-quarta-idv/codigo/tokens.css). Este arquivo só explica como isso vira
código. Se houver conflito, vale a identidade. Nomes e números do PDF são exemplos.

## Regras que não podem ser quebradas

1. Linha branca só em logo, ícone e abertura. Onde houver informação, a linha é musgo claro e fica atrás.
2. Texto nunca passa por cima de uma linha (mínimo de 8px de distância).
3. Folha só no botão principal, no que está ao vivo e no MVP da rodada.
4. Sem degradê, sombra, transparência, neon, emoji, escudo ou card de jogador.
5. Um botão principal por tela. Erro em quase preto, peso 600, dizendo o que fazer. Sem vermelho.

## Como usar no código

| Preciso de | Use |
|---|---|
| Cor | `musgo`, `musgo-claro`, `folha`, `branco`, `quase-preto`, `texto-apoio`, `divisoria` (`bg-musgo`, `text-quase-preto`...). Não há outras; nada de `/50`. |
| Texto | `tipo-placar`, `tipo-destaque`, `tipo-abertura`, `tipo-time`, `tipo-tela`, `tipo-botao`, `tipo-sorteio`, `tipo-texto`, `tipo-apoio` |
| Medidas | `px-tela` (24px), `min-h-botao` (58px), `rounded-botao`, `min-h-toque` (44px) |
| Botão | `buttonClass("primary" \| "ghost" \| "compact")` ou `<SubmitButton>` |
| Campo e aviso | `<Field>`, `<FormMessage>` ([ui.tsx](../src/components/ui.tsx)) |
| Tela logada | `<TopoPagina titulo voltar>` seguido de `<Conteudo>` e `<Secao titulo>`. Com número no círculo: `<Topo titulo numero legenda>` |
| Tela de entrada | `<Abertura>` (só o login) ou `<TelaEntrada>` ([telas-entrada.tsx](../src/components/telas-entrada.tsx)) |
| Lista | `<Lista>` e `<LinhaLista>` ([lista.tsx](../src/components/lista.tsx)) |
| Topo com meio-campo | `<MeioCampo>` dentro de um bloco `bg-musgo overflow-hidden` ([topo-campo.tsx](../src/components/topo-campo.tsx)) |
| Ícone | `<Icone nome="gol" tamanho={32} />` ([icone.tsx](../src/components/icone.tsx)) |
| Logo | `<Logo />` |

Em fundo musgo, marque o bloco com `sobre-musgo` para o foco de teclado ficar branco.

**Não use `style={...}` nem `next/image`:** a CSP em produção bloqueia estilo inline.

**Ícone novo:** salve o SVG em `src/identidade/icones/` seguindo a seção "Ícones de apoio" e rode
`npm run identidade`. Os arquivos em `public/identidade/` são gerados.

## Estrutura de uma tela

- **Com lista:** topo musgo (título e número principal no círculo), meio-campo, lista sobre branco.
  A tela de Peladas ([page.tsx](../src/app/(app)/page.tsx)) é a referência.
- **Jornada:** três abas (Peladas, Estatísticas, Perfil). As telas de dentro da pelada (`/peladas/...`) não mostram as abas e usam o "voltar" no topo.
- **Conteúdo:** coluna de até 480px, centralizada, com `px-tela`.
- **Abertura** (login): Q branco gigante cortado pela borda, texto curto fora dele.

## Escolhas nossas (a identidade não define)

A confirmar com o designer. Até lá, repita o mesmo desenho.

- **Campo de formulário:** borda de 1px em texto de apoio, cantos de 12px, 44px de altura. Com erro, borda quase preta de 2px.
- **Botão compacto** (dentro de linha de lista): 44px, Archivo 600 de 15px, borda musgo.
- **Barra de navegação:** branca, ícones musgo; aba atual com traço musgo de 3px e nome em musgo 600.
- **Círculo do número:** centralizado (no SVG do pacote ele fica à direita), com as mesmas medidas.
- **Confirmar algo que apaga dados:** na própria seção, sem janela: aviso em peso 600 dizendo o que será apagado, botão com o verbo ("Apagar e salvar") e "Cancelar" secundário.
- **Falha ao carregar ou sem acesso:** `<TelaEntrada>` com uma frase do que fazer e um botão ([error.tsx](../src/app/error.tsx)).
- **Ícone `perfil`:** criado em `src/identidade/icones/`.

## Funções futuras

Nada disto existe ainda. Não implemente sem pedido; quando for implementar, siga o desenho abaixo.

| Função | Padrão | Ícones |
|---|---|---|
| Presença | Botão principal "Tô dentro", secundário "Tirar meu nome", desativado "Lista fechada". Estado escrito na linha: vai, dúvida, fora. | `vai` `duvida` `fora` `convidado` `espera` `assiduo` `furao` `lesionado` |
| Sorteio e times | Meio-campo separa um time do outro. Título `tipo-time`, nomes `tipo-sorteio`. Colete: ponto de 12px com contorno branco de 2px. | `sorteio` `times` |
| Placar | Campo inteiro (`linhas/campo-inteiro.svg`) em musgo claro, um número `tipo-placar` em cada metade, tempo no círculo central: folha com jogo rolando, musgo claro parado. | `tempo` `gol` |
| Eleição | Ícone de 96px em círculo de 160px com o meio-campo atrás. Círculo folha só no MVP; nos outros, musgo claro com ícone branco. | `mvp` `artilheiro` `garcom` `muralha` `bagre` `fominha` `pipoqueiro` `voto` |
| Estatísticas | Ícone de 32px, nome em Archivo, número em Dela (o número pesa mais). | `jogos` `gol` `assistencia` `defesa` `vitoria` `empate` `derrota` `sequencia` |
| Últimos jogos | Círculos de 40px, do mais antigo ao mais recente. V: musgo com letra branca. E: divisória com letra quase preta. D: branco com contorno quase preto de 2px. | |
| Ranking | Ícone da estatística e número da posição. Sem ouro, prata e bronze. | |
| Tiers | Título e nomes, mesmo tamanho e cor. Sem medalha, estrela ou nota. | `tiers` |

## Jeito de falar

Curto, como no grupo: "Tô dentro", "Na dúvida", "Hoje tem fut". Caixa normal em tudo. Sem grito de
guerra e sem gíria forçada.

## Conferência antes de entregar

1. Alguma linha encosta em texto ou passa por trás dele?
2. Folha aparece fora do permitido?
3. Existe alguma cor fora da tabela?
4. Há mais de um botão principal?
5. Algum ícone é emoji, tem traço fino ou precisa de explicação?

Se a resposta for sim em qualquer uma, corrija.
