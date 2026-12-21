import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { StudioProvider } from './lib/StudioContext'
import { ThemeProvider } from './lib/ThemeContext'
import { initInstall } from './lib/install'
import { applyTheme, getSavedTheme } from './lib/theme'
import './index.css'

initInstall() // ดักปุ่มติดตั้งแอปไว้ก่อน render

// ใส่ธีมก่อน render เพื่อไม่ให้สีกระพริบ
applyTheme(getSavedTheme())

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <StudioProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StudioProvider>
    </ThemeProvider>
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
