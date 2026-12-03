import type { Metadata } from "next";
import { env } from "@/config/env";
import { GlobalProviders } from "../GlobalProviders";
import { BackToTop } from "@/components/ui/BackToTop";
import { CommandPaletteProvider } from "./_components/palette/CommandPalette";

import '../globals.css'
import { Navbar } from "@/components/boffmedia/ui/navigation/Navbar";
import { Footer } from "@/components/boffmedia/ui/layout/Footer";
import { ToastStack } from "@boffmedia/ui"
import { ToolAccessProvider } from "@/components/boffmedia/ui/tools/ToolAccessProvider";
import { getToolAccessMap } from "@/services/api/boffmedia/toolAccessService";

export const metadata: Metadata = {
  title: env.NODE_ENV === 'production' ? "BoffMedia" : "FicusLab",
  description: env.NODE_ENV === 'production' ? "BoffMedia" : "FicusLab"
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Seeds the access map into the first HTML so a disabled tool never flashes.
  const access = await getToolAccessMap();
  return (
    <GlobalProviders>
      <ToolAccessProvider initialAccess={access}>
      <CommandPaletteProvider>
        {/* v3 base heading styles (tailwind.config.ts) are scoped here for the
            whole group now that every route is v3. `display:contents` keeps the
            body flex layout intact while the descendant selectors still match. */}
        <div data-ds="boffmedia" className="contents">
          <ToastStack />
          <Navbar />
          <section className="no-scrollbar flex-1 min-h-0 bg-base">
              <section className="flex-1 min-h-0 [&>*]:min-h-[calc(100vh_-_22rem)]">
                {children}
              </section>
              <Footer />
          </section>
          <BackToTop />
        </div>
      </CommandPaletteProvider>
      </ToolAccessProvider>
    </GlobalProviders>
  );
}
