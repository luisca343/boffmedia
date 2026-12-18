import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { App } from "./App"
import "./i18n"
import "./index.css"
import "./tool-host"
import { revealWindow } from "./runtime"
import { markUrl } from "./brand"

const favicon = document.createElement("link")
favicon.rel = "icon"
favicon.href = markUrl
document.head.append(favicon)

// Importing "./i18n" for its side effect: it calls configureUi() at module load,
// wiring @boffmedia/ui's primitives to the launcher's message store. The launcher
// screens use the same store through useT("<namespace>"). Locale is applied from
// settings.locale by the launcher store once settings load.
//
// "./tool-host" is the same pattern for @boffmedia/tool-kit: it calls
// configureToolHost() (saveFile → the Rust streamed write, openUrl, storage,
// api). The launcher build omits the tool manifests and screens.

function renderApp() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  // The native window is created hidden until the renderer starts.
  requestAnimationFrame(() => {
    void revealWindow()
  })
}

if (import.meta.env.MODE === "launcher") {
  renderApp()
} else {
  void import("./register-tools").then(renderApp)
}
