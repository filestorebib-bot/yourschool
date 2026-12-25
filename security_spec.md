# Security Specification — Alderbrook Academy

## Data Invariants
1. **Default-Deny Safety Net**: Every path outside explicitly matched collections (`/settings/{settingId}`, `/slides/{slideId}`, `/teachers/{teacherId}`, `/admins/{adminId}`) denies all reads and writes.
2. **Verified Admin Only Writes**: All mutations across `/settings`, `/slides`, `/teachers`, and `/admins` require `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped owner email (`filestore.bib@gmail.com`) or an existing record at `/admins/$(request.auth.uid)`.
3. **Public Read Scoping**: Unauthenticated visitors may read `/settings/site`, and may `get` / `list` only published records (`isActive == true`) in `/slides` and `/teachers`. Hidden drafts (`isActive == false`) are strictly restricted to verified admins.
4. **Public Directory Contact Note**: The school Teachers page is explicitly specified to display teacher photo, name, and contact publicly. No private user account PII collection is exposed. `/admins` documents contain administrator emails and are never publicly readable or listable.
5. **Path Variable & Payload Hardening**: Every single-document operation enforces `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). Every string validates type and exact size boundaries matching `firebase-blueprint.json`. No shadow fields are permitted (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update).
6. **Temporal & Author Integrity**: `createdAt` and `updatedAt` must equal `request.time`. On update, `createdAt` and `authorId` are strictly immutable.

## The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated slide create**: No auth token, POST to `/slides/slide_1`.
2. **Unverified admin email spoof**: Auth token has `email: "filestore.bib@gmail.com"` with `email_verified: false`.
3. **Non-admin authenticated teacher update**: Verified random user tries to modify `/teachers/teacher_1`.
4. **Shadow field injection on slide create**: Admin creates slide including `"isFeatured": true`.
5. **Oversized imageUrl poisoning**: Admin sets `imageUrl` to a 3000-character string or `javascript:alert(1)`.
6. **ID poisoning attack**: Admin attempts create on `/slides/` with a 200-character ID containing spaces/symbols.
7. **Immutable authorId tampering**: Admin updates slide changing `authorId` from original UID to another UID.
8. **Client-forged timestamp**: Admin creates teacher with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Public draft leak query**: Unauthenticated client executes `list` on `/slides` without `where('isActive', '==', true)` (or reads hidden slide `isActive: false`).
10. **Public admin list scraping**: Unauthenticated or non-admin user runs `list` on `/admins`.
11. **Self-promotion attack**: Non-admin authenticated user creates `/admins/{theirOwnUid}` with their own UID.
12. **Invalid settings interval**: Admin updates `/settings/site` with `sliderIntervalSec: 0` or `sliderIntervalSec: 999`.
