export type Secao = { titulo: string; itens: string[] }

// Só texto: nada de HTML vindo do servidor.
export default function Secoes({ secoes }: { secoes: Secao[] }) {
  return (
    <div className="flex flex-col gap-5">
      {secoes.map((s) => (
        <section key={s.titulo}>
          <h3 className="text-xl font-bold">{s.titulo}</h3>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-6">
            {s.itens.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}
