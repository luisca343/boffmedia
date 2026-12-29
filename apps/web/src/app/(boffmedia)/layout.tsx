import type { Metadata } from "next";
import { env } from "@/config/env";
import { GlobalProviders } from "../GlobalProviders";
import { BackToTop } from "@/components/ui/BackToTop";
import { CommandPaletteProvider } from "./_components/palette/CommandPalette";

import '../globals.css'
import { Navbar } from "@/components/boffmedia/ui/navigation/Navbar";
import { Footer } from "@/components/boffmedia/ui/layout/Footer";
import { OutsideAdmin } from "@/components/boffmedia/ui/layout/OutsideAdmin";
import { ToastStack } from "@boffmedia/ui"
import { ToolAccessProvider } from "@/components/boffmedia/ui/tools/ToolAccessProvider";
import { getToolAccessMap } from "@/services/api/boffmedia/toolAccessService";

export const metadata: Metadata = {
  title: env.NODE_ENV === 'production' ? "BoffMedia" : "FicusLab",
  description: env.NODE_ENV === 'production' ? "BoffMedia" : "FicusLab"
};

/**
 * The navbar's toggle saves the choice under `theme`; this puts it back before
 * the first paint. It runs inline at the top of the Boffmedia body, so it only
 * ever touches Boffmedia pages (SmartRotom, Wingull and the clones have their
 * own theming) and nothing below it has painted yet. Dark stays the default:
 * no stored choice means no attribute, and `:root` already is the dark palette.
 */
const THEME_RESTORE = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`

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
          {/* xss-ok: THEME_RESTORE is a constant literal in this file; no user value reaches it. */}
          <script dangerouslySetInnerHTML={{ __html: THEME_RESTORE }} />
          <ToastStack />
          <Navbar />
          <section className="no-scrollbar flex-1 min-h-0 bg-base">
              <section className="flex-1 min-h-0 [&>*]:min-h-[calc(100vh_-_22rem)]">
                {children}
              </section>
              <OutsideAdmin><Footer /></OutsideAdmin>
          </section>
          <OutsideAdmin><BackToTop /></OutsideAdmin>
        </div>
      </CommandPaletteProvider>
      </ToolAccessProvider>
    </GlobalProviders>
  );
}
