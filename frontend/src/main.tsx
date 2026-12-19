import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import App from './App'
import './index.css'
import { carregarTema } from './tema'

// Roteador de dados: necessário para avisar antes de sair com texto não salvo.
const roteador = createBrowserRouter([{ path: '*', element: <App /> }])

carregarTema()
createRoot(document.getElementById('root')!).render(<RouterProvider router={roteador} />)
