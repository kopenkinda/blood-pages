import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import App from "./App.tsx"

// After a deploy, an open page may ask for code by its old name, which is gone. Reloading gets the new build.
addEventListener("vite:preloadError", () => location.reload())

// Light or dark, as the device is set.
const dark = matchMedia("(prefers-color-scheme: dark)")
const follow = () => document.documentElement.classList.toggle("dark", dark.matches)
follow()
dark.addEventListener("change", follow)

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
