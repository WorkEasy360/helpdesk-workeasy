# Deploying the helpdesk on the WorkEasy360 platform

Production (`help.workeasy360.com`) runs on the WorkEasy360 platform host `shared-1` as the
Docker Compose project `we-helpdesk`. A push to `main` reaches it through this pipeline:

```
push to main → CI (typecheck, lint, test) → build linux/amd64 images → Amazon ECR
             → SSM WE360-Deploy-helpdesk on shared-1 → platform deploy-project.sh
               (pre-deploy DB backup, migrations, health checks, automatic rollback)
```

No stored AWS keys and no SSH: GitHub Actions exchanges its OIDC token for the short-lived
roles `we360-helpdesk-ci-push` (push to `workeasy360/helpdesk/*` only) and
`we360-helpdesk-deploy` (run this product's two SSM documents on `shared-1` only).
Runtime settings live in Parameter Store under `/we360/prod/helpdesk`, never in the repo.

The rest of `deploy/` (nginx, certbot, `scripts/deploy.sh`) is the earlier single-EC2 setup.
Production no longer uses it.

## Files

| File | What it is |
|---|---|
| `.github/workflows/ci.yml` | Backend `build`, `typecheck`, `test` (no backend lint script yet); frontend `typecheck`, `lint`. On pushes to `main` and on pull requests |
| `.github/workflows/deploy.yml` | Runs after a green CI on a push to `main` (or manually from `main`): builds and pushes the three images (`api`, `worker`, `web`) by digest, deploys through SSM, smoke-tests the public URL |
| `aws/trust-ci-push.json`, `aws/trust-deploy.json` | Trust policies of the two roles, accepting GitHub's immutable OIDC subject next to the classic one |
| `host/ssm-run.sh` | Runs a local script on the host through SSM and prints its output |
| `host/route-apply.sh`, `host/route-undo.sh` | Added (and can remove) the `/socket.io/*` → `api:4000` route in the helpdesk manifest on the host, reloading only helpdesk's gateway route. Applied on 8 December 2026; a second run is refused by its checksum guard |

## Releasing

- **Normal:** merge to `main`. CI runs; when it is green, "Deploy" builds the images for
  that exact commit and deploys them. Follow it in the Actions tab.
- **Redeploy the same commit:** Actions → Deploy → Run workflow (from `main`). Images that
  already exist for the commit are reused (the ECR repositories are tag-immutable).
- **Change a setting:** edit it in Parameter Store under `/we360/prod/helpdesk/...`, then
  redeploy. Every parameter under the path is rendered into the containers' env file.
- **Roll back:** first run `rollback-project.sh --project helpdesk --list` on the host
  (`host/ssm-run.sh`), then run the SSM document `WE360-Rollback-helpdesk`.
- **Logs of a deploy:** the job prints the host output; the whole output is in CloudWatch
  under `/we360/prod/helpdesk/deploy`.

## Outside this repository

- **GitHub admin:** restrict the environment `production` to the `main` branch (the deploy
  role trusts only that environment), and delete the old secrets `EC2_HOST`, `EC2_USER`,
  `EC2_SSH_KEY` and the variable `DOMAIN`.
- **Infrastructure repository:** the trust-policy change (`aws/`) and the `/socket.io/*`
  route in the helpdesk manifest were applied directly on 8 December 2026. The same
  changes must be in `workeasy360-infrastructure`, or the next Terraform apply or manifest
  sync undoes them.

## Things to know

- The deploy health-checks every hostname the manifest routes to a service, bypassing
  gateway redirects. The app must answer on all of them, or the deploy rolls back.
- The gateway is reloaded for helpdesk alone on purpose. `WE360-Gateway-Reload`
  re-renders every product's routes from the manifests on the host, which can apply
  other products' unreviewed route changes. Check with a dry render before using it.
- Every deploy and rollback re-renders `secrets/app.env` from Parameter Store, so change
  settings there, then redeploy. Hand edits on the host are lost.
- Migrations are never reverted by a rollback: keep them backward compatible.
- `rollback-project.sh` rolls back to the newest release before `current`, which may be a
  failed one. Check `--list` first.
- `NEXT_PUBLIC_*` values are baked into the web image at build time from `PUBLIC_URL` in
  `deploy.yml`; it must match the hostname in the platform manifest.
