import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { fromCents, toCents } from './data/products';
import type { Product } from './types/supermarket';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const ADMIN_EMAIL = 'athanassios.charvatis@gmail.com';

// Verbatim structural constraints matching firebase-blueprint.json & firestore.rules
export const PRODUCT_CONSTRAINTS = {
  idMaxLength: 64,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  nameMinLength: 1,
  nameMaxLength: 60,
  minPriceCents: 10,
  maxPriceCents: 50000,
  imageMaxLength: 2048,
  httpsUrlPattern: /^https:\/\/.+$/,
  hexMaxLength: 24,
  hexPattern: /^#[0-9a-fA-F]{3,8}$/,
  createdByLabelMaxLength: 60,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInTeacherWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutTeacher(): Promise<void> {
  await signOut(auth);
}

export function isTeacherAdmin(user: User | null): boolean {
  if (!user || !user.emailVerified) return false;
  return user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function canEditSharedProduct(product: Product, user: User | null): boolean {
  if (!user || !user.emailVerified || !product.isShared) return false;
  return product.createdByUid === user.uid || isTeacherAdmin(user);
}

function buildSafeTeacherLabel(user: User): string {
  const raw = (user.displayName || '').trim();
  const safe = raw.slice(0, PRODUCT_CONSTRAINTS.createdByLabelMaxLength).trim();
  return safe.length >= 1 ? safe : 'Εκπαιδευτικός';
}

export function buildSharedProductId(name: string): string {
  const asciiSlug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  const candidate = `p_${asciiSlug ? `${asciiSlug}_` : ''}${ts}_${rand}`;
  return candidate.slice(0, PRODUCT_CONSTRAINTS.idMaxLength);
}

const SHARED_PRODUCTS_COLLECTION = 'shared_products';

export function subscribeSharedProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, SHARED_PRODUCTS_COLLECTION),
    where('isPublic', '==', true),
    limit(80)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = [];
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        if (
          typeof data.id !== 'string' ||
          typeof data.name !== 'string' ||
          typeof data.priceCents !== 'number'
        ) {
          continue;
        }
        const createdAtMs =
          data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
        items.push({
          id: data.id,
          name: data.name,
          price: fromCents(data.priceCents),
          image: typeof data.image === 'string' ? data.image : '',
          tint: typeof data.tint === 'string' ? data.tint : '#eef2ff',
          borderTint: typeof data.borderTint === 'string' ? data.borderTint : '#c7d2fe',
          isShared: true,
          createdByUid: typeof data.createdByUid === 'string' ? data.createdByUid : undefined,
          createdByLabel:
            typeof data.createdByLabel === 'string' ? data.createdByLabel : undefined,
          createdAtMs,
        });
      }
      items.sort((a, b) => (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_PRODUCTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface CreateSharedProductInput {
  name: string;
  price: number;
  image: string;
  tint: string;
  borderTint: string;
}

export async function createSharedProduct(input: CreateSharedProductInput): Promise<Product> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Χρειάζεται σύνδεση με Google για να προσθέσετε προϊόν στο κοινό κατάστημα.');
  }

  const trimmedName = input.name.trim().slice(0, PRODUCT_CONSTRAINTS.nameMaxLength);
  if (trimmedName.length < PRODUCT_CONSTRAINTS.nameMinLength) {
    throw new Error('Γράψτε έναν τίτλο προϊόντος.');
  }

  const snappedCents = Math.min(
    PRODUCT_CONSTRAINTS.maxPriceCents,
    Math.max(PRODUCT_CONSTRAINTS.minPriceCents, Math.round(toCents(input.price) / 10) * 10)
  );

  let safeImage = input.image.trim();
  if (safeImage !== '') {
    if (
      !PRODUCT_CONSTRAINTS.httpsUrlPattern.test(safeImage) ||
      safeImage.length > PRODUCT_CONSTRAINTS.imageMaxLength
    ) {
      throw new Error('Το URL της εικόνας πρέπει να ξεκινά με https:// και να είναι έως 2048 χαρακτήρες.');
    }
  }

  const tint = PRODUCT_CONSTRAINTS.hexPattern.test(input.tint) ? input.tint : '#eef2ff';
  const borderTint = PRODUCT_CONSTRAINTS.hexPattern.test(input.borderTint)
    ? input.borderTint
    : '#c7d2fe';

  const id = buildSharedProductId(trimmedName);
  const createdByLabel = buildSafeTeacherLabel(user);
  const docPath = `${SHARED_PRODUCTS_COLLECTION}/${id}`;

  try {
    await setDoc(doc(db, SHARED_PRODUCTS_COLLECTION, id), {
      id,
      name: trimmedName,
      priceCents: snappedCents,
      image: safeImage,
      tint,
      borderTint,
      isPublic: true,
      createdByUid: user.uid,
      createdByLabel,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return {
    id,
    name: trimmedName,
    price: fromCents(snappedCents),
    image: safeImage,
    tint,
    borderTint,
    isShared: true,
    createdByUid: user.uid,
    createdByLabel,
    createdAtMs: Date.now(),
  };
}

export async function updateSharedProductPrice(
  productId: string,
  nextPrice: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  if (!PRODUCT_CONSTRAINTS.idPattern.test(productId)) return;

  const snappedCents = Math.min(
    PRODUCT_CONSTRAINTS.maxPriceCents,
    Math.max(PRODUCT_CONSTRAINTS.minPriceCents, Math.round(toCents(nextPrice) / 10) * 10)
  );
  const docPath = `${SHARED_PRODUCTS_COLLECTION}/${productId}`;

  try {
    await updateDoc(doc(db, SHARED_PRODUCTS_COLLECTION, productId), {
      priceCents: snappedCents,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteSharedProduct(productId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Χρειάζεται σύνδεση με Google για διαγραφή προϊόντος.');
  }
  if (!PRODUCT_CONSTRAINTS.idPattern.test(productId)) return;

  const docPath = `${SHARED_PRODUCTS_COLLECTION}/${productId}`;
  try {
    await deleteDoc(doc(db, SHARED_PRODUCTS_COLLECTION, productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
