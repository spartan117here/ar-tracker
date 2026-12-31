# API Documentation — PSM AR Tracker

Base prefix: `/api/v1`. Interactive OpenAPI docs are available at `/docs`.

See [GOOGLE_SHEETS_SYNC.md](GOOGLE_SHEETS_SYNC.md) for webhook details and the full endpoint list below:

- `GET /api/v1/health`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `GET /api/v1/dashboard/overview`
- `GET /api/v1/ar-requests`
- `GET /api/v1/ar-requests/{id}`
- `GET /api/v1/ar-requests/{id}/recipients`
- `GET /api/v1/ar-requests/{id}/history`
- `GET /api/v1/ar-requests/{id}/revisions`
- `GET /api/v1/pending`
- `GET /api/v1/pending/recipients`
- `GET /api/v1/recipients/analytics`
- `GET /api/v1/branches`
- `GET /api/v1/branches/analytics`
- `GET /api/v1/sync/status`
- `GET /api/v1/sync/logs`
- `POST /api/v1/sync/reconcile` (Admin only)
- `POST /api/v1/sync/retry-failed` (Admin only)
- `POST /api/v1/webhooks/google-sheets` (Secret or HMAC-SHA256)
