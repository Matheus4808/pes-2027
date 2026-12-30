import { competitions } from './competitions'

/* Conteúdo da página de vendas. Só texto: as imagens ficam nos componentes (3 no total). */

/* ------------------------------------------------------------------ exclusividade */
export type Icone =
  | 'handshake' | 'scale' | 'file' | 'shuffle' | 'mic' | 'share' | 'briefcase' | 'user' | 'users' | 'book'
  | 'landmark' | 'building' | 'badge' | 'flame' | 'ban' | 'wallet' | 'shield' | 'save'
  | 'cards' | 'flag' | 'cross' | 'sprout' | 'radio' | 'tv'
  | 'globe' | 'chart' | 'trophy' | 'sprout2'

export interface Modulo { icone: Icone; titulo: string; texto: string }
export interface GrupoModulos { id: string; nome: string; frase: string; itens: Modulo[] }

export const exclusivos: GrupoModulos[] = [
  {
    id: 'carreira', nome: 'Carreira', frase: 'Você é técnico, não um jogador de videogame.',
    itens: [
      { icone: 'user', titulo: 'Criar seu técnico', texto: 'Rosto e cabelo próprios e carreira realista: começa no Sub-20 e sobe com as licenças C, B, A e PRO.' },
      { icone: 'handshake', titulo: 'Negociações reais', texto: 'Valores em reais, propostas da CPU com parcelas, preço realista e rivalidade nacional pesando na conversa.' },
      { icone: 'scale', titulo: 'Mercado com regras reais', texto: 'Janelas do calendário de verdade, súmula conferida e limite de estrangeiros por competição.' },
      { icone: 'briefcase', titulo: 'Diretor de futebol', texto: '151 diretores reais. O do seu clube conversa com você e conduz as negociações.' },
      { icone: 'file', titulo: 'Contrato do técnico', texto: 'O presidente negocia, cobra e demite. Multa rescisória, prazo, contraproposta e propostas de rivais e do exterior.' },
      { icone: 'shuffle', titulo: 'Dança dos técnicos', texto: 'A CPU demite e contrata técnicos reais como no Brasileirão, e o estilo de jogo do time muda junto.' },
      { icone: 'users', titulo: 'Equipe técnica', texto: 'Auxiliares, preparadores e analistas reais para contratar e montar a sua comissão.' },
      { icone: 'mic', titulo: 'Coletiva de imprensa', texto: 'Perguntas pelo contexto do jogo depois de cada partida. Cada resposta mexe com torcida, vestiário e redes.' },
      { icone: 'share', titulo: 'Redes sociais', texto: 'Torcedores, jornalistas e clubes reagindo a cada rodada, no estilo das redes de verdade.' },
      { icone: 'book', titulo: 'Resumo da temporada', texto: 'Títulos, artilheiros, números e destaques do ano fechados numa tela só.' },
    ],
  },
  {
    id: 'clube', nome: 'Clube', frase: 'O clube é maior que o time.',
    itens: [
      { icone: 'landmark', titulo: 'Clube como instituição', texto: 'Eleição para presidente, folha salarial que pode atrasar, recuperação judicial e obras no estádio.' },
      { icone: 'ban', titulo: 'SAF e transfer ban', texto: 'A virada para SAF com investidor, e o bloqueio de contratações quando as contas não fecham.' },
      { icone: 'building', titulo: 'Departamentos', texto: 'Bilheteria, premiação, departamento médico, olheiros, vestiário e licenças, cada um com decisões e números.' },
      { icone: 'wallet', titulo: 'Remanejar orçamento', texto: 'Mova verba entre transferências e salários conforme o momento do clube.' },
      { icone: 'badge', titulo: 'Patrocinadores reais', texto: 'Marcas reais negociadas pelo clube, com metas por desempenho e dinheiro entrando no caixa.' },
      { icone: 'flame', titulo: 'Termômetro da torcida', texto: 'Organizada e torcida comum com humor próprio. Elas aplaudem, cobram e vaiam no estádio.' },
      { icone: 'shield', titulo: 'Licença e fair play', texto: 'Licença de clube e fair play financeiro da CBF, da CONMEBOL e da UEFA, com multa e punição.' },
      { icone: 'save', titulo: 'Backup da carreira', texto: 'Cópias automáticas do save da Master League. Deu problema? Volta para a cópia.' },
    ],
  },
  {
    id: 'partida', nome: 'Partida', frase: 'Cada jogo com cara de transmissão.',
    itens: [
      { icone: 'tv', titulo: 'Transmissão de TV', texto: 'Placares reais por competição e emissora, narradores brasileiros e placas de LED de cada campeonato.' },
      { icone: 'cards', titulo: 'Escalação animada', texto: 'Os titulares em cartões 3D no estádio, no momento da escalação, como na TV.' },
      { icone: 'radio', titulo: 'Rodada ao vivo', texto: 'Gols e tabela dos outros jogos aparecendo durante a sua partida.' },
      { icone: 'flag', titulo: 'Arbitragem brasileira', texto: '28 quadros de arbitragem, VAR e linha de impedimento, com o rigor de cada árbitro.' },
      { icone: 'cross', titulo: 'Lesões realistas', texto: 'Frequência e tempo de recuperação baseados em estudo da UEFA com atletas profissionais.' },
      { icone: 'sprout', titulo: 'Gramado e clima', texto: 'Clima por cidade e época do ano, gramado que muda jogo a jogo e efeito da altitude.' },
    ],
  },
  {
    id: 'mundo', nome: 'Mundo', frase: 'O futebol continua fora do seu clube.',
    itens: [
      { icone: 'globe', titulo: 'Mundo vivo', texto: 'Prêmios, rankings CBF e CONMEBOL, museu do clube, jornal da rodada e mesa-redonda.' },
      { icone: 'chart', titulo: 'Chances de título', texto: '10.000 simulações por rodada: título, vaga e rebaixamento de cada competição.' },
      { icone: 'trophy', titulo: 'Seleções na carreira', texto: 'Copa América 2028 e Copa do Mundo 2030 dentro da Master League, além da Copa do Mundo com 48 seleções e eliminatórias.' },
      { icone: 'sprout2', titulo: 'Base de verdade', texto: 'Copinha, Brasileirão Sub-20, Libertadores Sub-20, Liga Jovem da UEFA e Master League Pro com os times Sub-20.' },
    ],
  },
]

export const totalModulos = exclusivos.reduce((t, g) => t + g.itens.length, 0)

/* ------------------------------------------------------------------ números (medidos no jogo) */
const compCount = Math.floor(competitions.length / 10) * 10

export const stats = [
  { value: compCount, suffix: '+', label: 'Competições', note: 'ligas, copas, base e torneios de seleções' },
  { value: 50, suffix: '', label: 'Estaduais', note: 'com regulamento, datas e grupos reais' },
  { value: 754, suffix: '', label: 'Estádios', note: 'na edição ULTRA, com os do seu estado nos estaduais' },
  { value: totalModulos, suffix: '', label: 'Módulos exclusivos', note: 'que só existem no Revolution' },
]

/* ------------------------------------------------------------------ realismo */
export interface Pilar { n: string; titulo: string; texto: string }

export const realismo: Pilar[] = [
  { n: '01', titulo: 'Calendário do Brasil', texto: 'A temporada começa em janeiro com os estaduais e segue o calendário real da CBF, com a Europa rodando em paralelo.' },
  { n: '02', titulo: 'Regulamentos de verdade', texto: 'Fórmulas, grupos, mata-matas, acesso e rebaixamento como no regulamento oficial de cada competição.' },
  { n: '03', titulo: 'Transmissão de TV', texto: 'Placar de cada emissora e competição, narração, escalação animada e entrada em campo com a identidade do torneio.' },
  { n: '04', titulo: 'Dinheiro que faz sentido', texto: 'Valores de mercado reais, folha salarial, bilheteria e patrocínio pesando no orçamento do clube.' },
  { n: '05', titulo: 'Árbitro, gramado e lesão', texto: 'Quem apita, como está o campo e quanto tempo o jogador fica fora seguem dados do futebol real.' },
  { n: '06', titulo: 'Pressão de fora', texto: 'Torcida, imprensa, redes e diretoria reagem ao que acontece. Resultado ruim tem consequência.' },
]

/* ------------------------------------------------------------------ Brasil e o mundo */
export const brasil = {
  nacional: [
    { nome: 'Série A', nota: '20 clubes · Libertadores e Z4' },
    { nome: 'Série B', nota: '20 clubes · acesso e rebaixamento' },
    { nome: 'Série C', nota: '24 clubes · fase final' },
    { nome: 'Série D', nota: '96 clubes · grupos regionais' },
  ],
  copas: [
    'Copa do Brasil com 128 clubes', 'Supercopa do Brasil', 'Copa do Nordeste', 'Copa Norte', 'Copa Centro-Oeste', 'Copa Verde',
    'Copa Sul-Sudeste', 'Libertadores 2027', 'Sul-Americana 2027', 'Recopa', 'Derby das Américas', 'Copa Challenger',
    'Copa Intercontinental', 'Mundial de Clubes 2029',
  ],
  base: [
    'Copinha', 'Brasileirão Sub-20', 'Libertadores Sub-20', '9 ligas sub-20 da América do Sul', 'Liga Jovem da UEFA (26 ligas)',
    'Master League Pro com os times Sub-20',
  ],
  estaduais: [
    'Paulista', 'Carioca', 'Mineiro', 'Gaúcho', 'Paranaense', 'Catarinense', 'Baiano', 'Pernambucano',
    'Cearense', 'Goiano', 'Paraense', 'Mato-Grossense', 'Potiguar', 'Paraibano', 'Alagoano', 'Sergipano',
    'Maranhense', 'Piauiense', 'Capixaba', 'Brasiliense', 'Amazonense', 'Sul-Mato-Grossense', 'Tocantinense',
    'Rondoniense', 'Acreano', 'Amapaense', 'Roraimense', '+ segundas divisões',
  ],
  mundo: 'Argentina completa (Liga Profesional com Apertura e Clausura, 30 clubes, e Primera Nacional com acesso), as principais ligas da Europa e do mundo, Copa do Mundo com 48 seleções e eliminatórias, e as seleções jogando Copa América 2028 e Copa do Mundo 2030 dentro da Master League. A temporada sul-americana começa em janeiro de 2027 com a Europa 26/27 já em andamento.',
}

/* ------------------------------------------------------------------ novidades da 1.0 (changelog do launcher) */
export const novidades: { titulo: string; itens: string[] }[] = [
  { titulo: 'Competições 2027', itens: [
    'Séries A, B, C e D 2027 com acesso e rebaixamento entre todas as divisões',
    'Copa do Brasil 2027 com 128 clubes, sorteio, ida e volta e tela de confrontos',
    '50 estaduais 2027 com regulamento, datas e grupos reais',
    'Copa do Nordeste, Norte, Centro-Oeste, Verde e Sul-Sudeste',
    'Libertadores e Sul-Americana 2027 com os clubes e as chaves oficiais',
    'Recopa e Intercontinental no formato oficial: Derby das Américas, Copa Challenger e final',
    'Mundial de Clubes 2029 e Copa do Mundo com 48 seleções e eliminatórias',
  ] },
  { titulo: 'Times, elencos e jogadores', itens: [
    'Elencos reais das Séries A, B, C e D, dos clubes da CONMEBOL e das seleções',
    'Overall calculado pelas estatísticas reais de cada jogador e pelo nível da liga',
    'Valores de mercado reais e rostos de mais de 5.500 jogadores brasileiros',
    'Uniformes dos estaduais desenhados, com segundo uniforme e goleiros',
    'Técnicos reais com rosto e 151 diretores de futebol reais',
    'Jovens gerados com nome e nacionalidade do país de cada liga',
  ] },
  { titulo: 'Interface REVOLUTION', itens: [
    'Novo menu principal no estilo Claro',
    'Escolha do clube em 3 etapas: região, liga e clube',
    'Telas novas de Negociações, Diretoria, Mundo vivo, Departamentos, Patrocinadores, Calendário, Técnico e Configurações gerais',
    'Avançar o tempo na Master League com um clique',
    'Nova tela pré-partida e configurações avançadas',
    'Escolher menu: troque o estilo de cada tela quando quiser',
  ] },
  { titulo: 'Partida e transmissão', itens: [
    'Placares de TV reais por competição e emissora',
    'Narradores brasileiros por competição e emissora',
    'Placas de publicidade e painéis de LED por competição',
    'Até 754 estádios (ULTRA), com estádios do próprio estado nos estaduais',
    'VAR, VAR no gol, linha de impedimento, acréscimos realistas e toque de mão',
    'Entradas em campo, craque da partida, cânticos das torcidas e música de gol',
    'Gameplay Loader com o perfil PS9 Ignite V10',
  ] },
  { titulo: 'Desempenho e estabilidade', itens: [
    'Menus e Master League mais leves',
    'Correção dos travamentos no fim da partida',
    'Criação da Master League quase 3 vezes mais rápida',
  ] },
  { titulo: 'Launcher 2.0', itens: [
    'Instalação do jogo completo pela nuvem, com retomada se a internet cair',
    'Edições LITE, STANDARD e ULTRA, com troca de edição sem baixar tudo de novo',
    'Atualizações mensais que baixam só o que mudou',
    'Mostra até quando vai o seu plano e avisa quando é hora de renovar',
    'Gerenciador de mods, changelog e links da comunidade',
  ] },
]

/* ------------------------------------------------------------------ oferta */
export const inclui = [
  'Todos os módulos exclusivos de carreira, clube, partida e mundo',
  'Futebol brasileiro completo: Séries A a D, 50 estaduais, copas regionais e a base',
  'Argentina, CONMEBOL 2027, Intercontinental, Mundial de Clubes e Copa do Mundo',
  'Interface REVOLUTION: menu principal, Master League e telas novas',
  'Launcher que instala, atualiza, troca de edição e desinstala',
  'Atualizações todo mês enquanto o plano estiver ativo',
  'Número de série para 1 PC',
]

// Atualização mensal: o que chega todo mês pelo launcher (com o plano ativo)
export const mensal = [
  { icone: 'users', titulo: 'Elencos e transferências', texto: 'Contratações, empréstimos e saídas da janela real, mês a mês.' },
  { icone: 'trophy', titulo: 'Competições e calendário', texto: 'Tabelas, regulamentos e datas acompanhando a temporada.' },
  { icone: 'sparkles', titulo: 'Módulos e telas novas', texto: 'Recursos novos de carreira, clube e partida entrando no patch.' },
  { icone: 'wrench', titulo: 'Correções e desempenho', texto: 'Ajustes que chegam sozinhos, sem reinstalar nada.' },
] as const

export const passos = [
  { n: '01', titulo: 'Crie sua conta', texto: 'Cadastro com e-mail confirmado. Leva um minuto.' },
  { n: '02', titulo: 'Escolha o plano e pague', texto: 'Pix ou cartão na página segura do ASAAS. Não guardamos dados de pagamento.' },
  { n: '03', titulo: 'Receba a série e o launcher', texto: 'Assim que o pagamento cai, tudo aparece na sua área do cliente.' },
]

export const requisitos = [
  { label: 'Base', value: 'Football Life 26 (PC)' },
  { label: 'Instalação', value: 'Jogo completo pelo launcher' },
  { label: 'Download', value: '≈ 170 GB (LITE) a 210 GB (ULTRA)' },
  { label: 'Espaço em disco', value: '≈ 245 a 310 GB livres (NTFS)' },
  { label: 'Sistema', value: 'Windows 10 ou 11, 64 bits' },
  { label: 'Licença', value: '1 PC por número de série' },
]

/* ------------------------------------------------------------------ FAQ */
export const faq = [
  { q: 'O que é o PES 2027 Revolution?', a: 'Um patch brasileiro feito sobre o Football Life 26 que transforma o jogo numa nova edição: interface própria, futebol brasileiro completo da temporada 2027 e módulos exclusivos que mudam a carreira, o clube, a partida e o mundo ao redor.' },
  { q: 'Como funcionam os planos?', a: 'Você escolhe por quanto tempo quer receber as atualizações: Mensal (R$ 29,90), Trimestral (R$ 49,90), Semestral (R$ 69,90) ou Anual (R$ 119,90). Até 10/01/2027 ainda vale a pré-venda: 12 meses por R$ 99,90 na primeira compra. O número de série é seu e o jogo continua instalado no seu PC.' },
  { q: 'O que acontece quando o plano vence?', a: 'O jogo continua funcionando normalmente, na última versão que saiu enquanto o seu plano estava ativo. Você só deixa de receber as atualizações novas. O launcher avisa quando o plano venceu e, quando você renova, baixa só o que mudou desde a sua versão.' },
  { q: 'A renovação é automática? Vão cobrar no meu cartão?', a: 'Não. Não existe cobrança automática e nenhum cartão fica guardado. Para renovar ou fazer upgrade, entre na área do cliente, clique em "Renovar ou fazer upgrade", escolha um plano e pague com Pix ou cartão. O período novo é somado ao que ainda falta: renovar antes de vencer não faz você perder nenhum dia.' },
  { q: 'Posso trocar de plano?', a: 'Pode. Na renovação você escolhe qualquer plano, por exemplo sair do Mensal para o Anual. O tempo comprado entra depois do que você já tem.' },
  { q: 'Tenho um cupom ou um código de convite. Onde uso?', a: 'Na área do cliente, na hora de pagar, há os campos "Cupom de desconto" e "Código de convite". O preço com desconto aparece antes de você pagar. Se você chegou por um link de convite, o código já vem preenchido. O convite vale na primeira compra; o cupom vale também na renovação.' },
  { q: 'Como funciona o Indique e ganhe?', a: 'Toda conta tem um código e um link de convite na área do cliente. A cada compra feita com o seu convite, você ganha 10% do valor pago. A comissão fica disponível para saque via Pix 7 dias depois do pagamento (prazo de arrependimento) e é cancelada se a compra for estornada.' },
  { q: 'O que eu preciso ter instalado?', a: 'Só o launcher. Ele baixa o jogo completo já com o patch para uma pasta PES2027, na edição que você escolher: LITE (≈ 170 GB), STANDARD (≈ 180 GB) ou ULTRA (todos os 754 estádios, ≈ 210 GB). Precisa de Windows 10 ou 11 de 64 bits e de um disco NTFS com espaço livre (≈ 245 a 310 GB, conforme a edição). Se a internet cair, o download continua de onde parou.' },
  { q: 'Posso instalar em mais de um PC?', a: 'Não. Cada número de série vale para 1 PC, como a ativação do Windows: na primeira instalação ele fica preso ao computador e, em outro PC, o launcher bloqueia a instalação. Trocou de PC? Fale com o suporte.' },
  { q: 'Vai mexer em outro jogo que eu já tenho?', a: 'Não. O PES 2027 é instalado numa pasta própria (PES2027) e não toca em outras instalações do Football Life ou do PES 2021. Para remover, use Desinstalar no launcher. Dá para trocar de edição depois: o launcher baixa só os estádios que faltam.' },
  { q: 'Funciona na Master League em andamento?', a: 'As telas novas funcionam em qualquer carreira. Para aproveitar o calendário brasileiro de 2027, os estaduais e os módulos de carreira, o ideal é começar uma Master League nova.' },
  { q: 'Quanto tempo demora para liberar?', a: 'Pix e cartão liberam em poucos minutos, tanto na compra quanto na renovação. A área do cliente se atualiza sozinha quando o pagamento cai.' },
  { q: 'Meus dados de pagamento ficam guardados?', a: 'Não. O pagamento é feito na página do ASAAS, instituição de pagamento autorizada pelo Banco Central. Os dados do cartão nunca passam pelo nosso site, e não guardamos cartão, CPF nem dados bancários: só o registro de que o pedido foi pago.' },
]
