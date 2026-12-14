import { useEffect, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { api, type Usuario } from './api'
import Entrar from './pages/Entrar'
import TrocarSenha from './pages/TrocarSenha'
import Unidades from './pages/Unidades'
import Usuarios from './pages/Usuarios'

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null>()

  useEffect(() => {
    api<Usuario>('/auth/eu').then(setUsuario).catch(() => setUsuario(null))
  }, [])

  if (usuario === undefined) return <p className="p-6">Carregando…</p>
  if (!usuario) return <Entrar aoEntrar={setUsuario} />
  if (usuario.trocarSenha) return <TrocarSenha aoTrocar={setUsuario} />

  const sair = () => api('/auth/sair', 'POST').then(() => setUsuario(null))

  return (
    <>
      <header className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-white px-4 py-3">
        <strong>Ouvidoria SUS</strong>
        {usuario.perfil === 'administrador' && (
          <nav className="flex gap-3 text-sm">
            <Link to="/usuarios">Usuários</Link>
            <Link to="/unidades">Unidades</Link>
          </nav>
        )}
        <span className="ml-auto text-sm">{usuario.nome}</span>
        <button className="botao-leve" onClick={sair}>Sair</button>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Routes>
          {usuario.perfil === 'administrador' && <Route path="/usuarios" element={<Usuarios eu={usuario} />} />}
          {usuario.perfil === 'administrador' && <Route path="/unidades" element={<Unidades />} />}
          <Route path="*" element={<p>Os registros entram na próxima fase.</p>} />
        </Routes>
      </main>
    </>
  )
}
