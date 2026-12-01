# Testing and Verification

## Test pyramid
Use focused unit tests for business logic, integration tests for component boundaries and data flows, and end-to-end tests for critical user journeys. Add contract, accessibility, performance, and security tests when justified.

## Before testing
Understand existing scripts and environment. Do not run destructive tests against production. Use safe test data and isolated environments.

## Report
For each check, record exact command or method, whether it actually ran, pass/fail/blocked, relevant output, and known limitations. A successful build does not prove business correctness. A skipped test is not a pass.

## Change review
Check acceptance criteria, edge cases, regressions, migrations, error handling, authorization, observability, and rollback.
