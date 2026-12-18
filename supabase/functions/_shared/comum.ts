// Utilitários compartilhados pelas Edge Functions (Deno).
// Segredos vêm só de Deno.env (supabase secrets set). Nada aqui vai para o navegador.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4'

export const env = (nome: string, padrao?: string): string => {
  const v = Deno.env.get(nome) ?? padrao
  if (v === undefined || v === '') throw new Error(`configuração ausente: ${nome}`)
  return v
}

// ------------------------------------------------------------------ cliente admin (service_role)
let _admin: SupabaseClient | null = null
export const admin = (): SupabaseClient => {
  if (!_admin) {
    _admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return _admin
}

// ------------------------------------------------------------------ CORS (só as origens do site)
const origens = () => env('SITE_ORIGINS', 'https://matheus4808.github.io').split(',').map((s) => s.trim()).filter(Boolean)

export const corsDe = (req: Request): Record<string, string> => {
  const origem = req.headers.get('origin') ?? ''
  const h: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
  if (origens().includes(origem)) h['Access-Control-Allow-Origin'] = origem
  return h
}

const SEGURANCA = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}

export const json = (corpo: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...SEGURANCA, ...extra } })

/** Erro para o cliente: mensagem genérica e curta. O detalhe fica só no log do servidor. */
export const falha = (msg: string, status: number, extra: Record<string, string> = {}) => json({ erro: msg }, status, extra)

/** Lê JSON com limite de tamanho (evita corpo gigante). */
export const lerJson = async <T>(req: Request, max = 8_192): Promise<T | null> => {
  const ct = req.headers.get('content-type') ?? ''
  if (!ct.toLowerCase().startsWith('application/json')) return null
  const txt = await req.text()
  if (txt.length > max) return null
  try { return JSON.parse(txt) as T } catch { return null }
}

// ------------------------------------------------------------------ cripto
const enc = new TextEncoder()
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export const hmacHex = async (segredo: string, dado: string) => {
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(dado)))
}

/** Comparação em tempo constante (não vaza, pelo tempo, quantos caracteres bateram). */
export const iguaisSeguro = (a: string, b: string) => {
  const x = enc.encode(a), y = enc.encode(b)
  let d = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return d === 0
}

// Número de série: 25 caracteres base32 Crockford (sem I, L, O, U), 125 bits aleatórios.
const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const gerarSerial = () => {
  const b = crypto.getRandomValues(new Uint8Array(25))
  const c = [...b].map((x) => ALFABETO[x & 31]).join('')
  return c.match(/.{5}/g)!.join('-')
}
export const SERIAL_RE = /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){4}$/

export const ipDe = (req: Request) =>
  (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'desconhecido').trim()

// ------------------------------------------------------------------ ASAAS
export const asaas = async (caminho: string, init: RequestInit = {}) => {
  const r = await fetch(env('ASAAS_API_URL', 'https://api.asaas.com/v3') + caminho, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'pes2027-revolution',
      access_token: env('ASAAS_API_KEY'),
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  })
  const corpo = await r.json().catch(() => ({}))
  if (!r.ok) {
    // não loga o corpo enviado (pode ter CPF); só o erro devolvido pelo ASAAS
    console.error('asaas', caminho.replace(/\/[a-z]+_[A-Za-z0-9]+/g, '/:id'), r.status, JSON.stringify((corpo as Record<string, unknown>).errors ?? '').slice(0, 300))
    throw new Error(`asaas ${r.status}`)
  }
  return corpo as Record<string, unknown>
}

// ------------------------------------------------------------------ CPF / CNPJ (dígitos verificadores)
export const cpfCnpjValido = (v: string) => {
  const d = v.replace(/\D/g, '')
  if (/^(\d)\1+$/.test(d)) return false
  const dv = (base: string, pesos: number[]) => {
    const s = [...base].reduce((acc, n, i) => acc + Number(n) * pesos[i], 0) % 11
    return s < 2 ? 0 : 11 - s
  }
  if (d.length === 11) {
    return dv(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]) === +d[9] && dv(d.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) === +d[10]
  }
  if (d.length === 14) {
    return dv(d.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === +d[12] && dv(d.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === +d[13]
  }
  return false
}

/** Data de hoje + n dias, no fuso de Brasília, formato AAAA-MM-DD (o ASAAS usa data local). */
export const dataBR = (dias: number) => {
  const t = new Date(Date.now() + dias * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(t)
}
