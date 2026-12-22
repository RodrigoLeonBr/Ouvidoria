import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { api, type Usuario } from './api'
import Acessos from './pages/Acessos'
import Orientacoes from './pages/Orientacoes'
import ProtecaoTela from './components/ProtecaoTela'
import Termo from './pages/Termo'
import Registro from './pages/Registro'
import Registros from './pages/Registros'
import { telaComAlteracao } from './naoSalvo'
import Aparencia from './pages/Aparencia'
import Entrar from './pages/Entrar'
import Inicio from './pages/Inicio'
import Painel from './pages/Painel'
import TamanhoLetra from './components/TamanhoLetra'
import TrocarSenha from './pages/TrocarSenha'
import Unidades from './pages/Unidades'
import Usuarios from './pages/Usuarios'

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null>()
  const [coberta, setCoberta] = useState(false)

  useEffect(() => {
    api<Usuario>('/auth/eu').then(setUsuario).catch(() => setUsuario(null))
  }, [])

  // o termo venceu com a pessoa já dentro: relê a conta e cai na tela do termo
  useEffect(() => {
    const reler = () => api<Usuario>('/auth/eu').then(setUsuario).catch(() => {})
    window.addEventListener('termo-pendente', reler)
    return () => window.removeEventListener('termo-pendente', reler)
  }, [])

  // Letra, campos e espaços são em rem: mudar a raiz aumenta a tela toda por igual.
  useEffect(() => { document.documentElement.style.fontSize = `${usuario?.tamanhoLetra ?? 100}%` }, [usuario?.tamanhoLetra])

  if (usuario === undefined) return <p className="p-6">Carregando…</p>
  if (!usuario) return <Entrar aoEntrar={setUsuario} />
  if (usuario.termoPendente) return <Termo aoAceitar={() => api<Usuario>('/auth/eu').then(setUsuario)} />
  if (usuario.trocarSenha) return <TrocarSenha aoTrocar={setUsuario} />

  const sair = () => {
    if (telaComAlteracao() && !window.confirm('Você ainda não salvou. Sair e perder o que digitou?')) return
    // recarrega a página: nada da sessão anterior fica na memória
    api('/auth/sair', 'POST').then(() => window.location.replace('/'))
  }

  const item = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[3.4375rem] items-center rounded-[10px] px-4 no-underline max-[860px]:flex-auto max-[860px]:justify-center ${isActive ? 'bg-ativo font-bold text-ativo-txt' : 'text-menu-txt'}`

  return (
    <>
    <div className="flex min-h-screen flex-wrap" inert={coberta}>
      <nav aria-label="Menu principal" className="flex flex-[1_0_15.625rem] flex-col gap-2 bg-menu p-4 text-menu-txt max-[860px]:basis-full max-[860px]:flex-row max-[860px]:flex-wrap max-[860px]:items-center max-[860px]:p-3 print:hidden">
        <strong className="px-3 pb-4 text-2xl max-[860px]:basis-full max-[860px]:pb-1">Ouvidoria SUS</strong>
        <NavLink to="/inicio" className={item}>Início</NavLink>
        <NavLink to="/registros" className={item}>Registros</NavLink>
        <NavLink to="/painel" className={item}>Painel</NavLink>
        <NavLink to="/orientacoes" className={item}>Orientações</NavLink>
        {usuario.perfil === 'administrador' && <NavLink to="/usuarios" className={item}>Usuários</NavLink>}
        {usuario.perfil === 'administrador' && <NavLink to="/unidades" className={item}>Unidades</NavLink>}
        {usuario.perfil === 'administrador' && <NavLink to="/aparencia" className={item}>Aparência</NavLink>}
        {usuario.perfil === 'administrador' && <NavLink to="/acessos" className={item}>Acessos</NavLink>}
        <NavLink to="/trocar-senha" className={item}>Trocar senha</NavLink>
        <span className="mt-8 border-t border-borda px-3 pt-4 max-[860px]:hidden">{usuario.nome}</span>
        <TamanhoLetra usuario={usuario} aoMudar={setUsuario} />
        <button className="min-h-[3.4375rem] cursor-pointer rounded-[10px] border-2 border-menu-txt max-[860px]:flex-auto" onClick={() => setCoberta(true)}>Ocultar tela</button>
        <button className="min-h-[3.4375rem] cursor-pointer rounded-[10px] border-2 border-menu-txt max-[860px]:flex-auto" onClick={sair}>Sair</button>
      </nav>
      <main className="min-w-0 flex-[999_1_560px] p-10 max-[860px]:p-4">
        <Routes>
          {usuario.perfil === 'administrador' && <Route path="/usuarios" element={<Usuarios eu={usuario} />} />}
          {usuario.perfil === 'administrador' && <Route path="/unidades" element={<Unidades />} />}
          {usuario.perfil === 'administrador' && <Route path="/aparencia" element={<Aparencia />} />}
          {usuario.perfil === 'administrador' && <Route path="/acessos" element={<Acessos />} />}
          <Route path="/orientacoes" element={<Orientacoes />} />
          <Route path="/inicio" element={<Inicio usuario={usuario} />} />
          <Route path="/painel" element={<Painel />} />
          <Route path="/trocar-senha" element={<TrocarSenha aoTrocar={setUsuario} voluntaria />} />
          <Route path="/registros" element={<Registros />} />
          <Route path="/registros/novo" element={<Registro />} />
          <Route path="/registros/:id" element={<Registro />} />
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Routes>
      </main>
    </div>
    <ProtecaoTela coberta={coberta} aoMudar={setCoberta} />
    </>
  )
}
