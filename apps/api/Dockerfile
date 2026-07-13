FROM node:20-bookworm-slim AS builder

RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Copy dependency files
COPY package.json package-lock.json* ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

RUN npm ci

# Copy source code
COPY . .

# Generate Prisma Client
COPY prisma ./prisma
RUN npx prisma generate

# Build API
RUN npm run build --workspace=@9chum/shared
RUN npm run build --workspace=api

# Production stage
FROM node:20-bookworm-slim AS runner
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Install runtime dependencies only. Prisma CLI remains a production dependency
# because this image applies migrations before starting the API.
COPY package.json package-lock.json* ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
COPY prisma ./prisma
RUN PRISMA_SKIP_POSTINSTALL_GENERATE=true npm ci --omit=dev && \
    npx prisma generate && \
    npm cache clean --force

# Copy built artifacts
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist

RUN mkdir -p /app/uploads && chown -R node:node /app/uploads

EXPOSE 6002
ENV PORT 6002
ENV NODE_ENV production
USER node

CMD ["sh", "-c", "npx prisma migrate deploy && node apps/api/dist/main"]
