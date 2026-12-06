# PitchCraft AI — Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only PII & Account Isolation**: A `UserAccount` document at `/users/{userId}` can only be read or created by the verified authenticated user matching `userId`. Blanket `list` queries on `/users` are strictly denied.
2. **Initial Grant Integrity**: On `UserAccount` creation, `credits` must equal `3`, `plan` must equal `'free'`, `user_id` must equal `request.auth.uid`, and timestamps must equal `request.time`.
3. **Credit & Plan Tamper Resistance**: Clients cannot increment `credits` or self-upgrade `plan` via Firestore writes. On `UserAccount` updates, `plan`, `user_id`, and `created_at` are immutable; `credits` can only remain unchanged or decrement by 1 (`existing().credits - 1` when `existing().credits > 0`).
4. **FreelancerProfile Isolation**: A `FreelancerProfile` document at `/freelancerProfiles/{profileId}` can only be read (`get`), created, updated, or deleted by the verified owner where `profileId == request.auth.uid` and `user_id == request.auth.uid`. List queries require `resource.data.user_id == request.auth.uid`.
5. **Proposal Ownership & Bounded Payloads**: A `Proposal` document at `/proposals/{proposalId}` requires `user_id == request.auth.uid` on create, enforces immutable `user_id` and `created_at` on update, enforces strict enum values for `tone`, `format`, `pricing_model`, and `status`, bounds all strings and lists, and restricts `get`/`list`/`update`/`delete` to the document owner.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/userA`.
2. Verified `userB` attempting `get` on `/users/userA` (PII cross-tenant read).
3. Verified `userA` attempting `list` on `/users` (collection scrape).
4. Verified `userA` creating `/users/userA` with `{ credits: 999, plan: 'pro' }` (grant spoofing).
5. Verified `userA` updating `/users/userA` to increment `credits` from `2` to `10` (credit tampering).
6. Verified `userA` updating `/users/userA` to change `plan` from `'free'` to `'pro'` (plan escalation).
7. Verified `userA` creating `/users/userA` with a ghost field `isAdmin: true` (shadow field injection).
8. Verified `userA` creating `/freelancerProfiles/userB` with `user_id: 'userB'` (identity spoofing).
9. Verified `userA` creating `/proposals/prop1` with `created_at` backdated instead of `request.time` (temporal spoofing).
10. Verified `userB` attempting `list` on `/proposals` without filtering to `user_id == 'userB'` (unscoped query scrape).
11. Verified `userB` attempting `update` or `delete` on `/proposals/propOwnedByA` (cross-tenant mutation).
12. Verified `userA` creating `/proposals/prop1` with a 2KB malformed document ID or `client_job_description` > 15,000 chars (resource poisoning).
