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
