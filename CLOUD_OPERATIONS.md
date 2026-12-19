# Production continuity

This public checkout predates the current live application. Use the owner's private Cloud app directory and continuity record for the current deployment target, protected source archive, exact image, secret bindings, validation evidence, and rollback revision. Do not publish those private records or recovered user configuration here.

Before a code change, recover and review the current source in a private working directory. Do not deploy the old `web/` folder over production.

Stage a reviewed source tree or immutable image using:
```sh
python scripts/deploy-candidate.py --project PROJECT_ID --service SERVICE_NAME --region REGION --source /path/to/reviewed-current-app --expected-live-revision CURRENT_PRODUCTION_REVISION
```
Use `--image REGIONAL_ARTIFACT_IMAGE@sha256:DIGEST` instead of `--source` for an existing reviewed image.

The helper checks the expected production revision and stages a candidate with zero production traffic. It omits environment, secret, runtime identity, authentication, and public-access flags so the existing service settings are preserved. Its source-file checks catch the known stale checkout but do not prove complete provenance; review against the current private source.

Test the candidate's sign-in behavior, data connections, and relevant user workflows. Then promote the exact tested revision separately, preserving existing URL tags. Record a rollback target before every change. Do not use `--to-latest` for promotion.

`deploy.bat` delegates to the helper with the same required arguments. The old bulk .env uploader is disabled because it can overwrite working credentials and configuration. For intentional configuration changes, follow the private record and stage explicit per-key updates with no traffic. Do not replace the entire environment from a local .env file.

Preserve existing user eligibility, callback URLs, session credentials, private user mappings, and data identities unless a separately authorized change has been tested. Keep secrets and private source out of this public repository.

## Legacy custom launcher

`deploy-custom.bat` exits with status 2 before reading local files or calling
the cloud CLI. It formerly published the old source with a bulk environment
replacement. For an existing custom service, verify the target, current
serving revision, and source provenance independently. Use the same reviewed
candidate command above, then test before any separately approved promotion.
A missing service needs its own provisioning decision.

Run the offline checks from the repository root with
`python -B -m unittest discover -s tests -p "test_deployment.py"`.
