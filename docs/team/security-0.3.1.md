# Backend 0.3.1: scoped security fixes

This change addresses only the requested backend findings from the 2026-11-02 audit:
AURA-01 (pending email/login challenges after revocation), AURA-02 (Bandit), AURA-03
(auth resource exhaustion), AURA-04 (editing after removal), AURA-07 (message size
and unthrottled edits). Frontend files and other audit findings are outside this patch.

## Authentication and challenge revocation

The auth migration adds server-owned security_version to users and snapshots it in
login/email-change challenges. It consumes all legacy pending challenges associated
with existing accounts; registration challenges remain valid. Users with interrupted
login/email-change flows must request a fresh code after rollout.

Password changes, logout/revocation (including logout-all with a retained current
session), bans through session revocation, and a completed email change invalidate
pending account challenges. Verification and resend reject stale snapshots. Normal
login and registration create sessions through a user-row lock and expected security
version, so revocation between verification and session creation cannot resurrect a
session. Refresh rotation uses the same user-first lock order to avoid a deadlock
against revocation. The retained current session still works after changing password
or logging out other sessions; future authentication reads the updated user version.

## Resource budgets before password hashing

* Public login/registration/code/password/email-change POST routes share a 120/minute
  limit per client IP, enforced before request parsing and Argon2.
* Login additionally allows 10 attempts/minute per normalized email, independent of
  the client IP. Existing email-send limit remains 5/10 minutes.
* Registration validates input and checks email quotas before hashing. Email input
  is limited to 254 UTF-8 bytes; passwords to 1024 bytes, with the existing minimum
  of 8 characters preserved for newly chosen passwords.
* At most four password-work requests run concurrently per auth instance, including
  hashing, verification, missing-user dummy verification, and the internal password
  verification endpoint. Busy requests return 429. Leases are released in an after
  block and monitored for caller crashes.
* Rate increments are serialized. Each limiter stores at most 10,000 keys and removes
  expired entries every minute; it fails closed for new keys while full. Cleanup does
  not rescan the entire map on every rejected request.

Limits are per service instance and reset on restart; they are not a replacement for
network-level protection against volumetric attacks. This deployment uses one auth
instance. Adding replicas requires shared rate budgets if a cluster-wide limit is
needed.

Caddy's auth reverse proxy now overwrites X-Aura-Client-IP with the real network
client and X-Aura-Proxy-Token with INTERNAL_TOKEN. Auth accepts the IP only when that
server-to-server token matches; it never trusts an arbitrary X-Forwarded-For. This
avoids placing all users behind Caddy in one IP bucket. The token remains server-side.
If using a separately maintained Nginx configuration instead of this Caddy gateway,
set these same two upstream headers, overwriting all client-supplied values. Use the
existing INTERNAL_TOKEN only in the server configuration, never VITE_* or HTML. When
headers are missing or invalid, auth falls back to the actual peer IP (safe, but users
behind that proxy share the 120/minute budget). With multiple proxy layers, establish
the real client IP at the trusted edge before forwarding it.

## Chat

Create/update reject text exceeding 16,000 UTF-8 bytes with 422 validation_failed,
before trimming or database writes. Create accepts at most ten attachment entries.
Edits require current write permission in the channel as well as ownership. Removed
members receive 403 and no update event is broadcast. Successful edits share a
10-per-10-second quota per author across all messages; excess returns 429 without
changing or broadcasting the message. Existing creation quota remains 10/10 seconds.
The messaging limiter is atomic, supervised and periodically cleaned as well.
Historical stored messages are preserved; this patch does not truncate existing data.

## Bandit and rollout

All five services require Bandit ~>1.14.1 and lock Bandit 1.14.1. The only accompanying
lockfile upgrade is its required thousand_island 1.5.0 -> 1.6.0. Other dependency
versions remain unchanged as requested.

Deploy the auth migration and rebuilt auth/messaging services, rebuild the other
services with their updated locks, and apply the gateway header configuration. Normal
repository containers run migrations on startup. Coordinate an auth restart with
migration rollout; old auth processes must not continue accepting challenges using
the former validation logic. No production migration, deployment or restart was
performed during this task. The repository deployment workflow uses main; pushing
backend alone does not update the running website.

## Verification

Passed: auth precommit (28 tests), messaging precommit (21), core precommit (47),
media precommit (25), desktop format/compile-with-warnings-as-errors/test (4).
Desktop has no precommit alias. Total: 125 tests.

Regression coverage includes stale-code verify/resend, valid new codes, keeping the
current session, two independent PostgreSQL connections racing verification against
password change, the verify-to-session gap, bounded/atomic rate state, monitored
password-work leases, authenticated proxy IP buckets, rejected oversized messages
(including Unicode), removed members, and edit quotas without side effects. Caddy
configuration parses successfully. Frontend/apps/packages diff is empty.
