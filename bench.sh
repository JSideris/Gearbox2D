#!/usr/bin/env bash
# bench.sh — run Gearbox2D benchmarks on the Gear3Games Spot EC2 instance.
#
# Instance: i-0e3275ea70cb7a15a (c6i.xlarge, persistent Spot, us-east-2, account 848005667563)
# The instance is normally STOPPED. This script starts it, does the work over
# SSM (no SSH), moves files through a private S3 staging prefix, and stops the
# instance again on exit (unless --keep-running).
#
# USAGE
#   ./bench.sh update-harness <local-harness-file-or-dir> [--keep-running]
#   ./bench.sh run <local-build-file-or-dir> [--keep-running] [-- <extra harness args...>]
#   ./bench.sh <local-build-file-or-dir> [--keep-running] [-- <extra harness args...>]   (shorthand for run)
#   ./bench.sh status
#   ./bench.sh stop
#   ./bench.sh help
#
# HARNESS CONTRACT (for the agent that writes the harness)
#   Install the harness with:   ./bench.sh update-harness <file-or-dir>
#     - A single file is installed as /opt/gearbox2d-bench/harness/run (made executable).
#     - A directory (or .tar.gz/.tgz) is extracted into /opt/gearbox2d-bench/harness/.
#       It must contain an executable-or-not "run" or "run.sh" at its top level;
#       bench.sh makes it executable. "run" wins if both exist.
#     - The harness persists on the instance's disk across stop/start.
#   Each benchmark:             ./bench.sh run <build-dir | build.tar.gz | binary> [-- args...]
#     bench.sh puts the build in /opt/gearbox2d-bench/runs/<run-id>/build/ and runs:
#         /opt/gearbox2d-bench/harness/run "$BENCH_BUILD_DIR" "$BENCH_RESULTS_FILE" [extra args...]
#     with these environment variables set:
#         BENCH_BUILD_DIR     directory holding the uploaded build
#         BENCH_RESULTS_FILE  where the harness must write its results JSON
#         BENCH_RUN_ID        unique id of this run
#         BENCH_RUN_DIR       /opt/gearbox2d-bench/runs/<run-id>
#     The harness should write a JSON document to $BENCH_RESULTS_FILE (or $2).
#     Its stdout/stderr are captured to run.log. Its exit code becomes bench.sh's exit code.
#     Results come back to bench-results/<timestamp>-<run-id>/ (results.json, run.log, meta.txt).
#     The last line of stdout is:  RESULTS_JSON=<absolute path to local results.json>
#     (only printed when the harness produced results.json).
#   The instance is Amazon Linux 2023 x86_64 with bash, tar, gzip, python3 and the AWS CLI.
#   Anything else the harness needs (node, gcc, ...) should be installed by the harness
#   itself (it runs as root); installed packages persist on disk while stopped.
#
# EXIT CODES
#   0    success
#   1    bench.sh error (usage, transfer, AWS error, harness missing, ...)
#   2    usage error
#   42   SPOT_CAPACITY_UNAVAILABLE — AWS had no Spot capacity to start the instance. Retry later.
#   43   SPOT_INTERRUPTED — the instance was stopped/interrupted by Spot (or stopped
#        unexpectedly) while the job was running. Not a benchmark failure; retry later.
#   other nonzero — the harness's own exit code (results/log are still pulled back).
#
# CONFIG (environment overrides)
#   BENCH_PROFILE=gear3games        BENCH_REGION=us-east-2
#   BENCH_INSTANCE_ID=i-0e3275ea70cb7a15a
#   BENCH_SPOT_REQUEST_ID=sir-dsc24xeh
#   BENCH_ACCOUNT_ID=848005667563   (refuses to run against any other account)
#   BENCH_REMOTE_DIR=/opt/gearbox2d-bench
#   BENCH_S3_BUCKET=gear3games      BENCH_S3_PREFIX=gearbox2d-bench/staging
#   BENCH_RESULTS_DIR=<repo>/bench-results
#   BENCH_BOOT_TIMEOUT=420          seconds to wait for running + SSM Online
#   BENCH_RUN_TIMEOUT=7200          seconds allowed for the harness itself
#   BENCH_POLL=5                    seconds between polls

set -euo pipefail

BENCH_PROFILE="${BENCH_PROFILE:-gear3games}"
BENCH_REGION="${BENCH_REGION:-us-east-2}"
BENCH_INSTANCE_ID="${BENCH_INSTANCE_ID:-i-0e3275ea70cb7a15a}"
BENCH_SPOT_REQUEST_ID="${BENCH_SPOT_REQUEST_ID:-sir-dsc24xeh}"
BENCH_ACCOUNT_ID="${BENCH_ACCOUNT_ID:-848005667563}"
BENCH_REMOTE_DIR="${BENCH_REMOTE_DIR:-/opt/gearbox2d-bench}"
BENCH_S3_BUCKET="${BENCH_S3_BUCKET:-gear3games}"
BENCH_S3_PREFIX="${BENCH_S3_PREFIX:-gearbox2d-bench/staging}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BENCH_RESULTS_DIR="${BENCH_RESULTS_DIR:-$REPO_ROOT/bench-results}"
BENCH_BOOT_TIMEOUT="${BENCH_BOOT_TIMEOUT:-420}"
BENCH_RUN_TIMEOUT="${BENCH_RUN_TIMEOUT:-7200}"
BENCH_POLL="${BENCH_POLL:-5}"

EXIT_SPOT_CAPACITY=42
EXIT_SPOT_INTERRUPTED=43

KEEP_RUNNING=0
STARTED_BY_US=0
EXPECT_RUNNING=0     # set once the instance is confirmed running; unexpected stops after this => 43
WORK_TMP=""
STAGING_KEYS=()      # local bookkeeping of staging objects to delete
RUN_ID=""
REMOTE_RUN_DIR=""

log()  { printf '[bench] %s\n' "$*" >&2; }
die()  { printf '[bench] ERROR: %s\n' "$*" >&2; exit "${2:-1}"; }

aws_() { aws --profile "$BENCH_PROFILE" --region "$BENCH_REGION" "$@"; }

usage() {
  sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]}" | sed '$d' | sed 's/^# \{0,1\}//'
}

# ---------------------------------------------------------------- state helpers

instance_state() {
  aws_ ec2 describe-instances --instance-ids "$BENCH_INSTANCE_ID" \
    --query 'Reservations[0].Instances[0].State.Name' --output text 2>/dev/null || echo unknown
}

spot_status() {
  aws_ ec2 describe-spot-instance-requests --spot-instance-request-ids "$BENCH_SPOT_REQUEST_ID" \
    --query 'SpotInstanceRequests[0].Status.Code' --output text 2>/dev/null || echo unknown
}

ssm_ping() {
  aws_ ssm describe-instance-information \
    --filters "Key=InstanceIds,Values=$BENCH_INSTANCE_ID" \
    --query 'InstanceInformationList[0].PingStatus' --output text 2>/dev/null || echo unknown
}

# Exit 43 if the instance stopped unexpectedly or Spot signalled an interruption.
check_interruption() {
  [ "$EXPECT_RUNNING" = 1 ] || return 0
  local st sp
  st="$(instance_state)"
  sp="$(spot_status)"
  case "$sp" in
    marked-for-stop|marked-for-termination|instance-stopped-by-price|instance-stopped-no-capacity|\
    instance-terminated-by-price|instance-terminated-no-capacity|instance-terminated-by-service)
      EXPECT_RUNNING=0
      printf '[bench] SPOT_INTERRUPTED: Spot request %s status is %s (instance %s). Retry later.\n' \
        "$BENCH_SPOT_REQUEST_ID" "$sp" "$st" >&2
      exit "$EXIT_SPOT_INTERRUPTED" ;;
  esac
  case "$st" in
    stopping|stopped|shutting-down|terminated)
      EXPECT_RUNNING=0
      printf '[bench] SPOT_INTERRUPTED: instance %s is %s (Spot status %s) while the job was in progress. Retry later.\n' \
        "$BENCH_INSTANCE_ID" "$st" "$sp" >&2
      exit "$EXIT_SPOT_INTERRUPTED" ;;
  esac
}

verify_account() {
  local acct
  acct="$(aws_ sts get-caller-identity --query Account --output text 2>/dev/null)" \
    || die "AWS credentials for profile '$BENCH_PROFILE' are not working."
  [ "$acct" = "$BENCH_ACCOUNT_ID" ] \
    || die "profile '$BENCH_PROFILE' is account $acct, expected $BENCH_ACCOUNT_ID. Refusing to continue."
}

ensure_running() {
  local st deadline err
  st="$(instance_state)"
  log "instance $BENCH_INSTANCE_ID is $st"
  case "$st" in
    running) ;;
    pending) ;;
    stopping)
      log "waiting for instance to finish stopping..."
      aws_ ec2 wait instance-stopped --instance-ids "$BENCH_INSTANCE_ID" || true
      st="$(instance_state)"
      [ "$st" = stopped ] || die "instance did not stop (state $st)"
      ;&
    stopped)
      log "starting instance..."
      if ! err="$(aws_ ec2 start-instances --instance-ids "$BENCH_INSTANCE_ID" 2>&1 >/dev/null)"; then
        if grep -qiE 'InsufficientInstanceCapacity|InsufficientCapacity|SpotMaxPriceTooLow|capacity' <<<"$err"; then
          printf '[bench] SPOT_CAPACITY_UNAVAILABLE: could not start %s: %s\n' "$BENCH_INSTANCE_ID" "$err" >&2
          exit "$EXIT_SPOT_CAPACITY"
        fi
        die "start-instances failed: $err"
      fi
      STARTED_BY_US=1 ;;
    *) die "instance is in unexpected state '$st'" ;;
  esac

  deadline=$(( $(date +%s) + BENCH_BOOT_TIMEOUT ))
  while :; do
    st="$(instance_state)"
    if [ "$st" = running ] && [ "$(ssm_ping)" = Online ]; then
      EXPECT_RUNNING=1
      log "instance running and SSM Online"
      return 0
    fi
    # Spot can fail to fulfil after start-instances returned: instance falls back to stopped.
    if [ "$st" = stopped ] || [ "$st" = stopping ]; then
      local sp; sp="$(spot_status)"
      printf '[bench] SPOT_CAPACITY_UNAVAILABLE: instance went to %s while starting (Spot status %s). Retry later.\n' "$st" "$sp" >&2
      exit "$EXIT_SPOT_CAPACITY"
    fi
    [ "$(date +%s)" -lt "$deadline" ] \
      || die "timed out after ${BENCH_BOOT_TIMEOUT}s waiting for running + SSM Online (state $st, ssm $(ssm_ping))"
    sleep "$BENCH_POLL"
  done
}

stop_instance() {
  local st
  EXPECT_RUNNING=0
  st="$(instance_state)"
  case "$st" in
    stopped|stopping) log "instance already $st" ;;
    *)
      log "stopping instance $BENCH_INSTANCE_ID..."
      aws_ ec2 stop-instances --instance-ids "$BENCH_INSTANCE_ID" >/dev/null \
        || log "WARNING: stop-instances failed; check the instance manually" ;;
  esac
}

cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  set +e
  # Remote run dir + S3 staging cleanup (best effort; needs the instance only for the remote dir).
  if [ -n "$REMOTE_RUN_DIR" ] && [ "$(instance_state)" = running ]; then
    ssm_run_quiet "rm -rf '$REMOTE_RUN_DIR'" || true
  fi
  if [ "${#STAGING_KEYS[@]}" -gt 0 ]; then
    local k
    for k in "${STAGING_KEYS[@]}"; do
      aws_ s3 rm "s3://$BENCH_S3_BUCKET/$k" --only-show-errors >/dev/null 2>&1 || true
    done
    [ -n "$RUN_ID" ] && aws_ s3 rm "s3://$BENCH_S3_BUCKET/$BENCH_S3_PREFIX/$RUN_ID/" --recursive --only-show-errors >/dev/null 2>&1
  fi
  [ -n "$WORK_TMP" ] && rm -rf "$WORK_TMP"
  if [ "$KEEP_RUNNING" = 1 ]; then
    log "--keep-running set; leaving instance as is ($(instance_state))"
  elif [ "$STARTED_BY_US" = 1 ] || [ "$EXPECT_RUNNING" = 1 ] || [ -n "$RUN_ID" ]; then
    stop_instance
  fi
  exit "$rc"
}

# ---------------------------------------------------------------- SSM helpers

# Run a shell script (file $1) on the instance, wait up to $2 seconds.
# Prints combined stdout/stderr. Returns the remote exit code, or 1 on SSM failure.
# Sets SSM_LAST_STATUS.
SSM_LAST_STATUS=""
ssm_exec_file() {
  local script="$1" timeout="$2" cid status deadline params
  params="$WORK_TMP/ssm-params.json"
  python3 - "$script" "$timeout" >"$params" <<'PY'
import json, sys
script = open(sys.argv[1]).read()
print(json.dumps({"commands": [script], "executionTimeout": [str(max(30, int(sys.argv[2])))]}))
PY
  cid="$(aws_ ssm send-command --instance-ids "$BENCH_INSTANCE_ID" \
      --document-name AWS-RunShellScript --comment "gearbox2d-bench" \
      --timeout-seconds 600 --parameters "file://$params" \
      --query 'Command.CommandId' --output text)" || return 1
  deadline=$(( $(date +%s) + timeout + 120 ))
  while :; do
    status="$(aws_ ssm get-command-invocation --command-id "$cid" --instance-id "$BENCH_INSTANCE_ID" \
      --query 'Status' --output text 2>/dev/null || echo Pending)"
    case "$status" in
      Pending|InProgress|Delayed) ;;
      *) break ;;
    esac
    check_interruption
    if [ "$(date +%s)" -ge "$deadline" ]; then
      aws_ ssm cancel-command --command-id "$cid" >/dev/null 2>&1 || true
      SSM_LAST_STATUS="Timeout"
      echo "SSM command $cid timed out" >&2
      return 1
    fi
    sleep "$BENCH_POLL"
  done
  SSM_LAST_STATUS="$status"
  aws_ ssm get-command-invocation --command-id "$cid" --instance-id "$BENCH_INSTANCE_ID" \
    --query '[StandardOutputContent,StandardErrorContent]' --output text 2>/dev/null || true
  local rc
  rc="$(aws_ ssm get-command-invocation --command-id "$cid" --instance-id "$BENCH_INSTANCE_ID" \
    --query 'ResponseCode' --output text 2>/dev/null || echo 1)"
  [ "$status" = Success ] && return 0
  [[ "$rc" =~ ^[0-9]+$ ]] && [ "$rc" -ne 0 ] && return "$rc"
  return 1
}

ssm_run_quiet() {
  local f="$WORK_TMP/quiet.sh"
  printf '#!/bin/bash\n%s\n' "$1" >"$f"
  ssm_exec_file "$f" 120 >/dev/null 2>&1
}

# ---------------------------------------------------------------- S3 staging

s3_upload() { # local-file key
  aws_ s3 cp "$1" "s3://$BENCH_S3_BUCKET/$2" --only-show-errors || die "upload to s3://$BENCH_S3_BUCKET/$2 failed"
  STAGING_KEYS+=("$2")
}

# Package $1 (dir | .tar.gz/.tgz | single file) into $2 (tar.gz path).
# mode $3: "build" or "harness". Single files: harness => stored as "run"; build => kept under its own name.
package() {
  local src="$1" out="$2" mode="$3" stage
  stage="$WORK_TMP/pkg-$mode"
  rm -rf "$stage"; mkdir -p "$stage"
  if [ -d "$src" ]; then
    tar -C "$src" -czf "$out" .
  elif [ -f "$src" ]; then
    case "$src" in
      *.tar.gz|*.tgz) cp "$src" "$out" ;;
      *)
        if [ "$mode" = harness ]; then cp "$src" "$stage/run"; else cp "$src" "$stage/$(basename "$src")"; fi
        tar -C "$stage" -czf "$out" . ;;
    esac
  else
    die "not found: $src" 2
  fi
}

new_run_id() {
  RUN_ID="$(date -u +%Y%m%dT%H%M%SZ)-$(head -c4 /dev/urandom | od -An -tx1 | tr -d ' \n')"
}

# ---------------------------------------------------------------- commands

cmd_update_harness() {
  local src="$1" key out
  [ -e "$src" ] || die "harness not found: $src" 2
  verify_account
  WORK_TMP="$(mktemp -d)"
  new_run_id
  trap cleanup EXIT INT TERM
  ensure_running

  out="$WORK_TMP/harness.tar.gz"
  package "$src" "$out" harness
  key="$BENCH_S3_PREFIX/$RUN_ID/harness.tar.gz"
  log "uploading harness ($(du -h "$out" | cut -f1)) to s3://$BENCH_S3_BUCKET/$key"
  s3_upload "$out" "$key"

  cat >"$WORK_TMP/install.sh" <<EOF
#!/bin/bash
set -euo pipefail
R='$BENCH_REMOTE_DIR'
mkdir -p "\$R"
cd /tmp
aws s3 cp 's3://$BENCH_S3_BUCKET/$key' /tmp/gb2d-harness-$RUN_ID.tar.gz --only-show-errors
rm -rf "\$R/harness.new"
mkdir -p "\$R/harness.new"
tar --no-same-owner --no-same-permissions -xzf /tmp/gb2d-harness-$RUN_ID.tar.gz -C "\$R/harness.new"
rm -f /tmp/gb2d-harness-$RUN_ID.tar.gz
cd "\$R/harness.new"
chmod -R go-w .
if [ -f run ]; then chmod +x run; ENTRY=run
elif [ -f run.sh ]; then chmod +x run.sh; ENTRY=run.sh
else echo "HARNESS_INVALID: no 'run' or 'run.sh' at the top level of the harness. Contents:" >&2; ls -la >&2; exit 3
fi
cd "\$R"
rm -rf harness.old
[ -d harness ] && mv harness harness.old
mv harness.new harness
rm -rf harness.old
echo "HARNESS_INSTALLED entry=\$ENTRY"
ls -la "\$R/harness"
test -x "\$R/harness/\$ENTRY"
command -v aws tar gzip python3 >/dev/null && echo "TOOLS_OK: aws tar gzip python3 present"
for t in node gcc g++ cmake; do command -v \$t >/dev/null && echo "tool: \$t \$(\$t --version 2>/dev/null | head -1)" || echo "tool: \$t not installed"; done
EOF
  local rc=0 output
  ssm_exec_file "$WORK_TMP/install.sh" 300 >"$WORK_TMP/output" || rc=$?
  output="$(cat "$WORK_TMP/output")"
  printf '%s\n' "$output" >&2
  if [ "$rc" -ne 0 ]; then
    check_interruption
    die "harness install failed (exit $rc, SSM $SSM_LAST_STATUS)"
  fi
  grep -q HARNESS_INSTALLED <<<"$output" || die "harness install did not confirm success"
  log "harness installed on $BENCH_INSTANCE_ID"
}

cmd_run() {
  local src="$1"; shift
  local extra=("$@")
  [ -e "$src" ] || die "build not found: $src" 2
  verify_account
  WORK_TMP="$(mktemp -d)"
  new_run_id
  REMOTE_RUN_DIR="$BENCH_REMOTE_DIR/runs/$RUN_ID"
  trap cleanup EXIT INT TERM
  ensure_running

  local out key
  out="$WORK_TMP/build.tar.gz"
  package "$src" "$out" build
  key="$BENCH_S3_PREFIX/$RUN_ID/build.tar.gz"
  log "run $RUN_ID: uploading build ($(du -h "$out" | cut -f1)) to s3://$BENCH_S3_BUCKET/$key"
  s3_upload "$out" "$key"

  # Quote extra args safely for the remote shell.
  local extra_q="" a
  for a in "${extra[@]}"; do extra_q+=" $(printf '%q' "$a")"; done

  local rkey_results="$BENCH_S3_PREFIX/$RUN_ID/results.json"
  local rkey_log="$BENCH_S3_PREFIX/$RUN_ID/run.log"
  STAGING_KEYS+=("$rkey_results" "$rkey_log")

  cat >"$WORK_TMP/run.sh" <<EOF
#!/bin/bash
set -uo pipefail
R='$BENCH_REMOTE_DIR'
D='$REMOTE_RUN_DIR'
H=""
[ -f "\$R/harness/run" ] && H="\$R/harness/run"
[ -z "\$H" ] && [ -f "\$R/harness/run.sh" ] && H="\$R/harness/run.sh"
if [ -z "\$H" ] || [ ! -x "\$H" ]; then
  echo "HARNESS_MISSING: no executable \$R/harness/run or run.sh. Run ./bench.sh update-harness first." >&2
  exit 4
fi
mkdir -p "\$D/build"
aws s3 cp 's3://$BENCH_S3_BUCKET/$key' /tmp/gb2d-build-$RUN_ID.tar.gz --only-show-errors || { echo "download failed" >&2; exit 5; }
tar --no-same-owner --no-same-permissions -xzf /tmp/gb2d-build-$RUN_ID.tar.gz -C "\$D/build" || { echo "extract failed" >&2; exit 5; }
rm -f /tmp/gb2d-build-$RUN_ID.tar.gz
export BENCH_BUILD_DIR="\$D/build"
export BENCH_RESULTS_FILE="\$D/results.json"
export BENCH_RUN_ID='$RUN_ID'
export BENCH_RUN_DIR="\$D"
cd "\$D"
set +e
"\$H" "\$BENCH_BUILD_DIR" "\$BENCH_RESULTS_FILE"$extra_q > "\$D/run.log" 2>&1
rc=\$?
set -e
echo "HARNESS_EXIT=\$rc"
aws s3 cp "\$D/run.log" 's3://$BENCH_S3_BUCKET/$rkey_log' --only-show-errors || true
if [ -f "\$BENCH_RESULTS_FILE" ]; then
  aws s3 cp "\$BENCH_RESULTS_FILE" 's3://$BENCH_S3_BUCKET/$rkey_results' --only-show-errors && echo "RESULTS_UPLOADED"
else
  echo "RESULTS_MISSING"
fi
echo "----- run.log (tail) -----"
tail -c 8000 "\$D/run.log"
echo "----- end run.log -----"
exit \$rc
EOF

  local rc=0 output
  log "running harness (timeout ${BENCH_RUN_TIMEOUT}s)..."
  ssm_exec_file "$WORK_TMP/run.sh" "$BENCH_RUN_TIMEOUT" >"$WORK_TMP/output" || rc=$?
  output="$(cat "$WORK_TMP/output")"
  check_interruption

  local stamp local_dir
  stamp="$(date +%Y%m%d-%H%M%S)"
  local_dir="$BENCH_RESULTS_DIR/$stamp-$RUN_ID"
  mkdir -p "$local_dir"
  aws_ s3 cp "s3://$BENCH_S3_BUCKET/$rkey_log" "$local_dir/run.log" --only-show-errors 2>/dev/null \
    || printf '%s\n' "$output" > "$local_dir/run.log"
  local have_results=0
  if aws_ s3 cp "s3://$BENCH_S3_BUCKET/$rkey_results" "$local_dir/results.json" --only-show-errors 2>/dev/null; then
    have_results=1
  fi
  {
    echo "run_id=$RUN_ID"
    echo "instance_id=$BENCH_INSTANCE_ID"
    echo "build_source=$src"
    echo "harness_exit=$rc"
    echo "ssm_status=$SSM_LAST_STATUS"
    echo "finished=$(date -Is)"
  } > "$local_dir/meta.txt"

  printf '%s\n' "$output" >&2
  log "harness exit code: $rc (SSM $SSM_LAST_STATUS); local output: $local_dir"
  if grep -q HARNESS_MISSING <<<"$output"; then
    die "no harness installed on the instance; run ./bench.sh update-harness <file-or-dir>"
  fi
  if [ "$have_results" = 1 ]; then
    ln -sfn "$stamp-$RUN_ID/results.json" "$BENCH_RESULTS_DIR/latest-results.json" 2>/dev/null || true
    echo "RESULTS_JSON=$local_dir/results.json"
  else
    log "WARNING: harness did not produce results.json (see $local_dir/run.log)"
    [ "$rc" -eq 0 ] && rc=1
  fi
  return "$rc"
}

cmd_status() {
  verify_account
  local st sp ssm
  st="$(instance_state)"; sp="$(spot_status)"
  ssm="-"; [ "$st" = running ] && ssm="$(ssm_ping)"
  echo "instance:     $BENCH_INSTANCE_ID ($st)"
  echo "spot request: $BENCH_SPOT_REQUEST_ID ($sp)"
  echo "ssm:          $ssm"
  echo "region:       $BENCH_REGION   profile: $BENCH_PROFILE"
  if [ "$st" = running ] && [ "$ssm" = Online ]; then
    WORK_TMP="$(mktemp -d)"
    printf '#!/bin/bash\nls -la %q/harness 2>/dev/null || echo "no harness installed"\n' "$BENCH_REMOTE_DIR" > "$WORK_TMP/st.sh"
    ssm_exec_file "$WORK_TMP/st.sh" 60 || true
    rm -rf "$WORK_TMP"; WORK_TMP=""
  fi
}

cmd_stop() {
  verify_account
  stop_instance
}

# ---------------------------------------------------------------- main

main() {
  local keep=() args=() extra=() seen_dd=0 a
  for a in "$@"; do
    if [ "$seen_dd" = 1 ]; then extra+=("$a"); continue; fi
    case "$a" in
      --) seen_dd=1 ;;
      --keep-running) KEEP_RUNNING=1 ;;
      -h|--help) args+=(help) ;;
      *) keep+=("$a") ;;
    esac
  done
  args+=("${keep[@]}")
  [ "${#args[@]}" -gt 0 ] || { usage; exit 2; }

  local cmd="${args[0]}"
  case "$cmd" in
    help) usage; exit 0 ;;
    status) cmd_status; exit 0 ;;
    stop) cmd_stop; exit 0 ;;
    update-harness)
      [ "${#args[@]}" -ge 2 ] || die "usage: $0 update-harness <local-harness-file-or-dir> [--keep-running]" 2
      cmd_update_harness "${args[1]}"
      exit 0 ;;
    run)
      [ "${#args[@]}" -ge 2 ] || die "usage: $0 run <local-build-file-or-dir> [--keep-running] [-- args...]" 2
      cmd_run "${args[1]}" "${extra[@]}"
      exit $? ;;
    *)
      if [ -e "$cmd" ]; then
        cmd_run "$cmd" "${extra[@]}"
        exit $?
      fi
      die "unknown command '$cmd' (see $0 help)" 2 ;;
  esac
}

main "$@"
