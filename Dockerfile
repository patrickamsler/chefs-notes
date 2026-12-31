# The first stages run on the build machine's own architecture. Their results fit every platform,
# because no production package has native binaries.
FROM --platform=$BUILDPLATFORM node:24-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY cooklang/package.json cooklang/
COPY server/package.json server/
COPY web/package.json web/

FROM base AS web
# The root has Vitest, which the Vite configuration imports.
RUN npm ci --workspace web --include-workspace-root
COPY tsconfig.base.json ./
COPY web web
RUN npm run build

FROM base AS server
RUN npm ci --workspace server --omit=dev
# Node runs the TypeScript sources of the server directly.
COPY cooklang/src cooklang/src
COPY server/src server/src
COPY --from=web /app/web/dist web/dist

# Not node:24-alpine, which has no variant for 32-bit ARM. Alpine 3.23 has Node 24.
FROM alpine:3.23
RUN apk add --no-cache nodejs && adduser -D -u 1000 node
WORKDIR /app
COPY --from=server /app ./

ENV NODE_ENV=production RECIPES_DIR=/recipes PORT=3000
EXPOSE 3000
USER node
# Not npm start, because npm would stand between Docker's stop signal and the server.
CMD ["node", "server/src/main.ts"]
