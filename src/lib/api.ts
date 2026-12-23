// What the server answers (server/src/api.blood). Nothing checks these against it, so change both together.

/** A page as lists show it: its latest revision's title, and whether it asks visitors for a password. */
export interface PageInfo {
  slug: string
  title: string
  protected: boolean
  /** How many revisions it has. The latest's number is the same. */
  revisions: number
  createdAt: number
  updatedAt: number
}

/** One published version of a page. `by` is the agent that published it, `note` what it said changed. */
export interface Revision {
  number: number
  title: string
  note: string
  by: string
  createdAt: number
}

/** One thing an agent can be allowed to do, as the consent screen and the Agents panel show it. */
export interface ToolInfo {
  name: string
  title: string
  description: string
  readOnly: boolean
  destructive: boolean
  /** Ticked by default for a new agent. */
  suggested: boolean
}

/** Something that reaches the MCP server: an app that connected through OAuth, or a token made by hand for a script. */
export interface Agent {
  id: string
  name: string
  kind: "oauth" | "token"
  /** For an OAuth agent, the host it sends the browser back to, such as "claude.ai". */
  host: string | null
  createdAt: number
  lastUsedAt: number | null
  tools: readonly string[]
}

/** What arrived at /connect from the agent's app: the OAuth authorization request, passed through untouched. */
export interface ConnectParams {
  client_id: string
  redirect_uri: string
  response_type: string
  code_challenge: string
  code_challenge_method?: string
  state?: string
  scope?: string
  resource?: string
}

export interface ConnectRequest {
  name: string
  host: string
  tools: readonly ToolInfo[]
  /** What this app was allowed when it connected before, or null the first time. */
  allowed: readonly string[] | null
}

/** The server wants the access key: it runs with ACCESS_KEY set and this browser has not given it yet, or no longer. */
export class Locked extends Error {}

/** Sent on window whenever the server answers 401, so App.tsx can ask to unlock wherever it happened. */
export const LOCKED = "pages:locked"

/** One request to the API. A 401 throws Locked (and shows the unlock screen); another failure throws the server's message. */
export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  })
  if (res.status === 401) {
    dispatchEvent(new Event(LOCKED))
    throw new Locked()
  }
  if (!res.ok) {
    const problem = (await res.json().catch(() => null)) as { message?: string } | null
    throw new Error(problem?.message ?? `The server answered ${res.status}`)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

export const api = {
  login: (key: string) => call<void>("POST", "/api/login", { key }),

  pages: () => call<PageInfo[]>("GET", "/api/pages"),
  page: (slug: string) => call<{ page: PageInfo; revisions: Revision[] }>("GET", `/api/pages/${slug}`),
  /** A password protects the page and every revision; null makes it public. */
  setPassword: (slug: string, password: string | null) => call<PageInfo>("PUT", `/api/pages/${slug}/password`, { password }),
  removePage: (slug: string) => call<void>("DELETE", `/api/pages/${slug}`),

  // Agents: what reaches the MCP server, and which tools each one may use.
  agents: () => call<{ address: string; tools: ToolInfo[]; agents: Agent[] }>("GET", "/api/agents"),
  /** A token for a script that cannot sign in. The answer is the only time the token is seen. */
  mintToken: (name: string, tools: readonly string[]) => call<{ agent: Agent; token: string }>("POST", "/api/agents", { name, tools }),
  changeAgent: (id: string, change: { name?: string; tools?: readonly string[] }) => call<Agent>("PATCH", `/api/agents/${id}`, change),
  removeAgent: (id: string) => call<void>("DELETE", `/api/agents/${id}`),
  /** The OAuth request on /connect, passed on as it arrived (`search` is location.search). */
  connectRequest: (search: string) => call<ConnectRequest>("GET", `/api/agents/connect${search}`),
  /** The answer to it, and where to send the browser next. */
  decide: (params: ConnectParams, approve: boolean, tools: readonly string[]) => call<{ redirect: string }>("POST", "/api/agents/connect", { params, approve, tools }),
}
