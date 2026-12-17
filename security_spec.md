# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Verified Identity**: Every read/write outside the connectivity probe `/test/connection` requires `request.auth != null && request.auth.token.email_verified == true`.
2. **No Self-Assigned Roles**: A user cannot assign themselves `principal`, `supervisor`, `teacher`, or `student` in `/users/{uid}` without either matching the bootstrapped Principal email (`seventhdayadventistproject@gmail.com`) or matching a valid `/portalSecrets/{accountKey}` secret hash verified server-side inside `firestore.rules`.
3. **Supervisor Isolation from Finance & Supervisor Creation**: Supervisors can view and manage Teachers, Students, Classes, Subjects, Marks, and Attendance, but are strictly denied read/write access to `/feeStructures`, `/fees`, and `/supervisors` writes.
4. **Teacher Class Scoping**: Teachers can only read/write `/students`, `/attendance`, `/marks`, and `/fees` matching their assigned `classDiv` (and cannot list all school-wide PII or mutate `/classes`, `/subjects`, `/feeStructures`, `/supervisors`, or `/teachers`).
5. **Student / Parent Isolation**: Students can only read their own `/students/{studentId}` record and list `/attendance`, `/marks`, and `/fees` where `resource.data.sid == userDoc().targetId`, with zero write access to academic or financial collections.
6. **Strict Schema & Immutability**: Every collection enforces `keys().hasAll(...)`, `keys().hasOnly(...)`, string `.size()` limits, ID regex validation, server timestamp integrity (`request.time`), and immutable `createdAt`.
7. **Secret Protection**: `/portalSecrets/{accountKey}` is never readable by non-Principals (`allow get, list: if isPrincipal()`), preventing credential hash leakage while still enabling `get()` verification inside `firestore.rules`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Student Read**: Anonymous client attempts `getDocs(collection(db, 'students'))` -> DENIED (`request.auth == null`).
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `setDoc(doc(db, 'students', 's1'), ...)` -> DENIED.
3. **Self-Assigned Principal Escalation**: Non-principal user writes `/users/{uid}` with `{ role: 'principal', accountKey: 'fake', sessionProof: 'fake' }` -> DENIED (`portalSecrets` mismatch).
4. **Ghost Field Shadow Injection**: Authenticated user injects `{ isVerified: true }` on `/students/{id}` -> DENIED (`keys().hasOnly(...)`).
5. **ID Poisoning**: Client writes `/students/` with a 200-char or invalid-char document ID (`../admin`) -> DENIED (`isValidId` fails).
6. **Supervisor Accessing Fees**: Supervisor queries `/fees` or `/feeStructures` -> DENIED.
7. **Supervisor Creating Another Supervisor**: Supervisor writes `/supervisors/sup2` -> DENIED (`isPrincipal()` only).
8. **Teacher Reading Another Class**: Teacher assigned to `10A` queries `/students` with `where('classDiv', '==', '10B')` -> DENIED (`resource.data.classDiv == userDoc().assignedClass`).
9. **Student Mutating Attendance**: Student updates `/attendance/s1_2026-12-16` with `{ ok: true }` -> DENIED.
10. **Blanket List on PortalAccounts**: User executes `getDocs(collection(db, 'portalAccounts'))` -> DENIED (`allow list: if false`).
11. **Marks Overflow / Negative Marks**: Teacher writes `/marks/m1` with `obtained: 120, total: 100` -> DENIED (`obtained <= total`).
12. **Timestamp Spoofing / Immutable Mutation**: User creates `/attendance/a1` with backdated `createdAt` (`!= request.time`) or changes `createdAt` on update -> DENIED.
