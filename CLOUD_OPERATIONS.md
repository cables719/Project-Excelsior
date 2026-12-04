# FitSync deployment identity

- Production service: `fitsync-web`
- Google Cloud project: `gen-lang-client-0831504524`
- Region: `us-central1`
- Canonical origin: https://fitsync-web-911277083046.us-central1.run.app/

Use the permanent project ID on every Google Cloud command. Project display names and the active CLI project are not deployment targets. `fitsync-custom` is a separate experimental service; its script must never be used as the production deployment path.

Before any release, inspect the live service, its exact revision, immutable image digest, and source build. The default repository branch is not proof that a checkout contains the latest production source. Record a rollback target and validate a no-traffic candidate before routing production traffic.

Preserve the existing Google sign-in configuration, callback origin, Google Sheets identity and spreadsheet, session secret, and budget storage connection. Do not rotate or replace credentials until every consumer and its replacement have been tested. Never print credentials or commit `.env` files.

The December 2026 maintenance edit only pins project IDs in existing scripts. It does not run a deployment, synchronize the repository with the later live image, or change application data. The existing legacy scripts still perform live updates; review their effects before use.
