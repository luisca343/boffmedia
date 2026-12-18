import blue from "../src-tauri/icons/dev.png?inline"
import orange from "../src-tauri/icons/128x128.png?inline"

// A packaged dev profile and a live prod preview must both follow the profile.
export const markUrl = import.meta.env.VITE_DEV_BRAND ? blue : orange
