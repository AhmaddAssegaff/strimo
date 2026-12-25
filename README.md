# Strimo

[![NestJS](https://img.shields.io/badge/NestJS-11-E0234A?style=flat-square&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Redis](https://img.shields.io/badge/Redis-Cache-FF4438?style=flat-square&logo=redis&logoColor=white)](https://redis.io/)
[![BullMQ](https://img.shields.io/badge/BullMQ-Queue-FFCD00?style=flat-square&logo=redis&logoColor=white)](https://docs.bullmq.io/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-Transcoding-007BA7?style=flat-square&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![ffprobe](https://img.shields.io/badge/ffprobe-Metadata-007BA7?style=flat-square&logo=ffmpeg&logoColor=white)](https://ffmpeg.org/ffprobe.html)
[![Shaka Packager](https://img.shields.io/badge/Shaka%20Packager-DASH%20%2F%20HLS-4285F4?style=flat-square&logo=google&logoColor=white)](https://shaka-project.github.io/shaka-packager/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![pnpm](https://img.shields.io/badge/pnpm-Package%20manager-F69220?style=flat-square&logo=pnpm&logoColor=white)](https://pnpm.io/)

Strimo - Backend service for a scalable video streaming platform supporting HLS & DASH adaptive bitrate streaming, FFmpeg transcoding, media processing queues, and independent delivery of audio and video streams.

## Overview

Strimo addresses the complexity of publishing video at scale: accepting large files reliably, processing them into multiple resolutions, and delivering them efficiently to clients.

The video streaming workflow:

1. **Ingestion** — A video record is created as a draft, then the file is uploaded in chunks to object storage using presigned URLs.
2. **Processing** — Once upload completes, a BullMQ job transcodes the video with FFmpeg into adaptive resolutions (144p–1080p), extracts audio, and generates a thumbnail.
3. **Packaging** — Shaka Packager bundles the transcoded segments into HLS (`master.m3u8`) and MPEG-DASH (`manifest.mpd`) manifests.
4. **Delivery** — Clients request a stream through the NestJS API, which authorizes access and returns an `X-Accel-Redirect` instruction. Nginx internally fetches the segments from object storage with HTTP range support.

Main capabilities:

- Multipart, resumable-style video uploads with chunk tracking
- Adaptive bitrate transcoding (FFmpeg) at 144p, 360p, 480p, 720p, and 1080p
- HLS and DASH manifest generation (Shaka Packager)
- Background video processing with BullMQ and Redis
- S3-compatible object storage (RustFS in development, MinIO in production)
- Public, private, and unlisted video visibility
- JWT access/refresh authentication and Google OAuth
- Nginx reverse proxy with `X-Accel-Redirect` streaming delivery

## Key Features

| Feature                          | Description                                                                                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Video upload management          | Videos are created as drafts, then uploaded in chunks through presigned URLs. Chunk statuses are tracked in PostgreSQL, and the assembly is completed with a multipart upload finish. |
| Video processing with FFmpeg     | Uploaded videos are transcoded into five adaptive resolutions based on the source dimensions, with audio extraction and WebP thumbnail generation.                                    |
| HLS and DASH streaming           | Shaka Packager packages transcoded segments into HLS (`master.m3u8`) and MPEG-DASH (`manifest.mpd`) manifests for adaptive playback.                                                  |
| Adaptive bitrate streaming (ABR) | The player selects a rendition matching the viewer's bandwidth, from 144p up to 1080p.                                                                                                |
| Background processing            | Transcoding runs as BullMQ jobs in Redis, processed by a dedicated NestJS worker, keeping the API responsive during long encodes.                                                     |
| S3-compatible object storage     | Raw chunks, packed streaming segments, thumbnails, avatars, and banners are stored in buckets via the AWS S3 SDK. Development uses RustFS; production uses MinIO.                     |
| Public and private access        | Videos carry `DRAFT`, `PROCESSING`, or `READY` status and `PRIVATE`, `PUBLIC`, or `UNLISTED` visibility. Stream authorization is enforced per request.                                |

## Architecture

```mermaid
graph TB
    Client((Client)):::external
    Nginx[Nginx Reverse Proxy]
    API[NestJS API]
    DB[(PostgreSQL)]
    Redis[(Redis / BullMQ)]
    Worker[Video Processing Worker]
    FFmpeg[FFmpeg + Shaka Packager]
    Storage[(S3-compatible Object Storage)]

    Client -->|HTTP /api/v1| Nginx
    Nginx -->|API requests| API
    API -->|queries & mutations| DB
    API -->|enqueue jobs| Redis
    Redis -->|consume| Worker
    Worker -->|transcode & package| FFmpeg
    Worker -->|upload segments| Storage
    Client -->|PUT chunks| Storage
    Nginx -->|X-Accel-Redirect /videos| Storage
    Storage -->|HLS/DASH segments| Client

    classDef external fill:#f9f,stroke:#333,stroke-width:2px;
```

**Component responsibilities**

- **Client** — Uploads chunks via presigned URLs, requests manifests and media segments, and plays HLS/DASH streams.
- **Nginx** — Public reverse proxy. Routes `/api/` to the NestJS API and internally proxies `/videos/` to object storage using `X-Accel-Redirect`, with HTTP range request support.
- **NestJS API** — Handles authentication, video metadata, upload sessions, channel management, and stream authorization. Exposes the API under `/api/v1`.
- **PostgreSQL** — Stores users, channels, videos, uploads, chunks, subscriptions, and notifications via Prisma.
- **Redis / BullMQ** — Backs the `video-processing` queue used to dispatch transcoding jobs. Also caches video stream policies.
- **Video Processing Worker** — Consumes transcoding jobs, probes video metadata, and orchestrates FFmpeg and Shaka Packager.
- **FFmpeg + Shaka Packager** — FFmpeg transcodes video/audio and generates thumbnails; Shaka Packager packages them into HLS and DASH without re-encoding.
- **Object storage** — S3-compatible buckets for temporary upload chunks (`temp`), packed streams (`videos`), thumbnails, avatars, and banners (RustFS locally, MinIO in production).

## Video Processing Workflow

```mermaid
flowchart TD
    A[Create video: POST /api/v1/video<br/>status = DRAFT]
    B[Initiate upload: POST /api/v1/uploads/initiate/:videoId<br/>status = PROCESSING]
    C[Get presigned URL: GET /api/v1/uploads/presigned-url/:uploadId]
    D[PUT chunk to object storage]
    E[Record chunk: PATCH /api/v1/uploads/chunks/:uploadId]
    F{All chunks uploaded?}
    G[Complete upload: POST /api/v1/uploads/complete/:uploadId]
    H[Enqueue video-processing job<br/>BullMQ queue]
    I[Worker: ffprobe metadata]
    J[FFmpeg: transcode ABR 144p–1080p<br/>extract audio, generate thumbnail]
    K[Shaka Packager: HLS master.m3u8<br/>+ DASH manifest.mpd]
    L[Upload segments + thumbnail<br/>to object storage]
    M[Update video: status = READY<br/>hlsKey, dashKey, thumbnailKey]
    N[Stream: GET /api/v1/stream/:videoId/*fileName]
    O[Nginx X-Accel-Redirect → object storage]
    P[Client plays HLS/DASH]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F -->|No| C
    F -->|Yes| G
    G --> H
    H --> I
    I --> J
    J --> K
    K --> L
    L --> M
    M --> N
    N --> O
    O --> P

    style F fill:#fff3bf,stroke:#d97706
    style M fill:#dcfce7,stroke:#15803d
```

Status transitions: `DRAFT → PROCESSING → READY`. Upload sessions move `PENDING → UPLOADING → UPLOADED`, or `FAILED` on abort.

## Tech Stack

| Responsibility     | Technology                                                     |
| ------------------ | -------------------------------------------------------------- |
| Backend framework  | NestJS 11, TypeScript, Node 22                                 |
| Database & ORM     | PostgreSQL 16, Prisma                                          |
| Queue & caching    | Redis, BullMQ,                                                 |
| Video processing   | FFmpeg, ffprobe, Shaka Packager                                |
| Object storage     | RustFS                                                         |
| Streaming delivery | Nginx reverse proxy with `X-Accel-Redirect` and range requests |
| Authentication     | JWT (access + refresh), Google OAuth, Passport                 |
| Email              | NestJS Mailer (SMTP)                                           |
| Observability      | OpenTelemetry, Pino logging, Terminus health checks            |
| Validation         | class-validator, class-transformer, Joi                        |
| Testing            | Vitest (unit / integration / e2e), Testcontainers, Supertest   |
| Tooling            | pnpm, ESLint, Prettier, Husky, commitlint                      |

## Getting Started

### 1. Prerequisites

- Node.js 22 and pnpm
- Docker
- FFmpeg and Shaka Packager (required by the video processing worker when running outside Docker)

### 2. Clone the repository

```bash
git clone <repository-url>
cd strimo
```

### 3. Install dependencies

```bash
pnpm install
```

### 4. Configure environment variables

```bash
cp .env.example .env
```

### 5. Start infrastructure services

```bash
docker compose --env-file .env -f docker/compose.dev.yml up -d
```

This starts PostgreSQL, Redis, RustFS (S3-compatible storage), Nginx, pgAdmin, and the NestJS app. The same command is available as `make docker-dev-up`.

### 6. Run database migrations

```bash
pnpm prisma generate
pnpm prisma:migrate:dev
```

### 7. Start the application

Development mode with hot reload:

```bash
pnpm run start:dev
```

The API is available at `http://localhost:3000/api/v1`.

Production build:

```bash
pnpm run build
pnpm run start:prod
```

### 8. Run tests

```bash
# all tests
pnpm run test

# unit tests
pnpm run test:unit

# integration tests
pnpm run test:integration

# end-to-end tests
pnpm run test:e2e

# test coverage
pnpm run test:cov
```

## Development and Testing

| Task                       | Command                     |
| -------------------------- | --------------------------- |
| Development server (watch) | `pnpm run start:dev`        |
| Production server          | `pnpm run start:prod`       |
| Debug mode                 | `pnpm run start:debug`      |
| Build                      | `pnpm run build`            |
| Unit tests                 | `pnpm run test:unit`        |
| Integration tests          | `pnpm run test:integration` |
| E2E tests                  | `pnpm run test:e2e`         |
| Test coverage              | `pnpm run test:cov`         |
| Lint (with fix)            | `pnpm run lint`             |
| Format                     | `pnpm run format`           |
| Prisma generate            | `pnpm prisma:generate`      |
| Prisma migrate (dev)       | `pnpm prisma:migrate:dev`   |
| Prisma studio              | `pnpm prisma:studio`        |

Test project configuration (vitest.config.mts): `unit` matches `src/**/*.unit.spec.ts`, `integration` matches `src/**/*.integration.spec.ts`, and `e2e` matches `**/*.e2e.spec.ts`. Integration and e2e tests use Testcontainers for PostgreSQL and Redis.

Docker shortcuts are available in the `Makefile` (`make docker-dev-up`, `make docker-dev-down`, `make setup`, etc.).

## License

Strimo is licensed under the [MIT License](LICENSE).
