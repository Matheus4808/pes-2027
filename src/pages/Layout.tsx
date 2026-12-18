import type { ReactNode } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { Logo } from '../components/ui'
import { irPara } from '../lib/rota'

/** Moldura das páginas de conta: topo simples, fundo da marca, conteúdo centralizado. */
export function LayoutConta({ children, largo = false }: { children: ReactNode; largo?: boolean }) {
  return (
    <div className="conta-pg">
      <header className="conta-top">
        <Logo size="sm" onClick={() => irPara('/')} />
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => irPara('/')}>
          <ArrowLeft size={15} aria-hidden="true" /> Voltar ao site
        </button>
      </header>
      <main id="conteudo" className={`conta-main${largo ? ' conta-main--largo' : ''}`}>{children}</main>
      <footer className="conta-rodape">
        <ShieldCheck size={14} aria-hidden="true" /> Conexão protegida. Pagamentos processados pelo ASAAS: dados de pagamento nunca passam pelo nosso site nem ficam guardados.
      </footer>
    </div>
  )
}

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'erro' | 'ok'; children: ReactNode }) {
  return <p className={`aviso aviso--${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>{children}</p>
}
