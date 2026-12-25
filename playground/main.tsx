/// <reference types="vite/client" />
// The entry of the playground.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app'
import './playground.css'

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
