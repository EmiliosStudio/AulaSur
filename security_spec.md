# Security Specification — Moodle Centros Málaga (Firestore Rules)

## 1. Data Invariants
1. **Master Gate**: Every subcollection under `/workspaces/{workspaceId}` (`members`, `users`, `courses`, `activities`, `submissions`, `messages`) verifies `isSignedIn()` + `isEmailVerified()` + `isWorkspaceMember(workspaceId)` (or `isWorkspaceOwner(workspaceId)` / `isAdmin()`).
2. **Identity Integrity**: Every document written by a client must carry `authorId == request.auth.uid` on `create`, and `authorId`, `createdAt`, `workspaceId` remain immutable on `update`.
3. **Self-Assigned Privilege Prevention**: A non-owner joining `/workspaces/{workspaceId}/members/{memberId}` can ONLY create their own membership doc (`memberId == request.auth.uid`) with `role == 'member'` and a valid `joinCode` matching the parent workspace's `joinCode`. They cannot set `role: 'owner'`.
4. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).
5. **Strict Size & Array Bounds**: Every string field has explicit `.size()` bounds; every array has explicit `.size() <= MAX` bounds (`enrolledCourseIds <= 50`, `sections <= 20`, `questions <= 40`, `quizAnswers <= 40`).
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
7. **No Blanket Reads / Client Delegation**: `allow list` on `/workspaces` requires `resource.data.ownerId == request.auth.uid` (no unauthenticated or blanket listing of all schools). Subcollection reads require `isWorkspaceMember(workspaceId)` via the bound parent path wildcard.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/workspaces/malaga-emilios/courses/c1` (`request.auth == null`).
2. Unverified email (`email_verified == false`) attempting to create `/workspaces/malaga-emilios`.
3. Shadow field injection (`isVerified: true`) on `/workspaces/malaga-emilios/courses/c1`.
4. Identity spoofing (`authorId: "other-uid"`) when creating an activity.
5. Self-assigned privilege escalation (`role: "owner"`) when joining `/workspaces/malaga-emilios/members/{uid}` as a non-owner.
6. Invalid joinCode (`joinCode: "WRONG"`) when creating a member doc in `/workspaces/malaga-emilios/members/{uid}`.
7. Resource poisoning (2KB string in `title` or `courseId` violating `isValidId()`).
8. Unbounded array attack (`enrolledCourseIds` with 51 items).
9. Mutating immutable `createdAt` or `authorId` on `update`.
10. Backdated/spoofed timestamp (`updatedAt` != `request.time`).
11. Reading another user's `/workspaces/{id}/members/{otherUid}` PII doc when not a member/owner.
12. Deleting `/workspaces/{workspaceId}` by a non-owner member.
