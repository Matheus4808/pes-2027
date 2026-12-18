import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Anti-clickjacking: o site não pode rodar dentro de iframe de outro domínio.
if (window.top !== window.self) {
  try { window.top!.location.href = window.self.location.href } catch { document.documentElement.innerHTML = '' }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
