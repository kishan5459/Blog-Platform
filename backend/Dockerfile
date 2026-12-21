# syntax=docker/dockerfile:1

# Stage 1: compile TypeScript
FROM node:22-alpine AS build
WORKDIR /app
# Package files first, so this layer is cached until dependencies change
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Stage 2: production dependencies only (Debian, because bcrypt ships a binary per libc)
FROM node:22-slim AS deps
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
    && npm cache clean --force \
    && mkdir uploads

# Stage 3: distroless runtime (no shell or package manager, non-root)
FROM gcr.io/distroless/nodejs22-debian13:nonroot
# No "source" label: it would link the image to this public repository and make it public
LABEL org.opencontainers.image.title="blog-backend"
ENV NODE_ENV=production
WORKDIR /app

COPY --from=deps --chown=65532:65532 /app/uploads ./uploads
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY seed ./seed

USER 65532:65532
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3000/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["dist/server.js"]
