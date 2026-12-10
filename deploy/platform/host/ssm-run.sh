#!/usr/bin/env bash
# Runs a local script on the shared-1 host through SSM (AWS-RunShellScript) and prints
# its output. Used for the read-only inspection and for host/route-apply.sh.
#
#   bash deploy/platform/host/ssm-run.sh <script-file> [timeout-seconds]
#
# Needs AWS credentials allowed to send AWS-RunShellScript to the host. The script is
# base64-encoded to avoid quoting problems. SSM keeps only the first ~24 KB of output.
# In Git Bash, keep MSYS_NO_PATHCONV=1 (set below) or "/we360/..." becomes a Windows path.
set -euo pipefail
export MSYS_NO_PATHCONV=1 AWS_CLI_OUTPUT_ENCODING=UTF-8
REGION=ap-south-1
INSTANCE=$(aws ec2 describe-instances --region "$REGION" \
  --filters "Name=tag:we360:host,Values=shared-1" "Name=instance-state-name,Values=running" \
  --query 'Reservations[].Instances[].InstanceId' --output text)
[[ "$INSTANCE" =~ ^i-[0-9a-f]+$ ]] || { echo "expected one running host tagged we360:host=shared-1, found '$INSTANCE'" >&2; exit 1; }

f="$1"; to="${2:-120}"
b64=$(base64 -w0 "$f")
params=$(printf '{"commands":["echo %s | base64 -d > /tmp/we360-probe.sh && bash /tmp/we360-probe.sh; rc=$?; rm -f /tmp/we360-probe.sh; exit $rc"],"executionTimeout":["%s"]}' "$b64" "$to")
cid=$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE" \
  --document-name AWS-RunShellScript --comment "helpdesk: $(basename "$f")" \
  --parameters "$params" --query Command.CommandId --output text)
st=Pending
for _ in $(seq 1 120); do
  sleep 3
  st=$(aws ssm get-command-invocation --region "$REGION" --command-id "$cid" --instance-id "$INSTANCE" --query Status --output text 2>/dev/null || echo Pending)
  case "$st" in Success|Failed|Cancelled|TimedOut) break ;; esac
done
echo "[status: $st  command: $cid]"
aws ssm get-command-invocation --region "$REGION" --command-id "$cid" --instance-id "$INSTANCE" --query StandardOutputContent --output text
err=$(aws ssm get-command-invocation --region "$REGION" --command-id "$cid" --instance-id "$INSTANCE" --query StandardErrorContent --output text)
if [ -n "$err" ] && [ "$err" != None ]; then echo "--- stderr ---"; echo "$err"; fi
[ "$st" = Success ]
