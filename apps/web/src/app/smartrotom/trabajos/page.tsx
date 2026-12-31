import { CatalogScope } from "@/i18n/CatalogScope"
import GarajeLayoutClient from "../garaje/layout-client"
import { Movilidad } from "@/components/smartrotom/movilidad/Movilidad"

export default function Page() {
  return (
    <CatalogScope prefix="/smartrotom/trabajos">
      <GarajeLayoutClient>
        <Movilidad app="trabajos" />
      </GarajeLayoutClient>
    </CatalogScope>
  )
}
