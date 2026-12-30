import { MotionConfig } from 'framer-motion'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Brasil, Exclusivo, Mensal, Novidades, Numeros, Planos, Realismo } from './components/Secoes'
import { Faq } from './components/Faq'
import { FinalCta, Footer, MobileCta } from './components/Footer'
import { Entrar } from './pages/Entrar'
import { Conta } from './pages/Conta'
import { NovaSenha } from './pages/NovaSenha'
import { useRota } from './lib/rota'
import './App.css'

export default function App() {
  const rota = useRota()
  if (rota === '/entrar') return <MotionConfig reducedMotion="user"><Entrar /></MotionConfig>
  if (rota === '/conta') return <MotionConfig reducedMotion="user"><Conta /></MotionConfig>
  if (rota === '/nova-senha') return <MotionConfig reducedMotion="user"><NovaSenha /></MotionConfig>
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#exclusivo">Pular para o conteúdo</a>
      <Header />
      <main>
        <Hero />
        <Numeros />
        <Exclusivo />
        <Realismo />
        <Brasil />
        <Novidades />
        <Mensal />
        <Planos />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      <MobileCta />
    </MotionConfig>
  )
}
