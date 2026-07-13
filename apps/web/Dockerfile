FROM node:20-bookworm-slim AS base

# Install dependencies only when needed
FROM base AS deps
ARG TARGETARCH
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN npm ci

# npm can omit platform packages when package-lock.json was generated on macOS.
# Install the exact Linux build binaries in the web workspace without mutating the lockfile.
RUN mkdir -p /tmp/web-native && \
    case "$TARGETARCH" in \
      amd64) npm install --prefix /tmp/web-native --no-save --package-lock=false \
        lightningcss-linux-x64-gnu@1.32.0 \
        @tailwindcss/oxide-linux-x64-gnu@4.3.2 \
        @img/sharp-linux-x64@0.34.5 \
        @img/sharp-libvips-linux-x64@1.2.4 ;; \
      arm64) npm install --prefix /tmp/web-native --no-save --package-lock=false \
        lightningcss-linux-arm64-gnu@1.32.0 \
        @tailwindcss/oxide-linux-arm64-gnu@4.3.2 \
        @img/sharp-linux-arm64@0.34.5 \
        @img/sharp-libvips-linux-arm64@1.2.4 ;; \
      *) echo "Unsupported Docker architecture: $TARGETARCH" >&2; exit 1 ;; \
    esac && \
    cp -R /tmp/web-native/node_modules/. /app/apps/web/node_modules/

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY . .

# Next.js telemetry
ENV NEXT_TELEMETRY_DISABLED 1

# Build the workspace
RUN npm run build --workspace=@9chum/shared
RUN npm run build --workspace=web

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy standalone output
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs

EXPOSE 3000
ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "apps/web/server.js"]
