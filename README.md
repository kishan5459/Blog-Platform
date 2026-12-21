# Bitblog: Full-Stack Blog Platform

A blog platform with a public site and an admin dashboard. Anyone can read, registered users can like and comment, and admins write and manage posts.

## Features

- **Public site:** home page, paginated blog list, article pages, likes, comments, newsletter form, light and dark theme
- **Admin dashboard:** totals, rich text editor, drafts and publishing, comment and user management
- **Accounts:** registration, login, profile settings, password change, account deletion

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query, Tiptap |
| Backend | Node.js, Express, TypeScript, Mongoose |
| Data | MongoDB, Redis (cache), local disk or S3 for images |
| Tests | Vitest, Supertest, Testing Library |
| Containers | Multi-stage Docker builds, non-root, read-only file system |

## Architecture

```
Browser --> NGINX (React build)
              |-- /api, /uploads --> Express API --> MongoDB
                                         |--> Redis (cache, optional)
                                         |--> disk or S3 (images)
```

## Run it

```bash
docker compose up -d --build --wait
docker compose run --rm seed
```

Open http://localhost:8080. The local demo admin is `admin@example.com` with the password `demo-password`.

### Development

```bash
cd backend && cp .env.example .env && npm ci && npm run dev    # http://localhost:3000
cd frontend && npm ci && npm run dev                           # http://localhost:5173
```

## Tests

```bash
docker compose -f docker-compose.test.yml up -d --wait
cd backend && npm run test:coverage
cd frontend && npm run test:coverage
```

The backend tests use a real MongoDB and Redis. Both suites fail below 80% line coverage.

## Deployment (GitOps)

```
Pull request --> GitHub Actions: tests, coverage, security scans
Merge to main --> scanned images pushed to GHCR (private)
              --> image tag committed to deploy/charts/blog/values-prod.yaml
Argo CD sees the commit --> Helm --> k3s on EC2 --> NGINX Ingress (HTTPS)
```

- **Infrastructure:** Terraform creates one EC2 server with k3s, a single-node Kubernetes. State is in S3 with locking.
- **GitOps:** Argo CD installs everything in the cluster from `deploy/argocd/apps` with automated sync, prune and self-heal. CI has no access to the cluster or to AWS.
- **Traffic:** F5 NGINX Ingress Controller, with Let's Encrypt certificates from cert-manager.
- **Secrets:** kept in SSM Parameter Store, copied into Kubernetes on first boot, never in Git. The registry is private, so pods use an image pull secret.
- **Private images:** a package created by a public repository's workflow is public, so both packages were created once by hand and this repository was given write access. CI fails if they are ever public.
- **Access:** no SSH and no public Kubernetes API or Argo CD. Administration goes through AWS Session Manager.
- **Pods:** non-root, read-only file system, no capabilities, network policy, health probes and rolling updates.
- **Cost control:** the server terminates itself after a set number of hours (`max_hours`).

| Gate | Checks |
| --- | --- |
| Vitest | Tests with a coverage limit, for both apps |
| Gitleaks | Secrets in the full Git history |
| SonarCloud | Code quality and coverage gate |
| npm audit | Vulnerable dependencies |
| Hadolint | Dockerfiles |
| Trivy | Image vulnerabilities, HIGH and CRITICAL fail |
| Checkov | Terraform and the rendered Helm chart |

| Folder | Content |
| --- | --- |
| `infra/` | Terraform and the first-boot script |
| `deploy/charts/blog/` | Helm chart of the app |
| `deploy/argocd/` | Argo CD applications |

## Security

- Access token in memory, refresh token in an `HttpOnly`, `SameSite=Strict` cookie that is revoked on logout
- Roles are checked in the database on every request, and only listed emails can register as admin
- Article HTML is sanitized on the server and again in the browser
- Uploads are checked by content, stored under random names and limited to 2 MB
- Rate limits, security headers and a Content Security Policy

## API

All routes start with `/api/v1`.

| Route | Methods | Access |
| --- | --- | --- |
| `/auth/register`, `/auth/login`, `/auth/refresh-token`, `/auth/logout` | POST | public |
| `/blogs`, `/blogs/:slug`, `/blogs/user/:userId` | GET | public (drafts: admin) |
| `/blogs`, `/blogs/:slug`, `/blogs/:blogId` | POST, PUT, DELETE | admin |
| `/comments/blog/:slug` | GET | public |
| `/comments/blog/:blogId`, `/comments/:commentId` | POST, DELETE | user (delete: owner or admin) |
| `/likes`, `/likes/blog/:id`, `/likes/comment/:id` | GET, POST, DELETE | user |
| `/users/current` | GET, PUT, DELETE | user |
| `/users`, `/users/:userId`, `/comments` | GET, DELETE | admin |
| `/newsletter` | POST | public |

Probes: `/api/health` (process is alive) and `/api/ready` (database is connected).

## Credits

The visual design, theme and logo follow the Bitblog tutorial by [codewithsadee](https://github.com/codewithsadee) (Apache-2.0).
