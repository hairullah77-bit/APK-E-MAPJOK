# Security Specification — E-MAPJOK Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to `request.auth.uid == userId`, requires a verified email (`request.auth.token.email_verified == true`), and restricts `role` to `'guru'` (immutable after creation).
2. No user can list `/users` or read another user's PII (`email`, `nip`).
3. A workspace `/workspaces/{userId}` can only be created, read, or updated by its verified owner (`request.auth.uid == userId`) who has a registered `/users/{userId}` document.
4. Every subcollection document (`students`, `grades`, `history`) under `/workspaces/{userId}` must have `ownerId == request.auth.uid`, a valid ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and a parent workspace verified via `existsAfter()`.
5. Locked grade records (`existing().locked == true`) cannot have scores overwritten unless explicitly unlocked by the owner in an unlock action (`locked: false`).
6. All `createdAt` / `updatedAt` timestamps must match `request.time`, and `createdAt` / `uid` / `ownerId` / `role` are immutable on update.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on `/users/{uid}`**: `auth = null` -> DENIED.
2. **Unverified email write on `/users/{uid}`**: `email_verified = false` -> DENIED.
3. **Cross-user read on `/users/{otherUid}`**: `auth.uid != otherUid` -> DENIED.
4. **Privilege escalation on `/users/{uid}` create**: `{ ..., role: "admin" }` -> DENIED.
5. **Role mutation on `/users/{uid}` update**: updating `role` or `uid` -> DENIED.
6. **Shadow field injection on `/users/{uid}`**: `{ ..., isSuperAdmin: true }` -> DENIED (`hasOnly`).
7. **Blanket list query on `/users`**: `list /users` -> DENIED.
8. **ID poisoning**: document ID > 128 chars or containing spaces/symbols -> DENIED (`isValidId`).
9. **Spoofed `ownerId` in `/workspaces/{uid}/students/{id}`**: `{ ownerId: "other-uid", ... }` -> DENIED.
10. **Forged client timestamp**: `{ ..., updatedAt: "2020-01-01T00:00:00Z" }` -> DENIED (`== request.time`).
11. **Oversized string DoS**: `namaLengkap` > 120 chars or `detail` > 300 chars -> DENIED.
12. **Score manipulation on locked grade**: updating `nilaiAkhir` while `existing().locked == true` without unlocking -> DENIED.
