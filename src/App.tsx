import { useEffect, useState, type FormEvent } from "react"
import { RouterProvider } from "@tanstack/react-router"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Toaster } from "@/components/ui/sonner"
import { api, LOCKED } from "@/lib/api"
import { router } from "@/router"

/**
 * One origin, one unlock. The router starts at once: the first request that answers 401 covers the
 * page with the lock screen, and unlocking starts the screens afresh underneath, so each asks again for
 * what it was refused.
 */
export default function App() {
  const [locked, setLocked] = useState(false)
  const [unlocks, setUnlocks] = useState(0)
  useEffect(() => {
    const lock = () => setLocked(true)
    addEventListener(LOCKED, lock)
    return () => removeEventListener(LOCKED, lock)
  }, [])
  const unlocked = () => {
    setLocked(false)
    setUnlocks((n) => n + 1)
    void router.invalidate()
  }
  return (
    <>
      <div inert={locked}>
        <RouterProvider key={unlocks} router={router} />
      </div>
      {locked && (
        <div className="fixed inset-0 z-50 overflow-auto bg-background">
          <Unlock onDone={unlocked} />
        </div>
      )}
      <Toaster />
    </>
  )
}

/** Shown when the server runs with an access key this browser has not given yet. */
function Unlock({ onDone }: { onDone: () => void }) {
  const [wrong, setWrong] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    api.login(String(new FormData(event.currentTarget).get("key"))).then(onDone, () => setWrong(true))
  }
  return (
    <form onSubmit={submit} className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-lg font-semibold">pages</h1>
      <FieldGroup>
        <Field data-invalid={wrong || undefined}>
          <FieldLabel htmlFor="key">Access key</FieldLabel>
          <Input id="key" name="key" type="password" autoComplete="current-password" autoFocus aria-invalid={wrong || undefined} />
          <FieldDescription>{wrong ? "That is not the key." : "The ACCESS_KEY this server was started with."}</FieldDescription>
        </Field>
        <Button type="submit">Unlock</Button>
      </FieldGroup>
    </form>
  )
}
