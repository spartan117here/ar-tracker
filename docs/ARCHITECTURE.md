# Architecture — PSM AR Tracker

PSM AR Tracker is a modular monolith designed to monitor ~4,000+ historical Approval Request (AR) records and continuously synchronize new submissions and updates from Google Sheets into PostgreSQL.

## High-Level Flow

```text
Google Form -> Google Sheets (source of truth)
                    |
                    +--> Historical Import / Scheduled Reconciliation (read-only API)
                    +--> Google Apps Script Webhook (POST /api/v1/webhooks/google-sheets)
                                |
                                v
                   FastAPI Modular Monolith (backend/)
                    - Validation & Auth (JWT + Webhook Secret/HMAC)
                    - Normalizer (1..10+ recipients, JSON parsing)
                    - Content-hash Deduplication & Idempotent Upsert
                    - Revision Lineage & Field-level Activity Audit
                    - Explainable Workflow Interpretation Service
                                |
                                v
                     PostgreSQL (Railway / Docker)
                                |
                                v
                React + Vite + TypeScript Dashboard (frontend/)
```

## Design Choices
- **Modular monolith**: No Redis, Kafka, Kubernetes, or microservices at this stage.
- **Google Sheets remains source of truth**: No write operations against the source Sheet or Form.
- **Gmail automation preserved**: Existing notification emails are untouched to avoid duplicates.
- **PostgreSQL only**: No SQLite in production. Railway URL formats (`postgres://`, `postgresql://`) are auto-normalized to `postgresql+psycopg://`.
