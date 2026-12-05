# Security Specification — Majstorteka Firestore Rules

## 1. Data Invariants
1. **Ad Authorship & Server Time**: Every ad in `/jobs/{jobId}` MUST match its document ID (`data.id == jobId`), MUST bind `authorUid == request.auth.uid` on creation, MUST start with `status == 'active'` and `offersCount == 0`, and MUST use `request.time` for `createdAt` and `updatedAt`. `id`, `authorUid`, and `createdAt` are immutable.
2. **Offer Master Gate & Atomicity**: Every offer in `/jobs/{jobId}/offers/{offerId}` MUST reference an existing active parent ad in `/jobs/{jobId}`, MUST bind `authorUid == request.auth.uid`, MUST start with `accepted == false`, and MUST atomically increment `offersCount` and set `lastOfferId` on `/jobs/{jobId}` within the same batch (`getAfter` / `existsAfter`).
3. **Offer PII & Acceptance Isolation**: Offers contain bidder phone numbers; only the parent ad owner (`isJobOwner(jobId)`), the offer creator (`existing().authorUid == request.auth.uid`), or `isAdmin()` can read offers. Only the parent ad owner or `isAdmin()` can accept an offer (`accepted: false -> true`). Once `accepted == true`, non-admins cannot mutate it.
4. **User PII Isolation & Anti-Privilege Escalation**: `/users/{userId}` can ONLY be read by the account owner (`request.auth.uid == userId`) or `isAdmin()`. Users cannot self-assign `isPro = true` or `role = 'admin'`.
5. **Bounded Payloads & Query Enforcer**: All string fields enforce `.size()` bounds; `images` array is capped at 3 items; `allow list` on `/jobs` strictly evaluates `resource.data.status == 'active'` or owner/admin ownership.

## 2. "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Job Write**: Creating `/jobs/job-anon` with `request.auth == null`.
2. **Unverified Email Job Write**: Creating `/jobs/job-unverified` with `request.auth.token.email_verified == false`.
3. **Author UID Spoofing**: Creating `/jobs/job-spoof` with `authorUid: "victim-uid"` when `request.auth.uid == "attacker-uid"`.
4. **Shadow / Ghost Field Injection**: Creating `/jobs/job-ghost` with an extra unlisted key `isVerified: true` or `ownerEmail: "leak@example.com"`.
5. **Self-Featured Privilege Escalation**: Creating `/jobs/job-feat` as a regular user with `isFeatured: true` or `verifiedFirm: true`.
6. **Client Timestamp Tampering**: Creating `/jobs/job-time` with a backdated client `createdAt` instead of `request.time`.
7. **ID Poisoning**: Creating `/jobs/invalid..path$id` or a 500-char document ID failing `isValidId()`.
8. **Cross-Owner Job Hijack Update**: Updating another user's `/jobs/{jobId}` changing `title` or `phone`.
9. **Orphaned Offer Increment**: Updating `/jobs/{jobId}` `offersCount` by +1 without atomically creating `/jobs/{jobId}/offers/{lastOfferId}` in the same batch.
10. **Non-Owner Offer Snooping**: Reading `get` or `list` on `/jobs/{jobId}/offers` when `request.auth.uid` is neither the job owner nor the offer author.
11. **Offer Acceptance Hijack**: Updating `/jobs/{jobId}/offers/{offerId}` with `accepted: true` as the bidder instead of the job owner.
12. **User Self-PRO Escalation**: Creating or updating `/users/{uid}` with `isPro: true` or `role: "admin"` as a standard user.
