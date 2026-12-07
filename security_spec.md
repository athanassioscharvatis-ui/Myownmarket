# Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every undefined collection/document path under `/databases/{database}/documents` is strictly denied for both read and write.
2. **Public Classroom Catalog Read (Zero PII)**: `/shared_products/{productId}` contains zero PII (no emails, phones, addresses). Both `get` and `list` are permitted only when `resource.data.isPublic == true`.
3. **Verified Educator Writes**: Only authenticated users with `request.auth.token.email_verified == true` may create, update, or delete `/shared_products/{productId}` documents.
4. **Path ID & Schema Integrity**: `productId` must match `^[a-zA-Z0-9_\-]+$`, `size <= 64`, and must equal `incoming().id`. No shadow/extra fields are allowed (`hasAll` + `hasOnly`).
5. **Strict Field Boundaries**:
   - `name`: 1–60 chars
   - `priceCents`: integer, multiple of 10, `10 <= priceCents <= 50000`
   - `image`: string `<= 2048` chars, either `""` or matching `^https://`
   - `tint`, `borderTint`: hex color `^#[0-9a-fA-F]{3,8}$`
   - `isPublic`: strictly `true`
   - `createdByUid`: matches `request.auth.uid` on create and is immutable on update
   - `createdAt`: equals `request.time` on create and is immutable on update
   - `updatedAt`: equals `request.time` on both create and update
6. **Admin & Creator Authorization**: Updates and deletes on `/shared_products/{productId}` are allowed only for the original creator (`existing().createdByUid == request.auth.uid`) or a verified admin (`isAdmin()`).
7. **Admin Role Isolation**: `/admins/{adminId}` is immutable from client SDKs (`allow write: if false;`) and readable only by the matching authenticated user (`request.auth.uid == adminId`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: `auth = null`, valid `SharedProduct` -> `PERMISSION_DENIED`.
2. **Unverified Email Create**: `auth.token.email_verified = false`, valid `SharedProduct` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Create**: `createdByUid = "other_teacher_uid"` != `auth.uid` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Valid payload plus `isAdmin: true` or `extraField: "hack"` -> `PERMISSION_DENIED` (blocked by `keys().hasOnly`).
5. **Path ID Poisoning**: Document path `/shared_products/bad$id!` or `id !== productId` -> `PERMISSION_DENIED`.
6. **Oversized Image / Base64 Blob Injection**: `image = "data:image/jpeg;base64,..."` or `image.size() > 2048` -> `PERMISSION_DENIED`.
7. **Invalid Price Manipulation**: `priceCents = -100`, `priceCents = 0`, `priceCents = 15` (not multiple of 10), or `priceCents = 999999` -> `PERMISSION_DENIED`.
8. **Client-Spoofed Timestamps**: `createdAt = "2020-01-01T00:00:00Z"` != `request.time` -> `PERMISSION_DENIED`.
9. **Immortal Field Mutation on Update**: Non-admin/creator attempts to change `createdByUid`, `createdAt`, or `id` -> `PERMISSION_DENIED`.
10. **Cross-Teacher Overwrite / Delete**: Teacher B (`uid != existing().createdByUid`, not admin) attempts to update or delete Teacher A's product -> `PERMISSION_DENIED`.
11. **Privilege Escalation on `/admins`**: Authenticated user tries to write `/admins/{myUid}` -> `PERMISSION_DENIED`.
12. **Unfiltered / Private Scrape**: `list` query for `isPublic == false` or missing `isPublic == true` check -> `PERMISSION_DENIED`.
