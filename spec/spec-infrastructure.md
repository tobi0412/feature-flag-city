---
title: Infrastructure Architecture and Services
version: 1.0
date_created: 2026-08-25
tags: `infrastructure`, `services`
---

# Introduction

This specification defines the infrastructure topology for Feature Flag City, detailing the external dependencies, persistence layers, and messaging buses required to run the core application.

## 1. Purpose & Scope

The purpose of this document is to explicitly define the infrastructure requirements (Postgres and Redis) needed to deploy and operate the backend application locally and in production. It does not cover frontend CDN hosting or CI/CD pipelines.

## 2. Definitions

- **Postgres**: Relational database used for persistent state storage of the feature flags.
- **Redis**: In-memory data structure store used as an event bus (Pub/Sub) for real-time cluster-wide flag updates.
- **Pub/Sub**: Publish-Subscribe messaging pattern.

## 3. Requirements, Constraints & Guidelines

- **REQ-001**: The system must use a relational database for persistent storage.
- **REQ-002**: The system must use a fast, in-memory message broker to broadcast updates across multiple backend instances.
- **CON-001**: Infrastructure components must be orchestratable via Docker (e.g. `docker-compose`).
- **CON-002**: Persistence volumes must be separated from container lifecycles to prevent data loss on restart.
- **GUD-001**: Secrets (passwords, connection strings) must be injected via environment variables, not hardcoded.

## 4. Interfaces & Data Contracts

- **Postgres Interface**: Standard `lib/pq` TCP connection on port `5432`.
- **Redis Interface**: Standard TCP connection on port `6379`.

## 5. Acceptance Criteria

- **AC-001**: Given the infrastructure is running, When the backend starts, Then it successfully connects to Postgres without connection refused errors.
- **AC-002**: Given the infrastructure is running, When a Redis `PUBLISH` command is issued, Then the backend successfully receives the message.

## 6. Test Automation Strategy

- **Test Levels**: Integration tests using Go `sqlmock` for DB simulation, and full End-to-End (E2E) UI tests using Playwright.
- **Frameworks**: Vitest (Frontend Unit), Go Testing (Backend Unit/Integration), Playwright (Full Stack E2E).

## 7. Rationale & Context

Postgres was chosen for its reliability and strong schema enforcement for the long-term state of flags. Redis was chosen because it natively supports Pub/Sub, which provides the absolute lowest latency for broadcasting state changes to WebSocket clients.

## 8. Dependencies & External Integrations

### Infrastructure Dependencies
- **INF-001**: PostgreSQL 15+ - Required for persistent feature flag storage.
- **INF-002**: Redis 7+ - Required for Pub/Sub real-time event broadcasting.

## 9. Examples & Edge Cases

If the Redis connection drops, the application should gracefully attempt to reconnect without crashing the HTTP server. If Postgres is unavailable at boot, the application should start with an empty state and log a warning.

## 10. Validation Criteria

- Infrastructure can be entirely booted from a cold start using a single orchestration command.
- Data written to Postgres persists across container restarts.

## 11. Related Specifications / Further Reading

- `spec-architecture-backend.md`
- `spec-architecture-frontend-wsclient.md`
