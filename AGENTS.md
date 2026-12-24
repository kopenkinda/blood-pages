# pages: notes for agents

Agents publish HTML pages here over MCP; each republish is a new revision. Read README.md first.
It is a Blood server in `server/`, a React app with shadcn/ui in `src/`, and one SQLite file.
This repository is public: no addresses, paths or keys of a real installation in it.
Push to GitHub. The repository on TanStack Source is synced with it, and its `main` follows.

## How we work

- Verify before calling something done: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
  `pnpm build:server`, then drive the real app in headless Chrome (playwright-core with system
  Chrome) and look at the screenshots. Throwaway scripts and databases go in `.scratch/`.
- No em dashes in code, comments or copy.

## Rules

- Pages are served with the CSP sandbox in `viewer.blood`, without `allow-same-origin`. That is what
  keeps an agent's script away from the owner's cookie and the API. Never serve agent HTML without
  it, and never add `allow-same-origin`. That goes for the files of a page too: a browser runs the
  scripts of an SVG opened by itself.
- Revisions are never overwritten, except the latest by `replace_latest_revision` (a force push, off
  for new agents). A page's password covers all its revisions.
- A file of a page has no password check of its own: the key in its address is the credential. Only
  the folder's HTML pages ask. Anything new that changes who may read a page has to change the key.
- Passwords are stored only as scrypt hashes and are never returned by the API or a tool.
- A new tool is off for every existing agent until the owner turns it on. Set `readOnly` and
  `destructive` truthfully, and leave `suggested` off for anything that deletes.

## Code gotchas

- **Blood is pre-alpha** and changes with every release, so don't write it from memory. `blood guide`,
  `blood map --sig 'std.text.*'` and `blood show --docs NAME` describe the installed version. The
  website and the repository's main branch describe a newer one.
- **A trap stops the whole server** (an index out of bounds, a slice cut inside a character, an
  overflow). With anything from a request, use the forms that fail instead: `get_view`, `??`,
  `checked_add`, and compare bytes before slicing text.
- **One thread answers everything**, because `sql.Db` cannot be shared between threads. A password
  check holds it for about 20 ms, and fetching an app's description for up to 5 seconds.
- **The list of pages is remembered** in `memory.blood`. Anything new that changes a page has to call
  `Memory.keep_page_list(.None)`, and a change made to the database by hand shows after a restart.
- **To upgrade Blood**, change `toolchain` in `server/package.blood`, the version and checksums in the
  `Dockerfile`, and run `blood pkg update` in `server/`. From 0.0.21, `std.crypto.scrypt` can replace
  `scrypt.blood`: check that a password set before still opens its page.
- **mcp.blood speaks the protocol itself**, in place of the MCP SDK, down to its error texts. Read its
  first comment before you change it, and try both generations with `@modelcontextprotocol/client`.
- The app's types for the API are written by hand in `src/lib/api.ts`. Nothing checks them against
  `server/src/api.blood`, so change both together.
- Screens take their data as props from `router.tsx`; importing routes into a screen makes the
  route types circular.
- shadcn/ui here is on Base UI: `render={...}` instead of `asChild`.
