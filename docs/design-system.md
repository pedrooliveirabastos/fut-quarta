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
| Lista longa de pessoas | `<LinhaFolha>` e `<Detalhe>` ([linha-folha.tsx](../src/components/linha-folha.tsx)): linha de uma só linha que abre a folha com detalhes e ações |
| Paginação | `<PaginacaoRodape>` ([paginacao-rodape.tsx](../src/components/paginacao-rodape.tsx)) e `pageNumber` ([paginacao.ts](../src/lib/paginacao.ts)): barra fixa no rodapé, total de itens e "2 de 5" |
| Topo com meio-campo | `<MeioCampo>` dentro de um bloco `bg-musgo overflow-hidden` ([topo-campo.tsx](../src/components/topo-campo.tsx)) |
| Ícone | `<Icone nome="gol" tamanho={32} />` ([icone.tsx](../src/components/icone.tsx)) |
| Logo | `<Logo />` (só no login). No topo das telas, `<MarcaQ />` na linha do título, na outra ponta |

Em fundo musgo, marque o bloco com `sobre-musgo` para o foco de teclado ficar branco.

**Não use `style={...}` nem `next/image`:** a CSP em produção bloqueia estilo inline.

**Ícone novo:** salve o SVG em `src/identidade/icones/` seguindo a seção "Ícones de apoio" e rode
`npm run identidade`. Os arquivos em `public/identidade/` são gerados.

## Estrutura de uma tela

- **Topo fixo:** `<TopoPagina>` fica preso no alto da tela (`sticky`) com o voltar, o título, o Q e o meio-campo, enquanto o conteúdo rola por baixo. O voltar fica colado no título. Telas de entrada (`<TelaEntrada>`) não rolam e não fixam.
- **Lista com paginação:** a página vem do endereço (`?p=2`). A barra `<PaginacaoRodape>` fica fixa no rodapé, mostra o total de itens e, com mais de uma página, anterior, "2 de 5" e próxima. Nas telas com abas, passe `comAbas` para a barra ficar acima delas. Sem "Ver mais" nem rolagem infinita.
- **Folha de detalhes:** toque numa linha de pessoa abre uma folha na base (mesmo desenho do "Sair": borda musgo, sem escurecer o fundo) com os dados e as ações; "Fechar" ou toque fora fecha.

- **Com lista:** topo musgo (título e número principal no círculo), meio-campo, lista sobre branco.
  A tela de Peladas ([page.tsx](../src/app/(app)/page.tsx)) é a referência.
- **Jornada:** três abas (Peladas, Estatísticas, Perfil). As telas de dentro (`/peladas/...`, `/estatisticas/...`, `/perfil/...`) não mostram as abas e usam o "voltar" no topo. A troca de função das estatísticas (Linha / Goleiro) é `FuncaoToggle`, feita com os chips existentes.
- **Conteúdo:** coluna de até 480px, centralizada, com `px-tela`.
- **Abertura** (login): Q branco gigante cortado pela borda, texto curto fora dele.

## Escolhas nossas (a identidade não define)

A confirmar com o designer. Até lá, repita o mesmo desenho.

- **Campo de formulário:** borda de 1px em texto de apoio, cantos de 12px, 44px de altura. Com erro, borda quase preta de 2px.
- **Botão compacto** (dentro de linha de lista): 44px, Archivo 600 de 15px, borda musgo.
- **Nome da pelada no topo:** `tipo-time` (32px), um degrau abaixo do título das outras telas.\n- **Barra de navegação:** branca, ícones musgo; aba atual com traço musgo de 3px e nome em musgo 600.
- **Círculo do número:** centralizado (no SVG do pacote ele fica à direita), com as mesmas medidas.
- **Confirmar algo que apaga dados:** na própria seção, sem janela: aviso em peso 600 dizendo o que será apagado, botão com o verbo ("Apagar e salvar") e "Cancelar" secundário.
- **Confirmar a saída da conta:** folha na base da tela, com borda musgo e sem escurecer o fundo: botão principal "Sair" e secundário "Cancelar" ([sair-button.tsx](../src/components/sair-button.tsx)).
- **Falha ao carregar ou sem acesso:** `<TelaEntrada>` com uma frase do que fazer e um botão ([error.tsx](../src/app/error.tsx)).
- **Ícone `perfil`:** criado em `src/identidade/icones/`.

## Padrões da jornada

| Preciso de | Use |
|---|---|
| Escolher pessoa ou opção | `<Chip>`: folha quando escolhido |
| Número com − e + | `<Stepper>` |
| Time | `<Colete team={n} />` e `teamName(n)`. As cores dos coletes só aparecem no ponto e vêm de `src/lib/jornada/cores.ts` (paleta de 10, escolhida pelo admin por dia com `<SeletorDeCor>`). |
| Foto de jogador | `<Avatar userId version name size>`: círculo com contorno divisória; foto por cima das iniciais, que valem sem foto ou se ela não carregar. Só quem tem conta tem foto. Sem sombra nem degradê. |
| Atleta em ranking | `<AthleteCard>`: posição, nome, ícone e número. Sem ouro, prata e bronze. |
| Ação que apaga ou encerra | `<ConfirmButton>` |
| Placar ao vivo | Campo em musgo claro, um `tipo-placar` em cada metade, tempo no círculo central: folha com jogo rolando, musgo claro parado. |
| Últimos jogos | Do mais antigo ao mais recente. V: musgo com letra branca. E: divisória. D: contorno quase preto de 2px. |

O `tipo-placar` tem 150px na identidade, mas encolhe conforme a altura da tela para o placar e os
botões caberem no celular.

## Funções futuras

Nada disto existe ainda. Não implemente sem pedido; quando for implementar, siga o desenho abaixo.

| Função | Padrão | Ícones |
|---|---|---|
| Jogador confirma a própria presença | Botão principal "Tô dentro", secundário "Tirar meu nome", desativado "Lista fechada". Estado escrito na linha: vai, dúvida, fora. | `vai` `duvida` `fora` `espera` |
| Outros prêmios | Ícone de 96px em círculo de 160px com o meio-campo atrás. | `muralha` `fominha` `pipoqueiro` |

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
