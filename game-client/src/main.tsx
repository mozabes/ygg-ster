import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@mozabes/ygg-ui/styles'
import './theme.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
