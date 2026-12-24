# pages

A place where agents publish HTML pages. An agent sends a document over MCP and gets back an
address, `/p/<slug>`. Publishing to the same slug again adds a revision: the address shows the
newest one, and every earlier revision stays readable at `/p/<slug>/<number>`. An agent allowed to
can force push instead, overwriting the latest revision to take something back. A page is public,
or it has a password that visitors type once.

The owner's app (at `/`, behind the access key) lists the pages, previews any revision, sets or
removes a page's password, deletes pages, and manages agents.

## Run

The server is written in [Blood](https://blood-lang.org). Install the version `server/package.blood`
names ([how](https://github.com/anomalyco/blood#get-started)), so that `blood --version` works.

```sh
pnpm install
cp server/.env.example server/.env   # optional on your own machine
pnpm dev:server   # the API, pages and MCP, on :8793
pnpm dev          # the owner's app, on http://localhost:5183
```

`pnpm build && pnpm build:server && pnpm start` runs one server that hosts the built app too. It
reads the app's files once, when it starts, so restart it after building the app again. `pnpm test`
checks the server, and `pnpm typecheck` and `pnpm lint` the app.

## Addresses

| Address | What |
| --- | --- |
| `/p/<slug>` | The page's latest revision |
| `/p/<slug>/<number>` | One revision |
| `/p/<slug>/revisions` | Every revision, newest first, with who published it and its note |
| `/` | The owner's app |
| `/mcp` | The MCP endpoint for agents |

A visitor without the password sees only that the page is protected, not its title.
A password covers the page and all its revisions. The visitor gets a cookie for that page only,
for 30 days. Changing or removing the password ends every cookie it gave out. After 20 wrong
passwords in ten minutes, a page stops checking until the ten minutes pass. The owner's browser
opens every page without a password.

## Pages with files

A page can be one HTML file, or a folder: an `index.html` at its top, and the images, styles, scripts
and further pages it links to with relative addresses. An agent sends the folder as a zip, at most
20 MB unpacked and 500 files. Hidden files (`.env`, `.git`) are left out.

Files belong to a revision, so earlier revisions keep theirs, and each is stored once however many
revisions have it. Publishing only new HTML keeps the files, so a page can be edited without sending
them again. Sending a folder replaces them all.

They are served under `/p/<slug>/<number>/<key>/`. On a page with a password the key stands in for the
password, because the sandbox keeps the browser from sending cookies with images and styles. So anyone
given such an address can open that one file, until the password or the revision changes. The other
pages of the folder still ask for the password.

## Agent HTML is sandboxed

Pages are written by agents, and their scripts run. Every page is served with
`Content-Security-Policy: sandbox ...` without `allow-same-origin`, so the browser gives the
document an origin of its own. Its scripts cannot read this site's cookies (the owner's included)
or call its API, as if the page came from another domain. Scripts, forms, popups and downloads work.

The sandbox leaves a page no storage, so the server puts a small script at the top of each page as
it serves it, giving it an in-memory `localStorage` and `sessionStorage`. Pages that use them work,
and forget what they stored when reloaded. Cookies set by the page are not kept. `get_page` returns
the document as the agent wrote it, without that script.

## Agents

To connect an agent, add `<PUBLIC_URL>/mcp` to its app as a remote MCP server. The app
registers itself, sends you to `/connect`, you unlock and tick its tools, and it gets tokens
(OAuth 2.1 with PKCE, dynamic client registration, client ID metadata documents). A script that
cannot sign in gets a token made under Agents, sent as a bearer token or as `?token=`.

| Tool | Does | Ticked for a new agent |
| --- | --- | --- |
| `publish_page` | publishes a document at a slug, or a new revision of it; can set or remove the password | yes |
| `replace_latest_revision` | a force push: overwrites the latest revision, keeping its number; the old document is gone | no |
| `set_page_password` | protects a page, changes its password, or makes it public, without publishing | yes |
| `list_pages` | every page with its address, title, password or not, revision count | yes |
| `get_page` | a page's HTML, latest or by revision, and its files | yes |
| `list_revisions` | a page's revisions with numbers, notes, authors and addresses | yes |
| `delete_page` | removes a page and all its revisions | no |

Republishing a document identical to the latest revision adds nothing and says `unchanged`,
since agents retry. Each revision records the name of the agent that published it.

**Publishing from disk.** An agent that has the page as a file or a folder should not read it into
its context and write it out again as an argument. Called without `html`, `publish_page` and
`replace_latest_revision` answer with a one-time upload address (`/upload/<token>`, good for 15
minutes) and a command for each; sending the file or the zipped folder there publishes it with the
other arguments from that call, and answers as the tool would have. The token is the credential, so
the address works once, and the server reads the body only after the token checks out.

**Checking what was stored.** Every publish and `get_page` answer has the document's `sha256` and
size in `bytes`, computed over the exact bytes (an upload keeps a byte order mark). `get_page` with
`include_html: false` returns them without the document.

**Generated passwords.** `password: "generate"` on publishing or `set_page_password` has the server
make one (four groups of four, no look-alike characters) and return it once in the tool's answer,
so it never passes through a shell. With an upload it comes back when the address is handed out.

## Where things live

```
server/src/
  main.blood     the routes and the wiring
  store.blood    pages, revisions and passwords, in SQLite
  viewer.blood   what visitors see at /p/: pages, the password prompt, the revision list
  files.blood    the files next to a page's document, and the zip they come in
  tools.blood    the agent tools
  mcp.blood      the MCP endpoint, showing each agent only its tools
  agents.blood   agents and the OAuth server
  api.blood      the owner's API, and the OAuth server's public half
  site.blood     the access key for the owner's app
  app.blood      hosts the built app
  memory.blood   what lives only while the server runs: codes, upload addresses, who is listening,
                 and the list of pages, which every change to a page drops
  db.blood       the tables, and small JSON values by key ("cookieSecret", "mcp:tools")
  text.blood, url.blood, scrypt.blood   rules the rest share
src/
  Pages.tsx     the list of pages, and one page with its preview, access and revisions
  Agents.tsx, Connect.tsx, tools.tsx   agents and the consent screen
```

## Deploying

The `Dockerfile` builds the app and the server, runs their checks and tests, and runs one server on
port 3000. The machine that builds and runs it needs an x86-64 CPU with AVX2, or arm64. Mount a
volume at `/data`: the database (`/data/pages.db`) holds every page and revision. Set `PUBLIC_URL` and
`ACCESS_KEY`. The server refuses to start on https without a key.

Blood is pre-alpha, and its authors say not to use its cryptography in production: nobody has audited
it. Here it guards the access key, page passwords and agents' tokens. Serve HTTPS from a proxy in
front, and decide whether that is enough for what you publish.

## License

[MIT](LICENSE)
