import { useState, type FormEvent } from "react"
import { Link, useNavigate, useRouter } from "@tanstack/react-router"
import { ExternalLink, FileText, Lock } from "lucide-react"
import { toast } from "sonner"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { api, type PageInfo, type Revision } from "@/lib/api"
import { ago } from "@/lib/utils"

/*
 * The owner's view of what agents published: every page, and one page with a preview of any of its
 * revisions, who can read it, and its history. The pages themselves are at /p/<slug>.
 */

const address = (slug: string, revision?: number) => `/p/${slug}${revision ? `/${revision}` : ""}`

/** Whether visitors need a password, in a word, with a lock for the ones that do. */
function Access({ page }: { page: PageInfo }) {
  return page.protected ? (
    <span className="flex items-center gap-1.5">
      <Lock className="size-3.5" aria-hidden />
      Password
    </span>
  ) : (
    <span className="text-muted-foreground">Public</span>
  )
}

/** Every page, the one changed last first. */
export function PageList({ pages }: { pages: readonly PageInfo[] }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Pages</h1>
      <Card className="py-0">
        {pages.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileText />
              </EmptyMedia>
              <EmptyTitle>No pages yet</EmptyTitle>
              <EmptyDescription>Connect an agent and ask it to publish something. Its pages show up here.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link to="/agents" className={buttonVariants({ variant: "outline" })}>
                Connect an agent
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          <table className="w-full">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b">
                <th className="px-4 py-2.5 font-normal">Page</th>
                <th className="px-4 py-2.5 font-normal">Access</th>
                <th className="px-4 py-2.5 text-right font-normal">Revisions</th>
                <th className="hidden px-4 py-2.5 text-right font-normal sm:table-cell">Updated</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.slug} className="relative border-b last:border-0 hover:bg-muted/50">
                  <td className="max-w-0 px-4 py-2.5">
                    {/* The whole row opens the page: the link's box covers it. */}
                    <Link to="/pages/$slug" params={{ slug: p.slug }} className="block truncate font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50" title={p.title}>
                      {p.title}
                    </Link>
                    <span className="block truncate text-muted-foreground">{address(p.slug)}</span>
                  </td>
                  <td className="w-32 px-4 py-2.5">
                    <Access page={p} />
                  </td>
                  <td className="w-24 px-4 py-2.5 text-right tabular-nums">{p.revisions}</td>
                  <td className="hidden w-32 px-4 py-2.5 text-right text-muted-foreground sm:table-cell" title={new Date(p.updatedAt).toLocaleString()}>
                    {ago(p.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}

/** One page: a preview of the revision picked in its history, who can read it, and deleting it. */
export function PageDetail({ page, revisions }: { page: PageInfo; revisions: readonly Revision[] }) {
  const [shown, setShown] = useState(page.revisions)
  // A republish while this is open, seen on the next load, shows the new latest.
  const current = revisions.find((r) => r.number === shown) ?? revisions[0]
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-60 flex-1 flex-col">
          <Link to="/" className="mb-2 self-start text-muted-foreground hover:text-foreground">
            ← Pages
          </Link>
          <h1 className="truncate text-xl font-semibold" title={page.title}>
            {page.title}
          </h1>
          <span className="text-muted-foreground">{address(page.slug)}</span>
        </div>
        <div className="flex gap-2 self-end">
          <DeletePage page={page} />
          <a href={address(page.slug)} target="_blank" rel="noreferrer" className={buttonVariants()}>
            Open page
            <ExternalLink data-icon="inline-end" />
          </a>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="items-center border-b py-3!">
            <CardTitle>
              Revision {current.number} of {page.revisions}
            </CardTitle>
            <CardAction>
              <a href={address(page.slug, current.number)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Open this revision
                <ExternalLink data-icon="inline-end" />
              </a>
            </CardAction>
          </CardHeader>
          {/* The server sandboxes the page itself, so its scripts cannot reach this app. */}
          <iframe key={current.number} src={address(page.slug, current.number)} title={`Revision ${current.number}`} className="h-[70svh] w-full bg-white" />
        </Card>

        <div className="flex flex-col gap-4">
          <PasswordPanel page={page} />
          <Card>
            <CardHeader>
              <CardTitle>Revisions</CardTitle>
            </CardHeader>
            <CardContent className="-mt-2 px-2">
              <ol className="flex flex-col">
                {revisions.map((r) => (
                  <li key={r.number}>
                    <button
                      type="button"
                      onClick={() => setShown(r.number)}
                      aria-current={r.number === current.number || undefined}
                      className="flex w-full flex-col rounded-lg px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-current:bg-muted"
                    >
                      <span className="flex gap-2">
                        <span className="tabular-nums">{r.number}</span>
                        <span className="min-w-0 flex-1 truncate font-medium" title={r.note || r.title}>
                          {r.note || r.title}
                        </span>
                      </span>
                      <span className="truncate pl-[calc(1ch+0.5rem)] text-muted-foreground" title={new Date(r.createdAt).toLocaleString()}>
                        {r.by}, {ago(r.createdAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

/** Who can read the page: anyone with the address, or whoever knows its password. */
function PasswordPanel({ page }: { page: PageInfo }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const save = (password: string | null) => {
    setBusy(true)
    return api
      .setPassword(page.slug, password)
      .then(() => router.invalidate(), (e: Error) => toast.error(e.message))
      .finally(() => setBusy(false))
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    void save(String(new FormData(form).get("password"))).then(() => form.reset())
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Access</CardTitle>
        <CardAction className="text-sm">
          <Access page={page} />
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor="password">{page.protected ? "New password" : "Password"}</FieldLabel>
            <div className="flex gap-2">
              <Input id="password" name="password" type="password" minLength={4} required autoComplete="new-password" />
              <Button type="submit" variant="outline" disabled={busy}>
                {page.protected ? "Change" : "Protect"}
              </Button>
            </div>
            <FieldDescription>
              {page.protected
                ? "Visitors type it once to read the page and its revisions. Changing it asks everyone again."
                : "Anyone with the address can read this page. A password covers it and all its revisions."}
            </FieldDescription>
          </Field>
          {page.protected && (
            <Button type="button" variant="link" className="self-start px-0" disabled={busy} onClick={() => void save(null)}>
              Make it public
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

/** Removing the page and its whole history, after saying so. */
function DeletePage({ page }: { page: PageInfo }) {
  const navigate = useNavigate()
  const remove = () =>
    api.removePage(page.slug).then(
      () => (toast.success(`Deleted ${page.title}`), navigate({ to: "/" })),
      (e: Error) => toast.error(e.message),
    )
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>Delete</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {page.title}?</DialogTitle>
          <DialogDescription>
            Its {page.revisions === 1 ? "only revision goes" : `${page.revisions} revisions go`} with it, and {address(page.slug)} stops working. An agent can publish to the address again, as a new page.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Keep it</DialogClose>
          <Button variant="destructive" onClick={() => void remove()}>
            Delete the page
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
