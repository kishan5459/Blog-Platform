# Blog Platform: GitOps Deployment on Kubernetes

[![CI](https://github.com/kishan5459/Blog-Platform/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kishan5459/Blog-Platform/actions/workflows/ci.yml)

A full-stack blog (React, Express, MongoDB, Redis) that is tested, scanned and released by GitHub Actions, and deployed by Argo CD to a Kubernetes cluster on AWS EC2 that Terraform creates.

**Nobody runs a deploy command.** Merging a pull request is the deployment.

![Live site on HTTPS](assets/screenshots/04-live-site-https.png)

## How a change reaches the server

```mermaid
flowchart LR
    PR[Pull request] --> CI[GitHub Actions<br/>tests and security scans]
    CI -->|merge to main| REG[GHCR<br/>private images]
    CI -->|commits the new image tag| GIT[Git<br/>Helm values]
    GIT -->|automated sync| ARGO[Argo CD]
    subgraph EC2[EC2 server with k3s, created by Terraform]
        ARGO --> APP[Frontend and backend pods]
        ING[NGINX Ingress] --> APP
    end
    REG -->|image pull secret| APP
    USER[Browser] -->|HTTPS| ING
    APP --> DB[(MongoDB Atlas<br/>Upstash Redis)]
```

1. A pull request must pass every check below.
2. After the merge, CI pushes the exact images it scanned and commits their tag to `deploy/charts/blog/values-prod.yaml`.
3. Argo CD notices the commit and rolls it out with no downtime. CI has no access to the cluster or to AWS.
4. If someone changes the cluster by hand, Argo CD puts it back to what Git says.

## Tech stack

| Area | Tools |
| --- | --- |
| Infrastructure | Terraform (S3 state with locking), AWS EC2, IAM, SSM Parameter Store, Session Manager |
| Kubernetes | k3s (single node), Helm, Argo CD, NGINX Ingress Controller, cert-manager with Let's Encrypt |
| CI/CD | GitHub Actions, GitHub Container Registry, Docker multi-stage builds |
| Backend | Node.js, Express, TypeScript, MongoDB, Redis |
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query, Tiptap |
| Tests | Vitest, Supertest, Testing Library |

## Quality and security checks

| Check | What it looks at |
| --- | --- |
| Vitest | 88 tests on both apps, with a coverage limit |
| SonarCloud | Code quality and coverage on new code |
| Gitleaks | Secrets in the full Git history |
| npm audit | Vulnerable dependencies |
| Hadolint | Dockerfiles |
| Trivy | Image vulnerabilities; HIGH or CRITICAL stops the release |
| Checkov | Terraform and the rendered Helm chart |

## Screenshots

From a real run on AWS. Private details are blacked out.

| | |
| --- | --- |
| ![Pipeline](assets/screenshots/01-ci-tests-scans-and-release.png) | ![Release commit](assets/screenshots/02-release-commit-by-ci.png) |
| **Pipeline:** tests, scans and release after a merge. | **Release commit:** CI writes the new image tag to Git. |
| ![Argo CD](assets/screenshots/06-argocd-apps-healthy-synced.png) | ![Blog app](assets/screenshots/07-argocd-app-tree.png) |
| **Argo CD:** every app in the cluster is healthy and in sync with Git. | **Blog app:** everything the Helm chart creates. |
| ![Automated deploys](assets/screenshots/08-argocd-automated-deploys.png) | ![Self-heal](assets/screenshots/09-pods-and-self-heal.png) |
| **Automated deploys:** two releases, both started by the automated sync policy. | **Self-heal:** scaled to 5 by hand, returned to 2 by Argo CD. |
| ![Private registry](assets/screenshots/03-private-container-images.png) | ![Admin dashboard](assets/screenshots/05-admin-dashboard.png) |
| **Private registry:** both images need a pull secret. | **Admin dashboard:** posts, comments and users. |

## Design decisions

- **k3s on one server** instead of EKS: real Kubernetes, for about $0.05 per hour. The trade-off is no high availability.
- **F5 NGINX Ingress Controller**, because the community `ingress-nginx` project is archived.
- **No SSH, no public Kubernetes API, no public Argo CD.** Only ports 80 and 443 are open. Administration goes through AWS Session Manager.
- **Secrets never touch Git.** They live in SSM Parameter Store and are copied into Kubernetes on first boot. Pods cannot use the server's AWS permissions.
- **Hardened pods:** non-root, read-only file system, no Linux capabilities, a network policy and health probes.
- **Private images:** a package created by a public repository's workflow becomes public, so both were created once by hand and this repository was given write access. CI fails if they are ever public.
- **Cost control:** the server terminates itself after a set number of hours (`max_hours`).

## Repository layout

| Folder | Content |
| --- | --- |
| `.github/workflows/` | CI pipeline and release |
| `infra/` | Terraform and the first-boot script |
| `deploy/charts/blog/` | Helm chart of the app |
| `deploy/argocd/` | Argo CD applications |
| `backend/`, `frontend/` | The app |

## Run it locally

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

## Deploy to AWS

Needs an S3 bucket for the Terraform state, a domain, and a GitHub token with `read:packages`. This creates billable resources.

```bash
infra/scripts/put-secrets.sh                      # app secrets to Parameter Store
cd infra && cp backend.hcl.example backend.hcl    # set your bucket name
terraform init -backend-config=backend.hcl
terraform apply
```

Point the DNS record at the `public_ip` output and allow that address in MongoDB Atlas. Argo CD installs the rest. Set your own domain in `deploy/charts/blog/values-prod.yaml`, and your own repository address in `deploy/argocd/`.

Remove everything with `terraform destroy`.

## Tests

```bash
docker compose -f docker-compose.test.yml up -d --wait
cd backend && npm run test:coverage
cd frontend && npm run test:coverage
```

The backend tests use a real MongoDB and Redis. Both suites fail below 80% line coverage.

## Features

- **Public site:** home page, paginated blog list, article pages, likes, comments, newsletter form, light and dark theme
- **Admin dashboard:** totals, rich text editor, drafts and publishing, comment and user management
- **Accounts:** registration, login, profile settings, password change, account deletion

## Application security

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
