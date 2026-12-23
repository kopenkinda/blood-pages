import type { ReactNode } from "react"
import { createRootRoute, createRoute, createRouter, Link, Outlet, useRouter, useRouterState, type ErrorComponentProps } from "@tanstack/react-router"
import { Agents } from "@/Agents"
import { Button } from "@/components/ui/button"
import { Connect } from "@/Connect"
import { api, Locked } from "@/lib/api"
import { PageDetail, PageList } from "@/Pages"

/*
 * The owner's app: the pages (/), one page with its revisions (/pages/<slug>), the agents (/agents),
 * and the consent screen agents' apps send the browser to (/connect). Visitors never come here; they
 * read pages at /p/<slug>, which the server answers itself.
 */

/** A loader that meets the lock waits for the unlock instead of failing: App.tsx shows the lock screen and loads the routes again once unlocked. */
const unlocked = <A extends unknown[], T>(load: (...args: A) => Promise<T>) => (...args: A) => load(...args).catch((e: unknown) => (e instanceof Locked ? new Promise<T>(() => {}) : Promise.reject(e)))

const root = createRootRoute()
const framed = createRoute({ getParentRoute: () => root, id: "framed", component: Frame })
const listRoute = createRoute({ getParentRoute: () => framed, path: "/", loader: unlocked(api.pages), component: () => <PageList pages={listRoute.useLoaderData()} /> })
const pageRoute = createRoute({ getParentRoute: () => framed, path: "/pages/$slug", loader: unlocked(({ params }: { params: { slug: string } }) => api.page(params.slug)), component: () => {
    const data = pageRoute.useLoaderData()
    // Keyed by page, so moving to another page starts on its latest revision.
    return <PageDetail key={data.page.slug} {...data} />
  },
})
const agentsRoute = createRoute({ getParentRoute: () => framed, path: "/agents", component: () => <div className="max-w-2xl"><Agents /></div> })

export const router = createRouter({
  routeTree: root.addChildren([framed.addChildren([listRoute, pageRoute, agentsRoute]), createRoute({ getParentRoute: () => root, path: "/connect", component: Connect })]),
  defaultPreload: "intent",
  defaultErrorComponent: Problem,
  scrollRestoration: true,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

/** The bar along the top of every screen but the consent screen. */
function Frame(): ReactNode {
  const loading = useRouterState({ select: (s) => s.status === "pending" })
  const onAgents = useRouterState({ select: (s) => s.location.pathname.startsWith("/agents") })
  const tab = "rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground data-active:bg-muted data-active:text-foreground"
  return (
    <div className="min-h-svh text-sm">
      {/* A thin bar while the next screen loads, only once it takes long enough to notice. */}
      {loading && <div role="progressbar" aria-label="Loading" className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left animate-[loading_1.2s_ease-out_150ms_both] bg-primary" />}
      <header className="border-b">
        <nav className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-4">
          <Link to="/" className="mr-4 font-semibold">
            pages
          </Link>
          <Link to="/" className={tab} data-active={!onAgents || undefined}>
            Pages
          </Link>
          <Link to="/agents" className={tab} data-active={onAgents || undefined}>
            Agents
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}

/** A screen that could not load. */
function Problem({ error }: ErrorComponentProps) {
  const router = useRouter()
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-3 py-12 text-sm" role="alert">
      <p>{error instanceof Error ? error.message : String(error)}</p>
      <Button variant="outline" className="self-start" onClick={() => void router.invalidate()}>
        Try again
      </Button>
    </div>
  )
}
