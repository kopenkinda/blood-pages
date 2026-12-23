export { cn } from "cn"

/** How long ago `t` was, short: "just now", "5 min ago", "3 h ago", "12 days ago". */
export const ago = (t: number) => {
  const minutes = Math.max(0, Math.round((Date.now() - t) / 60_000))
  return minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`
}
