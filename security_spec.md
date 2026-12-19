# Security Specification — BriefReady Firestore Rules

## 1. Data Invariants
1. Every `/users/{userId}` document is readable and writable strictly by `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`).
2. Every `/briefs/{briefId}` document must have `ownerId == request.auth.uid` on creation, valid IDs, bounded string lengths, bounded arrays, and server-side `request.time` timestamps (`createdAt`, `updatedAt`).
3. Only the brief owner may change `title`, `originalRequest`, `collaboratorEmails`, `priority`, or delete the brief. Collaborators listed in `collaboratorEmails` may update `deliverables`, `questions`, and `updatedAt`.
4. Every `/briefs/{briefId}/comments/{commentId}` subcollection operation enforces the Master Gate via `get(/databases/$(database)/documents/briefs/$(briefId))` so access is synchronously tied to parent brief ownership or collaborator membership.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/users/{uid}` or `/briefs/{briefId}`.
2. Authenticated user with `email_verified: false` attempting to create a brief.
3. User A attempting to create `/briefs/{briefId}` with `ownerId: "user-B"`.
4. User A attempting a `list` query on `/briefs` without filtering by `ownerId` or collaborator membership.
5. User A sending a shadow field `isAdmin: true` inside `/users/{userA}` or `/briefs/{briefId}`.
6. User A attempting to mutate `ownerId` or `createdAt` during an update to `/briefs/{briefId}`.
7. Collaborator attempting to modify `collaboratorEmails` or `originalRequest` or delete the brief.
8. Client submitting a fake future/past `createdAt` or `updatedAt` timestamp instead of `request.time`.
9. Injecting a 500-character invalid document ID containing `/` or spaces.
10. Uploading an oversized `originalRequest` (> 10,000 chars) or > 10 `collaboratorEmails`.
11. User C (not owner and not in `collaboratorEmails`) reading `/briefs/{briefId}` or listing `/briefs/{briefId}/comments`.
12. User A writing a comment under `/briefs/{briefId}/comments/{commentId}` with `authorUid: "user-B"` or `briefId` mismatching the path.
