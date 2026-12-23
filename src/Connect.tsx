import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { api, type ConnectParams, type ConnectRequest } from "@/lib/api"
import { ToolPicker } from "./tools"

const PARAMS = ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"] as const

/**
 * The OAuth consent screen at /connect. An agent's app sends the browser here to ask for access; the
 * user picks its tools, and the browser goes back to the app with a code or with a refusal. A request
 * the server rejects is shown and goes nowhere, since its return address may not be the app's own.
 */
export function Connect() {
  const [request, setRequest] = useState<ConnectRequest | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    api.connectRequest(location.search).then(
      (r) => {
        setRequest(r)
        // What it had before when it connects again, else the suggested ones.
        setChosen(r.tools.filter((t) => (r.allowed ? r.allowed.includes(t.name) : t.suggested)).map((t) => t.name))
      },
      (e: Error) => setProblem(e.message),
    )
  }, [])

  const answer = (approve: boolean) => {
    const query = new URLSearchParams(location.search)
    const params = Object.fromEntries(PARAMS.flatMap((k) => (query.has(k) ? [[k, query.get(k)]] : []))) as unknown as ConnectParams
    setLeaving(true)
    api.decide(params, approve, chosen).then(
      ({ redirect }) => location.assign(redirect),
      (e: Error) => (setLeaving(false), setProblem(e.message)),
    )
  }

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center p-4 py-8 text-sm">
      {problem ? (
        <Card>
          <CardHeader>
            <CardTitle>This request cannot go on</CardTitle>
            <CardDescription>{problem}</CardDescription>
          </CardHeader>
        </Card>
      ) : !request ? (
        <p className="text-muted-foreground" role="status">
          Loading
        </p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Connect {request.name} to pages?</CardTitle>
            <CardDescription>
              It asks from <span className="font-medium text-foreground">{request.host}</span>. It gets only the tools you tick, and you can change them any time under Agents.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <ToolPicker control="checkbox" tools={request.tools} value={chosen} onChange={setChosen} />
            </FieldGroup>
          </CardContent>
          <CardFooter className="gap-2">
            <Button variant="outline" className="flex-1" disabled={leaving} onClick={() => answer(false)}>
              Deny
            </Button>
            <Button className="flex-1" disabled={leaving} onClick={() => answer(true)}>
              Allow
            </Button>
          </CardFooter>
        </Card>
      )}
    </main>
  )
}
