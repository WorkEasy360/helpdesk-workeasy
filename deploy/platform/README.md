# Moving the helpdesk deploy onto the WorkEasy360 platform pipeline

Production (`help.workeasy360.com`) runs on the WorkEasy360 platform host `shared-1` as the
Docker Compose project `we-helpdesk`. Today a release reaches it by a manual run of the
SSM document `WE360-Deploy-helpdesk`. The files here replace that with a pipeline:

```
push to main → CI (typecheck, lint, test) → build linux/amd64 images → Amazon ECR
             → SSM WE360-Deploy-helpdesk on shared-1 → platform deploy-project.sh
               (pre-deploy DB backup, migrations, health checks, automatic rollback)
```

No stored AWS keys and no SSH: GitHub Actions exchanges its OIDC token for the short-lived
roles `we360-helpdesk-ci-push` (push to `workeasy360/helpdesk/*` only) and
`we360-helpdesk-deploy` (run this product's two SSM documents on `shared-1` only).
Runtime settings live in Parameter Store under `/we360/prod/helpdesk`, never in the repo.

**These are drafts. Nothing in this folder runs by itself.** The workflows only take
effect once they are moved into `.github/workflows/`, which must wait for the steps below.

## Files

| File | What it is |
|---|---|
| `workflows/ci.yml` | New CI: backend `build`, `typecheck`, `lint`, `test`; frontend `typecheck`, `lint`. On pushes to `main` and on pull requests |
| `workflows/deploy.yml` | Replaces `.github/workflows/deploy.yml`. Runs after a green CI on a push to `main` (or manually from `main`): builds and pushes the three images by digest, deploys through SSM, smoke-tests the public URL |
| `aws/trust-ci-push.json`, `aws/trust-deploy.json` | Trust policies for the two roles, accepting GitHub's immutable OIDC subject next to the classic one |
| `host/route-apply.sh` | Adds the `/socket.io/*` → `api:4000` route to the helpdesk manifest on the host and reloads **only** helpdesk's gateway route |
| `host/route-undo.sh` | Restores the two files `route-apply.sh` changed and reloads the gateway |
| `host/ssm-run.sh` | Runs a local script on the host through SSM and prints its output |

## Status (8 December 2026)

Already applied in AWS and on the host:

- [x] Both role trust policies updated (`aws/trust-*.json`). Before this, every GitHub
      run would have been denied: the repository sends immutable OIDC subjects
      (`repo:WorkEasy360@<org id>/helpdesk-workeasy@<repo id>:…`).
- [x] Removed the stray parameters `/we360/prod/helpdesk/app/CI` and `.../PNPM_HOME`
      (they equalled the images' own `ENV`, so nothing changes at runtime).
- [x] Realtime route live (`host/route-apply.sh`). `/socket.io/` now reaches the API, so
      live updates, live chat and the session-ended sign-out work in production.
      Running the script again is refused by its checksum guard.

Still to do, in this order:

1. **GitHub admin:** create the environment `production` with deployment branches
   restricted to `main`. The deploy role trusts only that environment.
2. **GitHub admin:** disable the current "Deploy" workflow (Actions → Deploy → Disable).
   It still deploys over SSH to a host that no longer runs, and would fire on the next
   push to `main`.
3. **Merge PR #5** (`feat/workeasy360-sso-go-live`). Production already runs its head
   commit (`ff0fda3`) and its three migrations are already applied, so `main` must contain
   it before anything is deployed from `main`. **Deploying `main` without it would roll
   back WorkEasy360 sign-in and its security fixes.**
4. On top of the new `main`: move `workflows/ci.yml` and `workflows/deploy.yml` into
   `.github/workflows/`, run the CI commands locally, then re-enable "Deploy" and push.
   The first green CI deploys automatically.
5. Verify: `current/images.env` on the host matches the ECR digests for the commit;
   `verify-deployment.sh --project helpdesk --public` reports 0 failures;
   `/var/log/we360/deployments.jsonl` shows `SUCCESS`.
6. **GitHub admin:** delete the old secrets `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY` and the
   variable `DOMAIN`.
7. **Infrastructure repository:** the trust-policy change and the manifest route were
   applied directly. The same changes must go into `workeasy360-infrastructure`, or the
   next Terraform apply or manifest sync undoes them.

## Things to know

- The gateway is reloaded for helpdesk alone on purpose. `WE360-Gateway-Reload`
  re-renders every product's routes from the manifests on the host, which can apply
  other products' unreviewed route changes. Check with a dry render before using it.
- Every deploy and rollback re-renders `secrets/app.env` from Parameter Store, so change
  settings there, then redeploy. Hand edits on the host are lost.
- Migrations are never reverted by a rollback: keep them backward compatible.
- Before `WE360-Rollback-helpdesk`, run `rollback-project.sh --project helpdesk --list`
  on the host: it rolls back to the newest release before `current`, which may be a
  failed one.
