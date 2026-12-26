import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './theme.css'
import './app/ui.css'
import App from './app/App'

createRoot(document.getElementById('app')!).render(<App />)
