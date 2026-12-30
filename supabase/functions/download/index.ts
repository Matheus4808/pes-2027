// POST /functions/v1/download   (chamado pelo LAUNCHER; deploy com --no-verify-jwt)
//
// { acao: "canal" }
//    -> devolve o canal.json do bucket (versão atual, notas, launcher). Não exige série.
// { acao: "links", serial, hwid, chaves: ["v/1.0.0/lite.tsv.gz", "packs/1.0.0-base-0000.7z", ...] }
//    -> confere a licença (mesma regra do /ativar: série ativa e presa a este PC) e devolve URLs
//       assinadas do R2, válidas por 6 h, só para chaves em "v/", "packs/" e "launcher/".
//
// { acao: "status", serial, hwid }
//    -> situação do plano desta série neste PC: { ok, ativa, vitalicia, acesso_ate, versao_max, versao_canal, renovar_url }.
//       Não ativa nada (só lê) e não devolve dado pessoal (nem e-mail, nem conta).
//
// Plano vencido: a série continua valendo, mas só para as versões publicadas ATÉ o vencimento
// (data de cada versão no changelog do canal.json). Pedidos de "v/<versão>/..." ou "packs/<versão>-..."
// mais novos que isso são recusados com resultado "vencido". O launcher em si (launcher/) é sempre liberado.
//
// O bucket (pes2027-release) é PRIVADO: sem este passo ninguém baixa nada.
// Segredos: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT, R2_BUCKET (+ HWID_PEPPER já existente).
import { AwsClient } from 'npm:aws4fetch@1.0.20'
import { admin, env, falha, hmacHex, ipDe, json, lerJson, SERIAL_RE } from '../_shared/comum.ts'

type Corpo = { acao?: unknown; serial?: unknown; hwid?: unknown; chaves?: unknown }

const VALIDADE_S = 6 * 3600
const MAX_CHAVES = 600
const CHAVE_RE = /^(v\/[0-9.]+\/[A-Za-z0-9_.-]+|packs\/[A-Za-z0-9_.-]+\.7z|launcher\/[A-Za-z0-9_.-]+)$/
const LIMITE_IP = 60   // pedidos por IP a cada 15 min (o launcher pede em lotes)
const RENOVAR_URL = 'https://pes2027.online/conta'
const VER_RE = /^(\d+)\.(\d+)\.(\d+)$/

type Canal = { versao: string; versoes: { versao: string; data: string }[] }
let _canal: { em: number; c: Canal } | null = null

/** compara "1.0.10" x "1.0.9" numericamente */
const cmpVer = (a: string, b: string) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return 0
}
/** data AAAA-MM-DD no fuso de Brasília */
const diaBR = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d)

let _r2: AwsClient | null = null
const r2 = () => (_r2 ??= new AwsClient({
  accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'), service: 's3', region: 'auto',
}))
const urlObjeto = (chave: string) =>
  `${env('R2_ENDPOINT').replace(/\/+$/, '')}/${env('R2_BUCKET')}/${chave.split('/').map(encodeURIComponent).join('/')}`

const assinar = async (chave: string) => {
  const u = new URL(urlObjeto(chave))
  u.searchParams.set('X-Amz-Expires', String(VALIDADE_S))
  const r = await r2().sign(new Request(u.toString(), { method: 'GET' }), { aws: { signQuery: true } })
  return r.url
}

/** canal.json do bucket (cache de 60 s): versão atual + data de publicação de cada versão (changelog). */
async function lerCanal(): Promise<{ bruto: string; c: Canal } | null> {
  const r = await r2().fetch(urlObjeto('canal.json'))
  if (!r.ok) return null
  const bruto = await r.text()
  const d = JSON.parse(bruto) as { versao?: unknown; changelog?: { versao?: unknown; data?: unknown }[] }
  const versoes = (Array.isArray(d.changelog) ? d.changelog : [])
    .map((v) => ({ versao: String(v.versao ?? ''), data: String(v.data ?? '') }))
    .filter((v) => VER_RE.test(v.versao) && /^\d{4}-\d{2}-\d{2}$/.test(v.data))
  const c = { versao: String(d.versao ?? ''), versoes }
  _canal = { em: Date.now(), c }
  return { bruto, c }
}
async function canal(): Promise<Canal | null> {
  if (_canal && Date.now() - _canal.em < 60_000) return _canal.c
  return (await lerCanal())?.c ?? null
}

/** Última versão que a licença pode baixar. null = todas (plano em dia ou sem vencimento). */
function versaoMaxima(c: Canal, acessoAte: string | null): string | null {
  if (!acessoAte || Date.parse(acessoAte) > Date.now()) return null
  const limite = diaBR(new Date(acessoAte))
  const ok = c.versoes.filter((v) => v.data <= limite).sort((a, b) => cmpVer(b.versao, a.versao))
  if (ok.length) return ok[0].versao
  // venceu antes da 1ª versão registrada: fica com a mais antiga (nunca sem jogo)
  const todas = [...c.versoes].sort((a, b) => cmpVer(a.versao, b.versao))
  return todas[0]?.versao ?? c.versao
}

/** versão de uma chave do bucket ("v/1.0.1/..." ou "packs/1.0.1-exe-0000.7z"); null = não versionada */
const versaoDaChave = (k: string) => (k.match(/^v\/(\d+\.\d+\.\d+)\//) ?? k.match(/^packs\/(\d+\.\d+\.\d+)-/))?.[1] ?? null

const dataBRtexto = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return falha('Método não permitido.', 405)
  const db = admin()
  try {
    const b = await lerJson<Corpo>(req, 64_000)
    const acao = typeof b?.acao === 'string' ? b.acao : ''

    if (acao === 'canal') {
      const r = await lerCanal()
      if (!r) return falha('Nenhuma versão publicada ainda.', 404)
      return new Response(r.bruto, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
    }
    if (acao !== 'links' && acao !== 'status') return falha('Pedido inválido.', 400)

    const ipHash = (await hmacHex(env('HWID_PEPPER'), 'ip:' + ipDe(req))).slice(0, 32)
    const desde15 = new Date(Date.now() - 15 * 60_000).toISOString()
    const { count: nIp } = await db.from('tentativas_ativacao').select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash).gte('criado_em', desde15)
    if ((nIp ?? 0) >= LIMITE_IP) return falha('Muitos pedidos. Aguarde alguns minutos.', 429, { 'Retry-After': '300' })

    const serial = typeof b?.serial === 'string' ? b.serial.trim().toUpperCase() : ''
    const hwid = typeof b?.hwid === 'string' ? b.hwid.trim().toLowerCase() : ''

    if (acao === 'status') {
      if (!SERIAL_RE.test(serial) || !/^[0-9a-f]{64}$/.test(hwid)) {
        await db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial: null, resultado: 'status_formato' })
        return falha('Número de série inválido.', 400)
      }
      const hwidHash = await hmacHex(env('HWID_PEPPER'), 'hwid:' + hwid)
      const { data: l, error: el } = await db.from('licencas').select('status, hwid_hash, acesso_ate').eq('serial', serial).maybeSingle()
      if (el) throw el
      const valida = l && l.status === 'ativa' && (l.hwid_hash === null || l.hwid_hash === hwidHash)
      await db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial, resultado: valida ? 'status_ok' : 'status_invalida' })
      if (!valida) return falha('Número de série inválido.', 403)
      const c = await canal()
      const max = c ? versaoMaxima(c, l.acesso_ate) : null
      return json({
        ok: true, vitalicia: l.acesso_ate === null,
        ativa: l.acesso_ate === null || Date.parse(l.acesso_ate) > Date.now(),
        acesso_ate: l.acesso_ate, versao_max: max ?? c?.versao ?? null, versao_canal: c?.versao ?? null, renovar_url: RENOVAR_URL,
      })
    }

    const chaves = Array.isArray(b?.chaves) ? b!.chaves.filter((c): c is string => typeof c === 'string') : []
    if (!SERIAL_RE.test(serial) || !/^[0-9a-f]{64}$/.test(hwid) || chaves.length === 0 || chaves.length > MAX_CHAVES
        || !chaves.every((c) => CHAVE_RE.test(c))) {
      await db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial: null, resultado: 'download_formato' })
      return falha('Pedido inválido.', 400)
    }

    const hwidHash = await hmacHex(env('HWID_PEPPER'), 'hwid:' + hwid)
    const { data: r, error } = await db.rpc('ativar_licenca', { p_serial: serial, p_hwid_hash: hwidHash })
    if (error) throw error
    await db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial, resultado: 'download_' + String(r) })
    if (r === 'outro_pc') return json({ ok: false, resultado: 'outro_pc', erro: 'Este número de série está ativado em outro PC.' }, 409)
    if (r !== 'ok' && r !== 'ativada') return falha('Número de série inválido.', 403)

    // plano vencido: só versões publicadas até o vencimento
    const { data: l, error: el } = await db.from('licencas').select('acesso_ate').eq('serial', serial).maybeSingle()
    if (el) throw el
    const c = await canal()
    const max = c ? versaoMaxima(c, l?.acesso_ate ?? null) : null
    if (max) {
      const fora = chaves.find((k) => { const v = versaoDaChave(k); return v !== null && cmpVer(v, max) > 0 })
      if (fora) {
        return json({ ok: false, resultado: 'vencido', versao_max: max, acesso_ate: l?.acesso_ate, renovar_url: RENOVAR_URL,
          erro: `Seu acesso às atualizações venceu em ${dataBRtexto(l!.acesso_ate!)}. Você continua jogando a versão ${max}. Renove em pes2027.online/conta para baixar as versões novas.` }, 402)
      }
    }

    const links: Record<string, string> = {}
    for (const c of chaves) links[c] = await assinar(c)
    return json({ ok: true, validade_s: VALIDADE_S, links })
  } catch (e) {
    console.error('download', e instanceof Error ? e.message : e)
    return falha('Servidor de download indisponível. Tente de novo em alguns minutos.', 503)
  }
})
