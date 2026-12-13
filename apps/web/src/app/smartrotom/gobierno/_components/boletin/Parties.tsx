import { Head } from "./Head"

export interface Party {
  role: string
  name: string
  note?: string
  /** Pass for a known citizen: the name becomes a link to their record. Omit for an unknown one. */
  onOpen?: () => void
  /** False draws the dashed empty frame (a person not in the registry). */
  known?: boolean
}

/** The people in a case, two to a row: role, head, name and a one-line note. */
export function Parties({ items }: { items: Party[] }) {
  return (
    <div className="parties">
      {items.map((p) => {
        const known = p.known !== false
        return (
          <div key={`${p.role}-${p.name}`}>
            <span className="kick">{p.role}</span>
            <div className="who">
              <Head name={known ? p.name : null} size={40} />
              <span>
                {p.onOpen ? (
                  <button type="button" className="nm plink" onClick={p.onOpen}>
                    {p.name}
                  </button>
                ) : (
                  <span className="nm">{p.name}</span>
                )}
                {p.note && (
                  <>
                    <br />
                    <span className="nt">{p.note}</span>
                  </>
                )}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
