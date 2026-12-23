import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// The API, the pages themselves, the agent endpoint and its OAuth are the Blood server in server/ (pnpm dev:server).
const server = "http://localhost:8793"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5183, proxy: { "/api": server, "/p/": server, "/mcp": server, "/upload/": server, "/oauth": server, "/.well-known": server } },
  resolve: { alias: { "@": resolve(import.meta.dirname, "./src") } },
})
