// Core
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

// User interface
import { App } from './App'

// Misc
import '@fontsource/luckiest-guy'
import '@fontsource-variable/nunito'
import './index.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Board Game Bingo could not find its #root element')
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
