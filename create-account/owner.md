Run `create-production-owner.ps1` from PowerShell. It asks for the production MongoDB URI
and owner password without echoing either value, displays only the database host and name,
and requires explicit confirmation before running the one-time owner bootstrap.

The script requires the project's `server/.env` to contain a valid `SESSION_SECRET`.
The entered production `MONGODB_URI` overrides the local `.env` value only for the
bootstrap process. Never paste the URI or password into chat or source control.
