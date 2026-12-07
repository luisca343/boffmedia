import { Suspense } from "react"
import { CategoriesView } from "./_components/CategoriesView"

export default function MewtwitchCategoriesPage() {
  return (
    <Suspense fallback={null}>
      <CategoriesView />
    </Suspense>
  )
}
