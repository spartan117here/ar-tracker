# Security — PSM AR Tracker

- **Authentication**: JWT (`HS256`, configurable secret and expiration) via `Authorization: Bearer <token>`.
- **Password Hashing**: Argon2id via `argon2-cffi`.
- **RBAC**:
  - `administrator`: Full branch view, private messages, sync/reconciliation/retry administration.
  - `agm`: Full branch view, private messages, read-only sync status.
  - `manager`: Scoped to assigned `branch_id`, private messages redacted.
- **Webhook Security**: Disabled by default (`WEBHOOK_ENABLED=false`). When enabled, validates `X-Webhook-Signature` (HMAC-SHA256) or `X-Webhook-Secret` using constant-time comparison (`hmac.compare_digest`).
- **SQL Injection Protection**: SQLAlchemy 2.0 ORM parameterized queries throughout.
- **Secrets Management**: Zero secrets committed; `.env` is ignored in `.gitignore`.
- **Logging**: Structured JSON logs omit raw webhook payloads and credentials.
