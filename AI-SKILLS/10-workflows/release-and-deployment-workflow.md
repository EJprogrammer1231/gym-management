# Workflow: Release and Deployment

1. Confirm target, release scope, authorization, and release owner.
2. Check CI/build/test results and known issues.
3. Verify environment configuration and secret availability without printing secrets.
4. Review migration compatibility, backups, health checks, and rollback.
5. Obtain required approval before production changes.
6. Deploy using the approved method.
7. Verify health and critical journeys; monitor logs/metrics.
8. Roll back or escalate if agreed safety signals fail.
9. Record version, time, observed checks, incidents, and follow-ups.
