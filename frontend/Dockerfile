# syntax=docker/dockerfile:1

# Stage 1: build the React app
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build

# Stage 2: NGINX as a non-root user, on port 8080
FROM nginxinc/nginx-unprivileged:alpine
# Empty "source": replaces the NGINX link of the base image. A link to this public repository
# would make the image public.
LABEL org.opencontainers.image.title="blog-frontend" \
      org.opencontainers.image.source=""
# Take security fixes that are newer than the base image
USER 0
RUN apk upgrade --no-cache

COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/headers.conf /etc/nginx/snippets/headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

USER 101
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1:8080/healthz"]
