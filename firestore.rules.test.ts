/**
 * Security Rule Test Specification (Dirty Dozen Verification Checklist)
 *
 * Run against the Firebase Local Emulator Suite when @firebase/rules-unit-testing
 * is configured locally:
 *   - Unauthenticated creates on /slides, /teachers, /settings, /admins -> PERMISSION_DENIED
 *   - Spoofed admin email with email_verified: false -> PERMISSION_DENIED
 *   - Non-admin verified user updating /teachers/{id} -> PERMISSION_DENIED
 *   - Shadow field injection (e.g. extra key `isFeatured`) on create/update -> PERMISSION_DENIED
 *   - Invalid/javascript:/oversized imageUrl or photoUrl -> PERMISSION_DENIED
 *   - Invalid document ID (>128 chars or special chars) -> PERMISSION_DENIED
 *   - Changing immutable `authorId` or `createdAt` on update -> PERMISSION_DENIED
 *   - Client-forged timestamps (not equal to request.time) -> PERMISSION_DENIED
 *   - Public read/list of inactive drafts (`isActive == false`) -> PERMISSION_DENIED
 *   - Public or non-admin `list` on `/admins` -> PERMISSION_DENIED
 *   - Non-admin self-registration in `/admins/{uid}` -> PERMISSION_DENIED
 *   - Out-of-bounds `sliderIntervalSec` (<3 or >30) -> PERMISSION_DENIED
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated slide create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified admin email spoof', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Non-admin teacher update', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection on slide create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Oversized or javascript: imageUrl poisoning', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Document ID poisoning (>128 chars / invalid chars)', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Immutable authorId tampering on update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Public list/get of inactive draft slides', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Public or non-admin list on /admins', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-admin self-promotion in /admins', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Out-of-range sliderIntervalSec in /settings/site', expected: 'PERMISSION_DENIED' },
] as const;
