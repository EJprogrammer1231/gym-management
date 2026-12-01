# Production Deployment and Operations

## Before release
Confirm target environment, authorized scope, configuration, secrets, build artifacts, migrations, backups, health checks, monitoring, maintenance window, and rollback plan.

## Release
Use a repeatable pipeline where available. Prefer reversible, staged releases for high-risk changes. Verify health and critical journeys after release. Keep credentials out of logs and output.

## Operations
Define service health indicators, logs, metrics, alerts, incident ownership, backup/restore tests, and data recovery objectives. Monitor real outcomes rather than assuming deployment succeeded.

## Approval
Production releases, DNS changes, destructive migrations, and changes likely to cause downtime require explicit authorization. If unavailable, prepare a release plan and stop before the consequential action.
