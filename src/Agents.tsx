import { useEffect, useState, type FormEvent } from "react"
import { ChevronRight, Plus } from "lucide-react"
import { toast } from "sonner"
import { CopyField } from "@/components/copy-field"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { api, type Agent, type ToolInfo } from "@/lib/api"
import { ago } from "@/lib/utils"
import { ToolPicker } from "./tools"

type State = { address: string; tools: ToolInfo[]; agents: Agent[] }

/** Where it connects from and how recently, short for the list or in full. */
const about = (a: Agent, full = false) =>
  [
    a.kind === "token" ? "Token" : (a.host ?? "Signed in"),
    full && `${a.kind === "token" ? "made" : "connected"} ${ago(a.createdAt)}`,
    a.lastUsedAt ? `used ${ago(a.lastUsedAt)}` : "not used yet",
  ]
    .filter(Boolean)
    .join(", ")

/** The agents that reach the MCP server, what each may do, and how to connect another. */
export function Agents() {
  const [state, setState] = useState<State | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [minting, setMinting] = useState(false)
  const load = () => api.agents().then(setState, (e: Error) => toast.error(e.message))
  useEffect(() => void load(), [])
  if (!state) return null

  const put = (agent: Agent) => setState({ ...state, agents: state.agents.map((a) => (a.id === agent.id ? agent : a)) })
  // Shown at once, then whatever the server kept. On a failure the list is read again, so it never shows a change that was not saved.
  const change = (agent: Agent, patch: { name?: string; tools?: string[] }) => {
    put({ ...agent, ...patch })
    api.changeAgent(agent.id, patch).then(put, (e: Error) => (toast.error(`Not saved: ${e.message}`), load()))
  }
  const remove = (agent: Agent) => {
    setOpen(null)
    setState({ ...state, agents: state.agents.filter((a) => a.id !== agent.id) })
    api.removeAgent(agent.id).then(() => toast.success(`${agent.name} is disconnected`), (e: Error) => (toast.error(e.message), load()))
  }
  const current = state.agents.find((a) => a.id === open)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agents</CardTitle>
        <CardDescription>AI apps that publish pages here for you. Each one gets only the tools you allow.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {state.agents.length > 0 ? (
          <ul className="-mx-2 -my-1 flex flex-col">
            {state.agents.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setOpen(a.id)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{a.name}</span>
                    <span className="truncate text-muted-foreground">{about(a)}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {a.tools.length} of {state.tools.length} tools
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No agent is connected yet.</p>
        )}
        <Separator />
        <div className="flex flex-col gap-2">
          <span className="font-medium">Connect an agent</span>
          <p className="text-muted-foreground">In the agent's app, add this address as a remote MCP server (in Claude, a custom connector). The app then sends you here to unlock and choose what it may do.</p>
          <CopyField label="Address for agents" value={state.address} />
        </div>
        <div className="flex flex-col items-start gap-2">
          <p className="text-muted-foreground">For a script that cannot sign in, make a token instead.</p>
          <Button variant="outline" onClick={() => setMinting(true)}>
            <Plus data-icon="inline-start" />
            New token
          </Button>
        </div>
      </CardContent>

      <Dialog open={!!current} onOpenChange={(o) => !o && setOpen(null)}>
        {current && <AgentDetails key={current.id} agent={current} tools={state.tools} onChange={(patch) => change(current, patch)} onRemove={() => remove(current)} />}
      </Dialog>
      <Dialog open={minting} onOpenChange={setMinting}>
        {minting && <NewToken tools={state.tools} address={state.address} onMade={(agent) => setState({ ...state, agents: [...state.agents, agent] })} />}
      </Dialog>
    </Card>
  )
}

/** One agent: its name, its tools (saved with each switch), and disconnecting it. */
function AgentDetails({ agent, tools, onChange, onRemove }: { agent: Agent; tools: readonly ToolInfo[]; onChange: (patch: { name?: string; tools?: string[] }) => void; onRemove: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const rename = (name: string) => name.trim() && name.trim() !== agent.name && onChange({ name: name.trim() })
  return (
    <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{agent.name}</DialogTitle>
        <DialogDescription>{about(agent, true)}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="agent-name">Name</FieldLabel>
          <Input id="agent-name" defaultValue={agent.name} onBlur={(e) => rename(e.currentTarget.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        </Field>
        <ToolPicker control="switch" tools={tools} value={agent.tools} onChange={(next) => onChange({ tools: next })} />
        <FieldDescription>Each change counts at once: the agent sees it with its next message.</FieldDescription>
      </FieldGroup>
      {confirming && <p>Disconnect {agent.name}? {agent.kind === "token" ? "Its token stops working for good." : "It can connect again later, from its app."}</p>}
      <DialogFooter>
        {confirming ? (
          <>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button variant="destructive" onClick={onRemove}>
              Disconnect
            </Button>
          </>
        ) : (
          <Button variant="destructive" onClick={() => setConfirming(true)}>
            Disconnect
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  )
}

/** A token for a script: a name and tools, then the token, shown this one time. */
function NewToken({ tools, address, onMade }: { tools: readonly ToolInfo[]; address: string; onMade: (agent: Agent) => void }) {
  const [chosen, setChosen] = useState(() => tools.filter((t) => t.suggested).map((t) => t.name))
  const [made, setMade] = useState<{ name: string; token: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get("name")).trim()
    setBusy(true)
    api
      .mintToken(name, chosen)
      .then(({ agent, token }) => (onMade(agent), setMade({ name: agent.name, token })), (e: Error) => toast.error(e.message))
      .finally(() => setBusy(false))
  }
  if (made)
    return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>A token for {made.name}</DialogTitle>
          <DialogDescription>Copy it now. It is not shown again.</DialogDescription>
        </DialogHeader>
        <CopyField label="Token" value={made.token} />
        <p className="text-muted-foreground">The script sends it as a Bearer token (Authorization: Bearer ...) to the MCP server at this address:</p>
        <CopyField label="Address for agents" value={address} />
        <DialogFooter>
          <DialogClose render={<Button />}>Done</DialogClose>
        </DialogFooter>
      </DialogContent>
    )
  return (
    <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
      <form onSubmit={submit} className="contents">
        <DialogHeader>
          <DialogTitle>New token</DialogTitle>
          <DialogDescription>For a script or an app that cannot sign in. It gets only the tools you tick.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="token-name">Name</FieldLabel>
            <Input id="token-name" name="name" required placeholder="Report script" autoComplete="off" />
          </Field>
          <ToolPicker control="checkbox" tools={tools} value={chosen} onChange={setChosen} />
        </FieldGroup>
        <DialogFooter>
          <Button type="submit" disabled={busy}>
            Make the token
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
