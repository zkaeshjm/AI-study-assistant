FROM node:20-alpine AS deps
WORKDIR /app
COPY frontend/package.json /app/frontend/package.json
COPY frontend/tsconfig.json /app/frontend/tsconfig.json
COPY frontend/next.config.ts /app/frontend/next.config.ts
COPY frontend/tailwind.config.ts /app/frontend/tailwind.config.ts
COPY frontend/postcss.config.js /app/frontend/postcss.config.js
COPY frontend/next-env.d.ts /app/frontend/next-env.d.ts
COPY shared /app/shared
WORKDIR /app/frontend
RUN npm install

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/frontend/node_modules /app/frontend/node_modules
COPY frontend /app/frontend
COPY shared /app/shared
WORKDIR /app/frontend
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app/frontend
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=builder /app/frontend/.next/standalone ./
COPY --from=builder /app/frontend/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
