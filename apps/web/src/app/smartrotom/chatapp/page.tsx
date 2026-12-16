import { Suspense } from "react";
import { ChatApp } from "./_components/ChatApp";
import { ConvSkeleton, InboxSkeleton } from "./_components/states";

/** Thin entry: the app reads `?chat=` (useSearchParams), so it sits inside a Suspense boundary. */
export default function ChatAppPage() {
  return (
    <Suspense
      fallback={
        <div className="ca" data-skin="clasico" data-pane="list">
          <aside className="inbox">
            <InboxSkeleton />
          </aside>
          <main className="conv">
            <ConvSkeleton />
          </main>
        </div>
      }
    >
      <ChatApp />
    </Suspense>
  );
}
