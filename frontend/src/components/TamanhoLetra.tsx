import { api, TAMANHOS, type Usuario } from '../api'

const botao = 'min-h-[2.75rem] min-w-[3.4375rem] cursor-pointer rounded-[10px] border-2 border-menu-txt px-3 font-bold disabled:cursor-default disabled:opacity-40'

export default function TamanhoLetra({ usuario, aoMudar }: { usuario: Usuario; aoMudar: (u: Usuario) => void }) {
  const atual = TAMANHOS.indexOf(usuario.tamanhoLetra)

  function mudar(passo: number) {
    const tamanhoLetra = TAMANHOS[atual + passo]
    // muda na hora; se não gravar, volta ao que estava
    aoMudar({ ...usuario, tamanhoLetra })
    api('/auth/preferencias', 'PATCH', { tamanhoLetra }).catch(() => aoMudar(usuario))
  }

  return (
    <div role="group" aria-label="Tamanho da letra" className="flex items-center gap-2 px-3">
      <span className="mr-auto">Letra</span>
      <button type="button" className={botao} aria-label="Diminuir letra" disabled={atual <= 0} onClick={() => mudar(-1)}>A−</button>
      <button type="button" className={botao} aria-label="Aumentar letra" disabled={atual >= TAMANHOS.length - 1} onClick={() => mudar(1)}>A+</button>
    </div>
  )
}
