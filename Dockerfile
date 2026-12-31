FROM node:24-alpine AS base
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

FROM base
RUN npm ci --workspace server --omit=dev && npm cache clean --force
# Node runs the TypeScript sources of the server directly.
COPY cooklang/src cooklang/src
COPY server/src server/src
COPY --from=web /app/web/dist web/dist

ENV NODE_ENV=production RECIPES_DIR=/recipes PORT=3000
EXPOSE 3000
USER node
# Not npm start, because npm would stand between Docker's stop signal and the server.
CMD ["node", "server/src/main.ts"]
