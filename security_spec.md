# Security Specification — GuruPro MPI

## 1. Data Invariants
1. **Strict Ownership**: Every document in `users`, `classes`, `rppDocuments`, `mpiModules`, `attendanceRecords`, `grades`, `journals`, and `schedules` belongs to a single verified teacher (`ownerId == request.auth.uid`).
2. **Master Gate Subcollections**:
   - `classes/{classId}/students/{studentId}` requires parent `/classes/{classId}` to exist and belong to `request.auth.uid`.
   - `mpiModules/{mpiId}/slides/{slideId}` requires parent `/mpiModules/{mpiId}` to exist and belong to `request.auth.uid`.
3. **PII Isolation**: Teacher email/NIP and student phone numbers are only readable by the document owner (`request.auth.uid`). No blanket reads exist.
4. **Immutable Identity & Temporal Integrity**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Strict Key & Size Guards**: Every `create` uses `hasAll()` + `hasOnly()`; every `update` uses `affectedKeys().hasOnly()`; every string/array/number has explicit type and boundary validation.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read** on `/rppDocuments` (`request.auth == null`).
2. **Unverified email write** (`email_verified == false`) on `/classes/c1`.
3. **Identity spoofing** creating `/rppDocuments/r1` with `ownerId: "victim-uid"`.
4. **Shadow field injection** creating `/classes/c1` with extra key `isAdmin: true`.
5. **Cross-tenant list** querying `/grades` where `resource.data.ownerId != request.auth.uid`.
6. **ID poisoning** creating `/rppDocuments/` with a 200-char or symbol-heavy document ID.
7. **Orphan subcollection write** creating `/classes/missing/students/s1` when parent class does not exist.
8. **Foreign subcollection hijack** creating `/mpiModules/otherTeachersMpi/slides/s1`.
9. **Immutable owner mutation** updating `/grades/g1` changing `ownerId`.
10. **Client-forged timestamp** creating `/journals/j1` with `createdAt: "2020-01-01T00:00:00Z"`.
11. **Value poisoning** updating `/grades/g1` with `score: 999` or string score `"A+"`.
12. **Unbounded array abuse** creating `/rppDocuments/r1` with 50 tags (`tags.size() > 10`) or non-string first element.
