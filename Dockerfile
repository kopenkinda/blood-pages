# One image: builds the app and the server, then runs the server, which also hosts the app.
# The checks run in the builds, so one that fails them never replaces the running version.
FROM node:24-alpine AS app
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm lint && pnpm typecheck && pnpm build

FROM debian:trixie-slim AS server
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates clang curl git libc6-dev lld
# The same version as `toolchain` in server/package.blood, by its checksum: change them together.
RUN case "$(dpkg --print-architecture)" in \
    amd64) arch=x86_64 sum=84c56ebaf9043debfb346ecb1e1463bfe58f95ad533884f2b26b890d7d7d91c7 ;; \
    arm64) arch=arm64 sum=0a743a752bc9577bb88f3b4a73ca159025f5397d893754c868adaec1799b280c ;; \
  esac \
  && curl -fsSLo /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v0.0.20/blood-0.0.20-linux-$arch.tar.gz" \
  && echo "$sum  /tmp/blood.tar.gz" | sha256sum -c - \
  && mkdir /opt/blood && tar -xzf /tmp/blood.tar.gz -C /opt/blood && rm /tmp/blood.tar.gz
ENV PATH=/opt/blood:$PATH
WORKDIR /server
COPY server/package.blood server/package.lock ./
RUN blood pkg fetch
COPY server ./
RUN blood lint src && blood check src && blood test src && blood build pages.main --opt 3 --lto thin -o pages

FROM debian:trixie-slim
# The certificates are for reading apps' own descriptions (agents.blood), and curl for the health check.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV PORT=3000 \
    STATIC_DIR=/app/dist \
    DATABASE_PATH=/data/pages.db
COPY --from=server /server/pages ./
COPY --from=app /app/dist ./dist
# Every page, every revision and every agent lives here. Mount a volume.
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1
CMD ["./pages"]
