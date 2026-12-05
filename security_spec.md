# Security Specification — SquadPulse Arena

## 1. Data Invariants
1. **PII Isolation**: Email addresses and private notification preferences live exclusively in `/users_private/{userId}` and are readable/writable only by `request.auth.uid == userId`. `/users_public/{userId}` contains zero PII.
2. **Ownership & Identity Integrity**: On `create`, `uid` / `fromUid` / `creatorUid` must strictly equal `request.auth.uid`, and `email_verified` must be `true`.
3. **Immutable Fields & Timestamps**: `createdAt`, `uid`, `creatorUid`, and `fromUid` are immutable after creation. Every `create` requires `createdAt == request.time` and `updatedAt == request.time`; every `update` requires `updatedAt == request.time`.
4. **Atomic Like Integrity**: A `likes/{fromUid}_{toUid}` document cannot be created unless `fromUid != toUid`, the target `users_public/{toUid}` exists, and `users_public/{toUid}.likesReceived` increments by `+1` in the same atomic batch (`getAfter` / `existsAfter`). Conversely, a non-owner cannot update `likesReceived` without creating the matching `likes/{fromUid}_{toUid}` record.
5. **Challenge State Machine**: `challenges/{challengeId}` transitions strictly `open -> accepted -> completed`. Terminal `completed` state locks the challenge against any further updates.
6. **Help Centre Ticket Ownership**: `support_tickets/{ticketId}` is strictly owner-scoped (`uid == request.auth.uid` on create/get/list/delete), initializes with `status == 'open'`, and rejects updates and PII fields.
7. **One-Time Per-Game Review**: `game_reviews/{reviewId}` is keyed strictly by `{uid}_{gameId}`, requires integer `rating` in `1..5`, is owner-scoped, and forbids updates/deletes so a submitted rating cannot be duplicated or tampered with.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Profile**: User A attempts to create `/users_public/userB` with `uid: "userB"`.
2. **Self-Granted Likes**: User A creates `/users_public/userA` with `likesReceived: 999` (must initialize to `0`).
3. **Shadow Ghost Field**: User A updates `/users_public/userA` adding `{ isAdmin: true }`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` tries to create `/users_public/userX`.
5. **PII Snooping**: User A attempts `get` on `/users_private/userB`.
6. **Self-Like Exploit**: User A attempts to create `/likes/userA_userA` with `fromUid: "userA", toUid: "userA"`.
7. **Orphaned Like Without Batch Increment**: User A creates `/likes/userA_userB` without updating `/users_public/userB.likesReceived` in the same batch.
8. **Arbitrary Likes Inflation**: User A updates `/users_public/userB` setting `likesReceived: existing + 50`.
9. **Challenge Status Skip**: User B updates `/challenges/{id}` directly from `open` to `completed`.
10. **Terminal Challenge Tampering**: User A tries to change `winnerUid` after `status == 'completed'`.
11. **Resource Poisoning / Oversized ID**: User A tries to write `/challenges/${'x'.repeat(200)}`.
12. **Client-Forged Timestamp**: User A creates `/challenges/{id}` with `createdAt: new Date(0)` instead of `serverTimestamp()`.
13. **Support Ticket Spoofing / Status Tampering**: User A creates `/support_tickets/t1` with `uid: "userB"` or `status: "resolved"`.
14. **Blanket Support Ticket List / Read**: User A attempts to `get` or `list` `/support_tickets` owned by User B.
15. **Out-of-Bounds / Duplicate Key Review**: User A creates `/game_reviews/custom_id` (mismatching `{uid}_{gameId}`) or `rating: 99`.
