import { competitions } from './competitions'

/* Conteúdo da página de vendas. Só texto: as imagens ficam nos componentes (3 no total). */

/* ------------------------------------------------------------------ números (medidos no jogo) */
const compCount = Math.floor(competitions.length / 10) * 10

export const stats = [
  { value: compCount, suffix: '+', label: 'Competições', note: 'ligas, copas, supercopas e torneios de seleções' },
  { value: 50, suffix: '', label: 'Estaduais', note: 'com regulamento, datas e grupos reais' },
  { value: 120, suffix: '+', label: 'Clubes criados', note: 'times que não existiam no jogo' },
  { value: 16, suffix: '', label: 'Módulos exclusivos', note: 'que só existem no Revolution' },
]

/* ------------------------------------------------------------------ exclusividade */
export type Icone =
  | 'handshake' | 'scale' | 'file' | 'shuffle' | 'mic' | 'share'
  | 'landmark' | 'building' | 'badge' | 'flame'
  | 'cards' | 'flag' | 'cross' | 'sprout'
  | 'globe' | 'chart'

export interface Modulo { icone: Icone; titulo: string; texto: string }
export interface GrupoModulos { id: string; nome: string; frase: string; itens: Modulo[] }

export const exclusivos: GrupoModulos[] = [
  {
    id: 'carreira', nome: 'Carreira', frase: 'Você é técnico, não um jogador de videogame.',
    itens: [
      { icone: 'handshake', titulo: 'Negociações reais', texto: 'Propostas parceladas, valores em reais ao lado da moeda do jogo e um diretor de futebol real em cada clube.' },
      { icone: 'scale', titulo: 'Mercado com regras reais', texto: 'Janelas do calendário de verdade, súmula conferida e limite de estrangeiros por competição.' },
      { icone: 'file', titulo: 'Contrato do técnico', texto: 'O presidente negocia, cobra e demite. Multa rescisória, prazo e propostas de rivais e do exterior.' },
      { icone: 'shuffle', titulo: 'Dança dos técnicos', texto: 'A CPU demite e contrata como no Brasileirão, com um banco de técnicos reais e estilo de jogo que muda.' },
      { icone: 'mic', titulo: 'Coletiva de imprensa', texto: 'Perguntas pelo contexto do jogo. Cada resposta mexe com torcida, vestiário e redes.' },
      { icone: 'share', titulo: 'Redes sociais', texto: 'Feed no estilo das redes de verdade: torcedores, jornalistas e clubes reagindo a cada rodada.' },
    ],
  },
  {
    id: 'clube', nome: 'Clube', frase: 'O clube é maior que o time.',
    itens: [
      { icone: 'landmark', titulo: 'Clube como instituição', texto: 'Eleição para presidente, folha que pode atrasar, obras no estádio e a virada para SAF.' },
      { icone: 'building', titulo: 'Departamentos', texto: 'Bilheteria, premiação, departamento médico, olheiros e vestiário, cada um com decisões e números.' },
      { icone: 'badge', titulo: 'Patrocinadores', texto: 'Marcas reais no uniforme, metas por desempenho e contratos que entram no caixa.' },
      { icone: 'flame', titulo: 'Termômetro da torcida', texto: 'Organizada e torcida comum com humor próprio. Elas aplaudem, cobram e vaiam no estádio.' },
    ],
  },
  {
    id: 'partida', nome: 'Partida', frase: 'Cada jogo com cara de transmissão.',
    itens: [
      { icone: 'cards', titulo: 'Escalação animada', texto: 'Os titulares em cartões 3D no estádio, no momento da escalação, como na TV.' },
      { icone: 'flag', titulo: 'Arbitragem brasileira', texto: '28 quadros de arbitragem da CBF e das federações, cada um na competição certa.' },
      { icone: 'cross', titulo: 'Lesões realistas', texto: 'Frequência e tempo de recuperação baseados em estudo da UEFA com atletas profissionais.' },
      { icone: 'sprout', titulo: 'Gramado realista', texto: 'Clima, desgaste e drenagem mudam o campo jogo a jogo: a bola corre, quica e para diferente.' },
    ],
  },
  {
    id: 'mundo', nome: 'Mundo', frase: 'O futebol continua fora do seu clube.',
    itens: [
      { icone: 'globe', titulo: 'Mundo vivo', texto: 'Prêmios, rankings CBF e CONMEBOL, museu do clube, jornal da rodada e mesa-redonda.' },
      { icone: 'chart', titulo: 'Chances de título', texto: '10.000 simulações por rodada: título, vaga e rebaixamento. Fair play financeiro valendo.' },
    ],
  },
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
    { nome: 'Série B', nota: '20 clubes · acesso direto' },
    { nome: 'Série C', nota: '20 clubes · fase final' },
    { nome: 'Série D', nota: '96 clubes · grupos regionais' },
  ],
  copas: ['Copa do Brasil', 'Supercopa Rei', 'Libertadores', 'Sul-Americana', 'Recopa', 'Mundial de Clubes', 'Copa Intercontinental'],
  base: ['Copinha com 128 clubes', 'Brasileirão Sub-20', 'Elencos de base ligados ao profissional'],
  estaduais: [
    'Paulista', 'Carioca', 'Mineiro', 'Gaúcho', 'Paranaense', 'Catarinense', 'Baiano', 'Pernambucano',
    'Cearense', 'Goiano', 'Paraense', 'Mato-Grossense', 'Potiguar', 'Paraibano', 'Alagoano', 'Sergipano',
    'Maranhense', 'Piauiense', 'Capixaba', 'Brasiliense', 'Amazonense', 'Sul-Mato-Grossense', 'Tocantinense',
    'Rondoniense', 'Acreano', 'Amapaense', 'Roraimense', '+ segundas divisões',
  ],
  mundo: 'Argentina completa com 30 clubes na Liga Profesional (Apertura e Clausura) e a Primera Nacional com acesso, além das principais ligas da Europa e do mundo.',
}

/* ------------------------------------------------------------------ oferta */
export const inclui = [
  'Todos os 16 módulos exclusivos de carreira, clube, partida e mundo',
  'Futebol brasileiro completo: Séries A a D, 50 estaduais, Copinha e Sub-20',
  'Argentina completa, Mundial de Clubes e Copa Intercontinental',
  'Interface REVOLUTION: menu principal, Master League e telas novas',
  'Launcher que instala, atualiza, faz backup e desinstala',
  'Atualizações todos os meses pelo launcher, sem pagar de novo',
  'Número de série para 1 PC',
]

// Atualização mensal: o que chega todo mês pelo launcher (compra única)
export const mensal = [
  { icone: 'users', titulo: 'Elencos e transferências', texto: 'Contratações, empréstimos e saídas da janela real, mês a mês.' },
  { icone: 'trophy', titulo: 'Competições e calendário', texto: 'Tabelas, regulamentos e datas acompanhando a temporada.' },
  { icone: 'sparkles', titulo: 'Módulos e telas novas', texto: 'Recursos novos de carreira, clube e partida entrando no patch.' },
  { icone: 'wrench', titulo: 'Correções e desempenho', texto: 'Ajustes que chegam sozinhos, sem reinstalar nada.' },
] as const

export const passos = [
  { n: '01', titulo: 'Crie sua conta', texto: 'Cadastro com e-mail confirmado. Leva um minuto.' },
  { n: '02', titulo: 'Pague com Pix ou cartão', texto: 'Na página segura do ASAAS. Não guardamos dados de pagamento.' },
  { n: '03', titulo: 'Receba a série e o launcher', texto: 'Assim que o pagamento cai, tudo aparece na sua área do cliente.' },
]

export const requisitos = [
  { label: 'Jogo base', value: 'eFootball PES 2021 (PC)' },
  { label: 'Instalação', value: 'Jogo completo pelo launcher' },
  { label: 'Download', value: '≈ 170 GB (LITE) a 210 GB (ULTRA)' },
  { label: 'Espaço em disco', value: '≈ 245 a 310 GB livres (NTFS)' },
  { label: 'Licença', value: '1 PC por número de série' },
]

/* ------------------------------------------------------------------ FAQ */
export const faq = [
  { q: 'O que é o PES 2027 Revolution?', a: 'Um patch brasileiro para o PES 2021 que transforma o jogo numa nova edição: interface própria, futebol brasileiro completo e 16 módulos exclusivos que mudam a carreira, o clube, a partida e o mundo ao redor.' },
  { q: 'Como funciona a pré-venda?', a: 'Crie sua conta, pague R$ 99,90 (de R$ 119,90) com Pix ou cartão na página segura do ASAAS (com cupom, se tiver um) e, assim que o pagamento for confirmado, o número de série e o launcher aparecem na sua área do cliente.' },
  { q: 'É uma atualização por ano? Vou ter que pagar de novo?', a: 'Não. Você paga uma vez e recebe atualizações todos os meses: elencos e transferências, competições, telas e módulos novos e correções. Elas chegam pelo launcher, que avisa e instala sozinho, sem custo extra.' },
  { q: 'Tenho um cupom ou um código de convite. Onde uso?', a: 'No checkout, na sua área do cliente, há os campos "Cupom de desconto" e "Código de convite". O preço com desconto aparece antes de você pagar. Se você chegou por um link de convite, o código já vem preenchido.' },
  { q: 'Como funciona o Indique e ganhe?', a: 'Toda conta tem um código e um link de convite na área do cliente. A cada compra feita com o seu convite, você ganha 10% do valor pago. A comissão fica disponível para saque via Pix 7 dias depois do pagamento (prazo de arrependimento) e é cancelada se a compra for estornada.' },
  { q: 'O que eu preciso ter instalado?', a: 'Só o launcher. Ele baixa o jogo completo já com o patch para uma pasta PES2027, na edição que você escolher: LITE (100 estádios, ≈ 170 GB), STANDARD (250 estádios, ≈ 180 GB) ou ULTRA (todos os 754 estádios, ≈ 210 GB). Precisa de Windows 10 ou 11 de 64 bits e de um disco NTFS com espaço livre (≈ 245 a 310 GB, conforme a edição). Se a internet cair, o download continua de onde parou.' },
  { q: 'Posso instalar em mais de um PC?', a: 'Não. Cada número de série vale para 1 PC, como a ativação do Windows: na primeira instalação ele fica preso ao computador e, em outro PC, o launcher bloqueia a instalação. Trocou de PC? Fale com o suporte.' },
  { q: 'Vai mexer em outro jogo que eu já tenho?', a: 'Não. O PES 2027 é instalado numa pasta própria (PES2027) e não toca em outras instalações do PES 2021 ou do Football Life. Para remover, use Desinstalar no launcher. Dá para trocar de edição depois: o launcher baixa só os estádios que faltam.' },
  { q: 'Funciona na Master League em andamento?', a: 'As telas novas funcionam em qualquer carreira. Para aproveitar o calendário brasileiro, os estaduais e os módulos de carreira, o ideal é começar uma Master League nova.' },
  { q: 'Quanto tempo demora para liberar?', a: 'Pix e cartão liberam em poucos minutos. A área do cliente se atualiza sozinha quando o pagamento cai.' },
  { q: 'Meus dados de pagamento ficam guardados?', a: 'Não. O pagamento é feito na página do ASAAS, instituição de pagamento autorizada pelo Banco Central. Os dados do cartão nunca passam pelo nosso site, e não guardamos cartão, CPF nem dados bancários: só o registro de que o pedido foi pago.' },
]
