FROM node:24-bookworm-slim AS public-static
WORKDIR /app
COPY scripts/serve-public.mjs scripts/serve-public.mjs
USER node
ENV PUBLIC_HOST=0.0.0.0 PUBLIC_PORT=4173
EXPOSE 4173
CMD ["node","scripts/serve-public.mjs"]

FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/public/package.json apps/public/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
RUN mkdir -p /app/.data/releases && chown -R node:node /app
USER node
ENV HOST=0.0.0.0 PORT=4000 NODE_ENV=production
EXPOSE 4000
CMD ["npm","start"]
