/**
 * Payload-First Security TDD verifier mirroring the exact constraints enforced in firestore.rules
 * and firebase-blueprint.json against the Dirty Dozen adversarial payloads.
 */

export interface DirtyDozenContext {
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
  pathId: string;
  op: 'create' | 'update' | 'delete' | 'list' | 'admin_write';
  existing?: Record<string, unknown>;
  incoming?: Record<string, unknown>;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_HEX_RE = /^#[0-9a-fA-F]{3,8}$/;
const VALID_HTTPS_RE = /^https:\/\/.+$/;

const REQUIRED_PRODUCT_KEYS = [
  'id',
  'name',
  'priceCents',
  'image',
  'tint',
  'borderTint',
  'isPublic',
  'createdByUid',
  'createdByLabel',
  'createdAt',
  'updatedAt',
] as const;

export function isValidProductPayload(data: Record<string, unknown>, expectedUid: string): boolean {
  const keys = Object.keys(data);
  if (!REQUIRED_PRODUCT_KEYS.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => (REQUIRED_PRODUCT_KEYS as readonly string[]).includes(k))) return false;

  const {
    id,
    name,
    priceCents,
    image,
    tint,
    borderTint,
    isPublic,
    createdByUid,
    createdByLabel,
    createdAt,
    updatedAt,
  } = data;

  if (typeof id !== 'string' || id.length < 1 || id.length > 64 || !VALID_ID_RE.test(id)) {
    return false;
  }
  if (typeof name !== 'string' || name.trim().length < 1 || name.length > 60) {
    return false;
  }
  if (
    typeof priceCents !== 'number' ||
    !Number.isInteger(priceCents) ||
    priceCents < 10 ||
    priceCents > 50000 ||
    priceCents % 10 !== 0
  ) {
    return false;
  }
  if (
    typeof image !== 'string' ||
    image.length > 2048 ||
    (image !== '' && !VALID_HTTPS_RE.test(image))
  ) {
    return false;
  }
  if (typeof tint !== 'string' || tint.length > 24 || !VALID_HEX_RE.test(tint)) return false;
  if (typeof borderTint !== 'string' || borderTint.length > 24 || !VALID_HEX_RE.test(borderTint)) {
    return false;
  }
  if (isPublic !== true) return false;
  if (typeof createdByUid !== 'string' || createdByUid !== expectedUid) return false;
  if (typeof createdByLabel !== 'string' || createdByLabel.length < 1 || createdByLabel.length > 60) {
    return false;
  }
  if (createdAt !== 'SERVER_TIME' || updatedAt !== 'SERVER_TIME') return false;

  return true;
}

export function evaluateRuleSimulation(ctx: DirtyDozenContext): 'ALLOW' | 'PERMISSION_DENIED' {
  if (ctx.op === 'admin_write') return 'PERMISSION_DENIED';
  if (ctx.op === 'list') {
    return ctx.existing?.isPublic === true ? 'ALLOW' : 'PERMISSION_DENIED';
  }
  if (!ctx.uid || !ctx.emailVerified) return 'PERMISSION_DENIED';
  if (!VALID_ID_RE.test(ctx.pathId) || ctx.pathId.length > 64) return 'PERMISSION_DENIED';

  if (ctx.op === 'delete') {
    if (ctx.existing?.createdByUid === ctx.uid || ctx.isAdmin) return 'ALLOW';
    return 'PERMISSION_DENIED';
  }

  const incoming = ctx.incoming ?? {};
  if (ctx.op === 'create') {
    if (incoming.id !== ctx.pathId) return 'PERMISSION_DENIED';
    return isValidProductPayload(incoming, ctx.uid) ? 'ALLOW' : 'PERMISSION_DENIED';
  }

  // update
  const existing = ctx.existing ?? {};
  const isOwnerOrAdmin = existing.createdByUid === ctx.uid || ctx.isAdmin;
  if (!isOwnerOrAdmin) return 'PERMISSION_DENIED';
  if (
    incoming.id !== existing.id ||
    incoming.createdByUid !== existing.createdByUid ||
    incoming.createdAt !== existing.createdAt
  ) {
    return 'PERMISSION_DENIED';
  }
  return isValidProductPayload(
    { ...incoming, createdAt: 'SERVER_TIME' },
    String(existing.createdByUid)
  )
    ? 'ALLOW'
    : 'PERMISSION_DENIED';
}

const BASE_VALID: Record<string, unknown> = {
  id: 'prod_bananas_1',
  name: 'Μπανάνες',
  priceCents: 180,
  image: 'https://upload.wikimedia.org/wikipedia/commons/8/8a/Banana-Single.jpg',
  tint: '#fef3c7',
  borderTint: '#fde68a',
  isPublic: true,
  createdByUid: 'teacher_1',
  createdByLabel: 'Εκπαιδευτικός',
  createdAt: 'SERVER_TIME',
  updatedAt: 'SERVER_TIME',
};

export const DIRTY_DOZEN_TESTS: Array<{ name: string; ctx: DirtyDozenContext }> = [
  {
    name: '1. Unauthenticated Create',
    ctx: { uid: null, email: null, emailVerified: false, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: BASE_VALID },
  },
  {
    name: '2. Unverified Email Create',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: false, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: BASE_VALID },
  },
  {
    name: '3. UID Spoofing on Create',
    ctx: { uid: 'teacher_2', email: 't2@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: BASE_VALID },
  },
  {
    name: '4. Shadow Field Injection',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: { ...BASE_VALID, ghostAdmin: true } },
  },
  {
    name: '5. Path ID Poisoning',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: true, isAdmin: false, pathId: 'bad$id!', op: 'create', incoming: { ...BASE_VALID, id: 'bad$id!' } },
  },
  {
    name: '6. Base64 / Non-HTTPS Image Injection',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: { ...BASE_VALID, image: 'data:image/png;base64,AAAA' } },
  },
  {
    name: '7. Invalid Price Manipulation',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: { ...BASE_VALID, priceCents: 15 } },
  },
  {
    name: '8. Client-Spoofed Timestamp',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'create', incoming: { ...BASE_VALID, createdAt: '2020-01-01' } },
  },
  {
    name: '9. Immortal Field Mutation on Update',
    ctx: { uid: 'teacher_1', email: 't@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'update', existing: BASE_VALID, incoming: { ...BASE_VALID, createdByUid: 'teacher_2' } },
  },
  {
    name: '10. Cross-Teacher Delete',
    ctx: { uid: 'teacher_2', email: 't2@example.com', emailVerified: true, isAdmin: false, pathId: 'prod_bananas_1', op: 'delete', existing: BASE_VALID },
  },
  {
    name: '11. Privilege Escalation on /admins',
    ctx: { uid: 'teacher_2', email: 't2@example.com', emailVerified: true, isAdmin: false, pathId: 'teacher_2', op: 'admin_write', incoming: { uid: 'teacher_2' } },
  },
  {
    name: '12. Non-Public Scrape Attempt',
    ctx: { uid: null, email: null, emailVerified: false, isAdmin: false, pathId: 'prod_bananas_1', op: 'list', existing: { ...BASE_VALID, isPublic: false } },
  },
];
