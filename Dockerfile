# ----------------------------------------------------
# 1. Base image
# ----------------------------------------------------
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl wget
WORKDIR /app

# ----------------------------------------------------
# 2. Dependencies stage
# ----------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json* ./
COPY vendor ./vendor/
COPY prisma ./prisma/
RUN npm ci --legacy-peer-deps

# ----------------------------------------------------
# 3. Builder stage
# ----------------------------------------------------
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client
RUN npx prisma generate

# Environment variables for build time
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=2048"

# Build Next.js with standalone output
RUN npm run build

# ----------------------------------------------------
# 4. Production Runner stage
# ----------------------------------------------------
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=2048 --no-network-family-autoselection --dns-result-order=ipv4first"
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy static assets and standalone bundle
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]

# ----------------------------------------------------
# 5. Migration runner stage
# ----------------------------------------------------
FROM base AS migrator
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY prisma ./prisma/
COPY scripts ./scripts/
COPY src ./src/
COPY package.json ./
COPY tsconfig.json ./

CMD ["npx", "prisma", "migrate", "deploy"]
