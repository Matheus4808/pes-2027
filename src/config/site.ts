/**
 * Configuração comercial do site.
 * Tudo que é link, preço ou canal fica aqui: preencha e o site se ajusta sozinho.
 * Valores vazios escondem o item (ou trocam o botão por "lista de espera").
 * Os valores vêm do .env (local, fora do git) ou das Variables do GitHub Actions no deploy.
 * Atenção: tudo que é VITE_* fica público no JavaScript do site. Nunca coloque segredos aqui.
 */
const env = import.meta.env

export const site = {
  name: 'PES 2027 Revolution',
  edition: 'Edição Revolution',

  /**
   * Fase de venda. true = pré-venda (selo, textos e roadmap de pré-venda).
   * Quando a venda for liberada, troque para false: os textos passam a falar em "venda liberada".
   * A compra é sempre na área do cliente (login + cobrança ASAAS via Edge Function).
   */
  presale: true,
  /** Tamanho do patch baixado pelo launcher depois da compra. */
  patchSize: '≈ 170 a 210 GB',
  /** Preço exibido, ex.: 'R$ 49,90'. Vazio = "Preço a anunciar". */
  price: env.VITE_PRICE || 'R$ 99,90',
  /** Preço "de", ex.: 'R$ 79,90' (opcional, aparece riscado). */
  priceFrom: env.VITE_PRICE_FROM || 'R$ 119,90',

  /**
   * Endpoint que recebe o formulário de lista/contato (POST JSON).
   * Ex.: Supabase Edge Function, Formspree, Make/Zapier webhook.
   */
  leadEndpoint: env.VITE_LEAD_ENDPOINT ?? '',
  /** E-mail de contato. Usado como alternativa (mailto) quando não há endpoint. */
  contactEmail: env.VITE_CONTACT_EMAIL ?? '',

  social: {
    discord: env.VITE_DISCORD_URL ?? '',
    youtube: env.VITE_YOUTUBE_URL ?? '',
    instagram: env.VITE_INSTAGRAM_URL ?? '',
    tiktok: env.VITE_TIKTOK_URL ?? '',
  },
} as const

export type SocialKey = keyof typeof site.social
