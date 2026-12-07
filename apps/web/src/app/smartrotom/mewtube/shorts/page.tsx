import { Suspense } from "react";
import { ShortsView } from "./_components/ShortsView";

/** Cortos (D-52): `?src=all|server|following&v=<id>`. The view reads both from the URL. */
export default function ShortsPage() {
  return (
    <Suspense fallback={null}>
      <ShortsView />
    </Suspense>
  );
}
