import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './team.css'

if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.DexaNative) void navigator.serviceWorker.register('./sw.js').catch(() => undefined)

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
