import { ELECTROMART_PRODUCTS } from '../data/catalogSeed.ts';
import type {
  AdminMetaResponse,
  AuthUser,
  CartItem,
  CartSummary,
  CatalogResponse,
  CouponValidationResponse,
  Order,
  OrderItem,
  OrderStage,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductDetailResponse,
  ProductReview,
  UserRole,
} from '../types.ts';
import type { CatalogQueryParams } from './api.ts';
import { ApiError } from './apiError.ts';

const STORAGE_KEY = 'ajomart_local_store_v1';

interface StoredUser {
  id: number;
  name: string;
  email: string;
  passwordHash: string | null;
  role: UserRole;
  createdAt: string;
}

interface StoredCoupon {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderCents: number;
  active: boolean;
}

interface StoredOtp {
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

interface LocalStoreState {
  version: 1;
  nextUserId: number;
  nextProductId: number;
  nextOrderId: number;
  nextOrderItemId: number;
  nextReviewId: number;
  activeUserId: number | null;
  users: StoredUser[];
  products: Product[];
  reviews: ProductReview[];
  cartsByUserId: Record<string, Array<{ productId: number; quantity: number }>>;
  orders: Order[];
  coupons: StoredCoupon[];
  otps: Record<string, StoredOtp>;
}

const DEFAULT_COUPONS: StoredCoupon[] = [
  {
    code: 'ELECTRO10',
    discountType: 'percent',
    discountValue: 10,
    minOrderCents: 199900,
    active: true,
  },
  {
    code: 'SAVE2000',
    discountType: 'flat',
    discountValue: 200000,
    minOrderCents: 1999900,
    active: true,
  },
  {
    code: 'MEGA5000',
    discountType: 'flat',
    discountValue: 500000,
    minOrderCents: 4999900,
    active: true,
  },
];

const INITIAL_REVIEWS: Array<{
  slug: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
}> = [
  {
    slug: 'samsung-galaxy-s24-ultra-5g',
    authorName: 'Arjun Mehta',
    rating: 5,
    title: 'Anti-reflective display and S-Pen are unmatched',
    comment:
      'Outdoor legibility is noticeably better than any previous flagship I have owned. Battery easily gets through a heavy workday with 30% left.',
  },
  {
    slug: 'apple-iphone-15-pro-max',
    authorName: 'Claire Bennett',
    rating: 5,
    title: 'Titanium weight reduction is immediately obvious',
    comment:
      'Switching to USB-C and the lighter titanium chassis makes this the most comfortable Pro Max yet. 5x optical zoom stays crisp.',
  },
  {
    slug: 'apple-macbook-air-m3',
    authorName: 'Devon Brooks',
    rating: 5,
    title: 'Silent, cold, and lasts all day on battery',
    comment:
      'Compiles TypeScript projects and runs Figma simultaneously without skipping a beat. Dual external monitor support in clamshell mode works great.',
  },
  {
    slug: 'sony-bravia-xr-55-oled',
    authorName: 'Priya Nair',
    rating: 5,
    title: 'Reference-grade blacks and surprisingly good built-in audio',
    comment:
      'Acoustic Surface Audio+ genuinely tracks dialogue on screen. Movie nights in a dim room look extraordinary.',
  },
  {
    slug: 'sony-wh-1000xm5-headphones',
    authorName: 'Marcus Vance',
    rating: 5,
    title: 'Essential for flights and open-office focus',
    comment:
      'Active noise cancellation eliminates cabin rumble cleanly and multipoint switching between my laptop and phone is seamless.',
  },
  {
    slug: 'canon-eos-r50-mirrorless',
    authorName: 'Elena Rostova',
    rating: 5,
    title: 'Compact creator powerhouse with razor-sharp autofocus',
    comment:
      'Eye tracking locks on instantly for both stills and 4K video. Lightweight enough to carry every day.',
  },
  {
    slug: 'sony-playstation-5-slim',
    authorName: 'Lucas Kim',
    rating: 5,
    title: 'Near-instant load times and DualSense haptics',
    comment:
      'Smaller footprint fits easily inside a standard media console, and the 1TB SSD gives plenty of breathing room.',
  },
  {
    slug: 'breville-barista-express-espresso',
    authorName: 'Hannah Cole',
    rating: 5,
    title: 'Consistent espresso extraction right out of the box',
    comment:
      'Having the burr grinder integrated saves counter space and the PID temperature stability gives reliable crema every morning.',
  },
];

let memoryState: LocalStoreState | null = null;

function createInitialState(): LocalStoreState {
  const now = new Date().toISOString();
  const seededProducts: Product[] = ELECTROMART_PRODUCTS.map((p, index) => ({
    id: index + 1,
    slug: p.slug,
    modelNumber: p.modelNumber,
    title: p.title,
    brand: p.brand,
    category: p.category,
    subCategory: p.subCategory,
    description: p.description,
    mrpPriceCents: p.mrpPriceCents,
    sellingPriceCents: p.sellingPriceCents,
    discountPercent: p.discountPercent,
    rating: p.rating,
    reviewCount: p.reviewCount,
    stockQuantity: p.stockQuantity,
    warrantyInfo: p.warrantyInfo,
    keySpecs: { ...p.keySpecs },
    imageUrl: p.imageUrl,
    galleryImages: [...p.galleryImages],
    featured: p.featured,
    createdAt: now,
    updatedAt: now,
  }));

  const idBySlug = new Map(seededProducts.map((p) => [p.slug, p.id]));
  const seededReviews: ProductReview[] = [];
  let reviewId = 1;
  for (const r of INITIAL_REVIEWS) {
    const productId = idBySlug.get(r.slug);
    if (!productId) continue;
    seededReviews.push({
      id: reviewId++,
      productId,
      userId: null,
      authorName: r.authorName,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      verifiedPurchase: true,
      createdAt: now,
    });
  }

  return {
    version: 1,
    nextUserId: 1,
    nextProductId: seededProducts.length + 1,
    nextOrderId: 1,
    nextOrderItemId: 1,
    nextReviewId: reviewId,
    activeUserId: null,
    users: [],
    products: seededProducts,
    reviews: seededReviews,
    cartsByUserId: {},
    orders: [],
    coupons: DEFAULT_COUPONS,
    otps: {},
  };
}

function loadState(): LocalStoreState {
  if (memoryState) return memoryState;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStoreState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.products)) {
        memoryState = parsed;
        return memoryState;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  memoryState = createInitialState();
  saveState(memoryState);
  return memoryState;
}

function saveState(state: LocalStoreState): void {
  memoryState = state;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Keep memoryState even if localStorage quota or private mode fails
  }
}

function toAuthUser(u: StoredUser): AuthUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === 'Admin' ? 'Admin' : 'User',
    createdAt: u.createdAt,
  };
}

function randomHex(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic FNV-1a mix if subtle is unavailable in plain non-localhost HTTP
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

async function hashLocalSecret(password: string): Promise<string> {
  const salt = randomHex(16);
  const hash = await sha256Hex(`${salt}:${password}`);
  return `${salt}:${hash}`;
}

async function verifyLocalSecret(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expected] = parts;
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}:${password}`);
  return actual === expected;
}

function requireActiveUser(state: LocalStoreState): StoredUser {
  if (!state.activeUserId) {
    throw new ApiError('Authentication required. Please log in.', 401);
  }
  const found = state.users.find((u) => u.id === state.activeUserId);
  if (!found) {
    state.activeUserId = null;
    saveState(state);
    throw new ApiError('Authentication required. Please log in.', 401);
  }
  return found;
}

function requireAdminUser(state: LocalStoreState): StoredUser {
  const user = requireActiveUser(state);
  if (user.role !== 'Admin') {
    throw new ApiError('You do not have permission to access this resource.', 403);
  }
  return user;
}

function hydrateCart(state: LocalStoreState, userId: number): CartSummary {
  const entries = state.cartsByUserId[String(userId)] || [];
  const productById = new Map(state.products.map((p) => [p.id, p]));
  const items: CartItem[] = [];
  let mrpTotalCents = 0;
  let subtotalCents = 0;

  for (const entry of entries) {
    const product = productById.get(entry.productId);
    if (!product) continue;
    const qty = Math.min(product.stockQuantity, entry.quantity);
    if (qty <= 0) continue;
    items.push({ productId: product.id, quantity: qty, product });
    mrpTotalCents += product.mrpPriceCents * qty;
    subtotalCents += product.sellingPriceCents * qty;
  }

  return {
    items,
    mrpTotalCents,
    subtotalCents,
    discountTotalCents: Math.max(0, mrpTotalCents - subtotalCents),
  };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

// ==========================================
// Authentication & Admin Claim
// ==========================================

export async function localGetCurrentUser(): Promise<{ user: AuthUser }> {
  const state = loadState();
  const user = requireActiveUser(state);
  return { user: toAuthUser(user) };
}

export async function localSignUpUser(payload: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ message: string; user: AuthUser }> {
  const name = payload.name.trim();
  const email = payload.email.trim().toLowerCase();

  if (name.length < 2 || name.length > 80) {
    throw new ApiError('Please enter your full name (at least 2 characters).', 400, 'name');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError('Please enter a valid email address.', 400, 'email');
  }
  if (
    payload.password.length < 8 ||
    !/[A-Z]/.test(payload.password) ||
    !/[a-z]/.test(payload.password) ||
    !/\d/.test(payload.password)
  ) {
    throw new ApiError(
      'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      400,
      'password',
    );
  }
  if (payload.password !== payload.confirmPassword) {
    throw new ApiError('Passwords do not match.', 400, 'confirmPassword');
  }

  const state = loadState();
  if (state.users.some((u) => u.email === email)) {
    throw new ApiError(
      'An account with this email address already exists. Please log in instead.',
      409,
      'email',
    );
  }

  const created: StoredUser = {
    id: state.nextUserId++,
    name,
    email,
    passwordHash: await hashLocalSecret(payload.password),
    role: 'User',
    createdAt: new Date().toISOString(),
  };
  state.users.push(created);
  state.activeUserId = created.id;
  saveState(state);

  return {
    message: 'Your Ajo Mart account has been created.',
    user: toAuthUser(created),
  };
}

export async function localLogInUser(payload: {
  email: string;
  password: string;
}): Promise<{ message: string; user: AuthUser }> {
  const email = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError('Please enter a valid email address.', 400, 'email');
  }
  if (!payload.password) {
    throw new ApiError('Please enter your password.', 400, 'password');
  }

  const state = loadState();
  const user = state.users.find((u) => u.email === email);
  if (!user || !user.passwordHash) {
    throw new ApiError('Invalid email address or password.', 401);
  }

  const ok = await verifyLocalSecret(payload.password, user.passwordHash);
  if (!ok) {
    throw new ApiError('Invalid email address or password.', 401);
  }

  state.activeUserId = user.id;
  saveState(state);

  return {
    message: 'Welcome back to Ajo Mart.',
    user: toAuthUser(user),
  };
}

export async function localLogOutUser(): Promise<{ message: string }> {
  const state = loadState();
  state.activeUserId = null;
  saveState(state);
  return { message: 'You have been signed out.' };
}

export async function localRequestOtpCode(emailRaw: string): Promise<{
  message: string;
  previewCode: string;
  expiresInSeconds: number;
}> {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError('Please enter a valid email address.', 400, 'email');
  }

  const state = loadState();
  const now = Date.now();
  for (const [k, rec] of Object.entries(state.otps)) {
    if (rec.expiresAt < now) {
      delete state.otps[k];
    }
  }

  const rand =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? 100000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 900000)
      : Math.floor(100000 + Math.random() * 900000);
  const code = String(rand);

  state.otps[email] = {
    codeHash: await sha256Hex(`${email}:${code}`),
    expiresAt: now + 10 * 60 * 1000,
    attempts: 0,
  };
  saveState(state);

  return {
    message: `6-digit VIP security code generated for ${email}.`,
    previewCode: code,
    expiresInSeconds: 600,
  };
}

export async function localVerifyOtpCode(payload: {
  email: string;
  otp: string;
  name?: string;
}): Promise<{ message: string; user: AuthUser }> {
  const email = payload.email.trim().toLowerCase();
  const otp = payload.otp.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError('Please enter a valid email address.', 400, 'email');
  }
  if (!/^\d{6}$/.test(otp)) {
    throw new ApiError('Please enter a valid 6-digit verification code.', 400, 'otp');
  }

  const state = loadState();
  const rec = state.otps[email];
  if (!rec || rec.expiresAt < Date.now()) {
    delete state.otps[email];
    saveState(state);
    throw new ApiError(
      'Your 6-digit OTP has expired or was not requested. Please request a new code.',
      401,
      'otp',
    );
  }
  if (rec.attempts >= 5) {
    delete state.otps[email];
    saveState(state);
    throw new ApiError(
      'Too many incorrect OTP attempts. Please request a new 6-digit code.',
      429,
      'otp',
    );
  }

  const candidateHash = await sha256Hex(`${email}:${otp}`);
  if (candidateHash !== rec.codeHash) {
    rec.attempts += 1;
    saveState(state);
    throw new ApiError('Invalid 6-digit code. Please check your digits and try again.', 401, 'otp');
  }

  delete state.otps[email];

  let user = state.users.find((u) => u.email === email);
  if (!user) {
    const trimmedName = payload.name?.trim();
    const derivedName =
      trimmedName && trimmedName.length >= 2
        ? trimmedName
        : email.split('@')[0]?.slice(0, 40) || 'VIP Member';

    user = {
      id: state.nextUserId++,
      name: derivedName,
      email,
      passwordHash: null,
      role: 'User',
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);
  }

  state.activeUserId = user.id;
  saveState(state);

  return {
    message: 'VIP OTP verified. Welcome to Ajo Mart.',
    user: toAuthUser(user),
  };
}

export async function localGetAdminStatus(): Promise<{
  hasAdmin: boolean;
  passcodeConfigured: boolean;
}> {
  const state = loadState();
  requireActiveUser(state);
  const hasAdmin = state.users.some((u) => u.role === 'Admin');
  return { hasAdmin, passcodeConfigured: false };
}

export async function localClaimAdminRole(): Promise<{
  message: string;
  user: AuthUser;
}> {
  const state = loadState();
  const user = requireActiveUser(state);
  const hasAdmin = state.users.some((u) => u.role === 'Admin');
  if (hasAdmin && user.role !== 'Admin') {
    throw new ApiError(
      'An administrator already exists. Ask an existing admin to update your role.',
      403,
    );
  }
  user.role = 'Admin';
  saveState(state);
  return {
    message: 'Admin privileges activated for your account.',
    user: toAuthUser(user),
  };
}

// ==========================================
// Products & Reviews
// ==========================================

export async function localFetchCatalog(params: CatalogQueryParams = {}): Promise<CatalogResponse> {
  const state = loadState();
  const allProducts = [...state.products].sort((a, b) => a.id - b.id);

  const categoryMap = new Map<string, number>();
  const brandMap = new Map<string, number>();
  let minPriceCents = allProducts.length ? allProducts[0]!.sellingPriceCents : 0;
  let maxPriceCents = 0;

  for (const p of allProducts) {
    categoryMap.set(p.category, (categoryMap.get(p.category) ?? 0) + 1);
    brandMap.set(p.brand, (brandMap.get(p.brand) ?? 0) + 1);
    if (p.sellingPriceCents < minPriceCents) minPriceCents = p.sellingPriceCents;
    if (p.sellingPriceCents > maxPriceCents) maxPriceCents = p.sellingPriceCents;
  }

  const search = params.search?.trim().toLowerCase() || '';
  const cats = params.categories || [];
  const subCats = params.subCategories || [];
  const brands = params.brands || [];

  let filtered = allProducts.filter((p) => {
    if (search) {
      const haystack = `${p.title} ${p.brand} ${p.category} ${p.subCategory} ${p.modelNumber} ${p.description}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    if (cats.length > 0 && !cats.includes(p.category)) return false;
    if (subCats.length > 0 && !subCats.includes(p.subCategory)) return false;
    if (brands.length > 0 && !brands.includes(p.brand)) return false;
    if (params.minPriceCents && params.minPriceCents > 0 && p.sellingPriceCents < params.minPriceCents) {
      return false;
    }
    if (params.maxPriceCents && params.maxPriceCents > 0 && p.sellingPriceCents > params.maxPriceCents) {
      return false;
    }
    if (params.minRating && params.minRating > 0 && p.rating < params.minRating) return false;
    if (params.minDiscount && params.minDiscount > 0 && p.discountPercent < params.minDiscount) {
      return false;
    }
    if (params.inStockOnly && p.stockQuantity <= 0) return false;
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    switch (params.sort) {
      case 'price-asc':
        return a.sellingPriceCents - b.sellingPriceCents;
      case 'price-desc':
        return b.sellingPriceCents - a.sellingPriceCents;
      case 'rating':
        return b.rating - a.rating || b.reviewCount - a.reviewCount;
      case 'newest':
        return b.id - a.id;
      case 'popularity':
      default:
        return b.reviewCount - a.reviewCount || Number(b.featured) - Number(a.featured);
    }
  });

  return {
    products: filtered,
    totalCount: filtered.length,
    catalogCount: allProducts.length,
    facets: {
      categories: Array.from(categoryMap.entries()).map(([name, count]) => ({ name, count })),
      brands: Array.from(brandMap.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count })),
      minPriceCents,
      maxPriceCents,
    },
  };
}

export async function localFetchProductDetail(
  slugOrId: string | number,
): Promise<ProductDetailResponse> {
  const state = loadState();
  const raw = String(slugOrId).trim();
  const isNumeric = /^\d+$/.test(raw);
  const product = state.products.find((p) =>
    isNumeric ? p.id === Number(raw) : p.slug === raw,
  );
  if (!product) {
    throw new ApiError('Product not found.', 404);
  }

  const productReviews = state.reviews
    .filter((r) => r.productId === product.id)
    .sort((a, b) => b.id - a.id);

  const relatedProducts = state.products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);

  return { product, reviews: productReviews, relatedProducts };
}

export async function localPostProductReview(
  productId: number,
  payload: { rating: number; title: string; comment: string },
): Promise<{ review: ProductReview; rating: number; reviewCount: number }> {
  const state = loadState();
  const user = requireActiveUser(state);
  const product = state.products.find((p) => p.id === productId);
  if (!product) {
    throw new ApiError('Product not found.', 404);
  }
  if (payload.rating < 1 || payload.rating > 5) {
    throw new ApiError('Rating must be between 1 and 5.', 400);
  }
  if (payload.title.trim().length < 3 || payload.comment.trim().length < 8) {
    throw new ApiError('Please enter a review headline and detailed comment.', 400);
  }

  const review: ProductReview = {
    id: state.nextReviewId++,
    productId,
    userId: user.id,
    authorName: user.name || 'Verified Shopper',
    rating: Math.round(payload.rating),
    title: payload.title.trim(),
    comment: payload.comment.trim(),
    verifiedPurchase: true,
    createdAt: new Date().toISOString(),
  };

  state.reviews.unshift(review);
  const nextCount = product.reviewCount + 1;
  const nextRating = Number(
    ((product.rating * product.reviewCount + review.rating) / nextCount).toFixed(1),
  );
  product.rating = nextRating;
  product.reviewCount = nextCount;
  product.updatedAt = new Date().toISOString();
  saveState(state);

  return { review, rating: nextRating, reviewCount: nextCount };
}

// ==========================================
// Cart & Coupons
// ==========================================

export async function localFetchCart(): Promise<CartSummary> {
  const state = loadState();
  const user = requireActiveUser(state);
  return hydrateCart(state, user.id);
}

export async function localSyncCart(
  items: Array<{ productId: number; quantity: number }>,
  mode: 'merge' | 'replace' = 'merge',
): Promise<CartSummary> {
  const state = loadState();
  const user = requireActiveUser(state);
  const key = String(user.id);
  const current = mode === 'replace' ? [] : [...(state.cartsByUserId[key] || [])];
  const qtyById = new Map(current.map((i) => [i.productId, i.quantity]));

  for (const item of items) {
    const product = state.products.find((p) => p.id === item.productId);
    if (!product || product.stockQuantity <= 0) continue;
    const prev = qtyById.get(item.productId) ?? 0;
    const target = Math.min(
      product.stockQuantity,
      mode === 'merge' ? Math.max(prev, item.quantity) : item.quantity,
    );
    if (target > 0) qtyById.set(item.productId, target);
  }

  state.cartsByUserId[key] = Array.from(qtyById.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
  saveState(state);
  return hydrateCart(state, user.id);
}

export async function localAddCartItem(
  productId: number,
  quantity = 1,
): Promise<CartSummary> {
  const state = loadState();
  const user = requireActiveUser(state);
  const product = state.products.find((p) => p.id === productId);
  if (!product) {
    throw new ApiError('Product not found.', 404);
  }
  if (product.stockQuantity <= 0) {
    throw new ApiError('This product is currently out of stock.', 409);
  }

  const key = String(user.id);
  const entries = [...(state.cartsByUserId[key] || [])];
  const existing = entries.find((i) => i.productId === productId);
  const nextQty = Math.min(product.stockQuantity, (existing?.quantity ?? 0) + quantity);
  if (existing) {
    existing.quantity = nextQty;
  } else {
    entries.push({ productId, quantity: nextQty });
  }
  state.cartsByUserId[key] = entries;
  saveState(state);
  return hydrateCart(state, user.id);
}

export async function localUpdateCartItemQty(
  productId: number,
  quantity: number,
): Promise<CartSummary> {
  const state = loadState();
  const user = requireActiveUser(state);
  const key = String(user.id);
  const entries = [...(state.cartsByUserId[key] || [])];

  if (quantity <= 0) {
    state.cartsByUserId[key] = entries.filter((i) => i.productId !== productId);
  } else {
    const product = state.products.find((p) => p.id === productId);
    if (!product || product.stockQuantity <= 0) {
      throw new ApiError('This item is out of stock.', 409);
    }
    const clamped = Math.min(product.stockQuantity, quantity);
    const existing = entries.find((i) => i.productId === productId);
    if (existing) {
      existing.quantity = clamped;
    } else {
      entries.push({ productId, quantity: clamped });
    }
    state.cartsByUserId[key] = entries;
  }

  saveState(state);
  return hydrateCart(state, user.id);
}

export async function localRemoveCartItem(productId: number): Promise<CartSummary> {
  const state = loadState();
  const user = requireActiveUser(state);
  const key = String(user.id);
  state.cartsByUserId[key] = (state.cartsByUserId[key] || []).filter(
    (i) => i.productId !== productId,
  );
  saveState(state);
  return hydrateCart(state, user.id);
}

export async function localValidateCoupon(
  codeRaw: string,
  subtotalCents: number,
): Promise<CouponValidationResponse> {
  const code = codeRaw.trim().toUpperCase();
  if (!code) {
    throw new ApiError('Please enter a coupon code.', 400);
  }
  const state = loadState();
  const coupon = state.coupons.find((c) => c.code === code && c.active);
  if (!coupon) {
    throw new ApiError(`Coupon "${code}" is invalid or expired.`, 404);
  }
  if (subtotalCents < coupon.minOrderCents) {
    throw new ApiError(
      `Coupon ${coupon.code} requires a minimum subtotal of ₹${Math.round(
        coupon.minOrderCents / 100,
      ).toLocaleString('en-IN')}.`,
      400,
    );
  }

  const discountCents =
    coupon.discountType === 'percent'
      ? Math.round((subtotalCents * coupon.discountValue) / 100)
      : Math.min(subtotalCents, coupon.discountValue);

  return {
    valid: true,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountCents,
    description:
      coupon.discountType === 'percent'
        ? `${coupon.discountValue}% instant savings applied`
        : `₹${Math.round(coupon.discountValue / 100).toLocaleString('en-IN')} flat savings applied`,
  };
}

// ==========================================
// Checkout & Order Tracking
// ==========================================

export async function localPlaceOrder(payload: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  paymentMethod: PaymentMethod;
  couponCode?: string | null;
  items: Array<{ productId: number; quantity: number }>;
}): Promise<{ order: Order }> {
  const state = loadState();
  const activeUser = state.activeUserId
    ? state.users.find((u) => u.id === state.activeUserId) ?? null
    : null;

  if (!payload.items || payload.items.length === 0) {
    throw new ApiError('Your cart is empty.', 400);
  }

  const qtyMap = new Map<number, number>();
  for (const item of payload.items) {
    qtyMap.set(item.productId, (qtyMap.get(item.productId) ?? 0) + item.quantity);
  }

  let mrpTotalCents = 0;
  let sellingSubtotalCents = 0;
  const matchedProducts: Array<{ product: Product; quantity: number }> = [];

  for (const [productId, quantity] of qtyMap.entries()) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      throw new ApiError('One or more products in your cart are unavailable.', 400);
    }
    if (product.stockQuantity < quantity) {
      throw new ApiError(
        `Insufficient stock for ${product.title}. Please adjust quantity.`,
        409,
      );
    }
    matchedProducts.push({ product, quantity });
    mrpTotalCents += product.mrpPriceCents * quantity;
    sellingSubtotalCents += product.sellingPriceCents * quantity;
  }

  let appliedCouponCode: string | null = null;
  let couponDiscountCents = 0;
  if (payload.couponCode && payload.couponCode.trim().length > 0) {
    const validated = await localValidateCoupon(payload.couponCode, sellingSubtotalCents);
    appliedCouponCode = validated.code;
    couponDiscountCents = validated.discountCents;
  }

  // Deduct stock after all validations pass
  for (const { product, quantity } of matchedProducts) {
    product.stockQuantity -= quantity;
    product.updatedAt = new Date().toISOString();
  }

  const discountTotalCents = Math.max(0, mrpTotalCents - sellingSubtotalCents);
  const postCouponSubtotal = Math.max(0, sellingSubtotalCents - couponDiscountCents);
  const shippingCents = postCouponSubtotal >= 99900 ? 0 : 9900;
  const totalCents = postCouponSubtotal + shippingCents;

  const orderId = state.nextOrderId++;
  const orderNumber = `EM-${new Date().getFullYear()}-${randomHex(3).toUpperCase()}`;
  const now = new Date().toISOString();

  const orderItemsList: OrderItem[] = matchedProducts.map(({ product, quantity }) => ({
    id: state.nextOrderItemId++,
    orderId,
    productId: product.id,
    productTitle: product.title,
    modelNumber: product.modelNumber,
    brand: product.brand,
    productImage: product.imageUrl,
    unitPriceCents: product.sellingPriceCents,
    mrpPriceCents: product.mrpPriceCents,
    quantity,
  }));

  const createdOrder: Order = {
    id: orderId,
    orderNumber,
    userId: activeUser?.id ?? null,
    customerName: payload.customerName.trim(),
    customerEmail: payload.customerEmail.trim().toLowerCase(),
    customerPhone: payload.customerPhone.trim(),
    shippingAddress: payload.shippingAddress.trim(),
    shippingCity: payload.shippingCity.trim(),
    shippingState: payload.shippingState.trim(),
    shippingPincode: payload.shippingPincode.trim(),
    paymentMethod: payload.paymentMethod,
    paymentStatus: payload.paymentMethod === 'Cash on Delivery' ? 'Pending COD' : 'Paid',
    couponCode: appliedCouponCode,
    mrpTotalCents,
    discountTotalCents,
    couponDiscountCents,
    shippingCents,
    totalCents,
    status: 'Placed',
    createdAt: now,
    updatedAt: now,
    items: orderItemsList,
  };

  state.orders.unshift(createdOrder);
  if (activeUser) {
    state.cartsByUserId[String(activeUser.id)] = [];
  }
  saveState(state);

  return { order: createdOrder };
}

export async function localFetchMyOrders(): Promise<{ orders: Order[] }> {
  const state = loadState();
  const user = requireActiveUser(state);
  const userEmail = user.email.toLowerCase();
  const list = state.orders.filter(
    (o) => o.userId === user.id || o.customerEmail.toLowerCase() === userEmail,
  );
  return { orders: list };
}

export async function localLookupGuestOrder(
  orderNumber: string,
  email: string,
): Promise<{ order: Order }> {
  const state = loadState();
  const num = orderNumber.trim().toUpperCase();
  const mail = email.trim().toLowerCase();
  if (!num || !mail) {
    throw new ApiError('Both Order Number and Email address are required.', 400);
  }
  const found = state.orders.find(
    (o) => o.orderNumber.toUpperCase() === num && o.customerEmail.toLowerCase() === mail,
  );
  if (!found) {
    throw new ApiError('No order found matching that Order Number and Email address.', 404);
  }
  return { order: found };
}

// ==========================================
// Admin APIs
// ==========================================

export async function localFetchAdminMeta(): Promise<AdminMetaResponse> {
  const state = loadState();
  requireAdminUser(state);

  const categoryStats = new Map<string, { count: number; totalStock: number }>();
  const brandStats = new Map<string, { count: number; totalStock: number }>();
  let lowStockCount = 0;

  for (const p of state.products) {
    if (p.stockQuantity <= 8) lowStockCount++;
    const cat = categoryStats.get(p.category) || { count: 0, totalStock: 0 };
    cat.count++;
    cat.totalStock += p.stockQuantity;
    categoryStats.set(p.category, cat);

    const br = brandStats.get(p.brand) || { count: 0, totalStock: 0 };
    br.count++;
    br.totalStock += p.stockQuantity;
    brandStats.set(p.brand, br);
  }

  let totalRevenueCents = 0;
  let paidOrdersCount = 0;
  let pendingCodCount = 0;
  for (const o of state.orders) {
    if (o.paymentStatus !== 'Refunded') totalRevenueCents += o.totalCents;
    if (o.paymentStatus === 'Paid') paidOrdersCount++;
    if (o.paymentStatus === 'Pending COD') pendingCodCount++;
  }

  return {
    summary: {
      totalProducts: state.products.length,
      lowStockCount,
      totalOrders: state.orders.length,
      totalUsers: state.users.length,
      totalRevenueCents,
      paidOrdersCount,
      pendingCodCount,
    },
    categories: Array.from(categoryStats.entries()).map(([name, v]) => ({ name, ...v })),
    brands: Array.from(brandStats.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .map(([name, v]) => ({ name, ...v })),
  };
}

export async function localAdminCreateProduct(payload: {
  title: string;
  modelNumber: string;
  brand: string;
  category: string;
  subCategory: string;
  description: string;
  mrpPriceCents: number;
  sellingPriceCents: number;
  stockQuantity: number;
  warrantyInfo: string;
  keySpecs: Record<string, string>;
  imageUrl?: string;
  featured: boolean;
}): Promise<{ product: Product }> {
  const state = loadState();
  requireAdminUser(state);

  if (payload.sellingPriceCents > payload.mrpPriceCents) {
    throw new ApiError('Selling price cannot exceed MRP price.', 400);
  }
  if (state.products.some((p) => p.modelNumber === payload.modelNumber.trim())) {
    throw new ApiError('Unable to create product. Ensure model number is unique.', 400);
  }

  const now = new Date().toISOString();
  const sample = state.products.find(
    (item) => item.category.toLowerCase() === payload.category.trim().toLowerCase(),
  );
  const primaryImg =
    payload.imageUrl?.trim() || sample?.imageUrl || '/products/apple-iphone-15-pro-max.jpg';

  const product: Product = {
    id: state.nextProductId++,
    slug: `${slugify(`${payload.brand}-${payload.title}`) || 'product'}-${randomHex(2)}`,
    modelNumber: payload.modelNumber.trim(),
    title: payload.title.trim(),
    brand: payload.brand.trim(),
    category: payload.category.trim(),
    subCategory: payload.subCategory.trim(),
    description: payload.description.trim(),
    mrpPriceCents: payload.mrpPriceCents,
    sellingPriceCents: payload.sellingPriceCents,
    discountPercent: Math.max(
      0,
      Math.round(
        ((payload.mrpPriceCents - payload.sellingPriceCents) / payload.mrpPriceCents) * 100,
      ),
    ),
    rating: 4.6,
    reviewCount: 0,
    stockQuantity: payload.stockQuantity,
    warrantyInfo: payload.warrantyInfo.trim(),
    keySpecs: payload.keySpecs,
    imageUrl: primaryImg,
    galleryImages: [primaryImg],
    featured: payload.featured,
    createdAt: now,
    updatedAt: now,
  };

  state.products.push(product);
  saveState(state);
  return { product };
}

export async function localAdminUpdateProduct(
  id: number,
  payload: Partial<{
    title: string;
    modelNumber: string;
    brand: string;
    category: string;
    subCategory: string;
    description: string;
    mrpPriceCents: number;
    sellingPriceCents: number;
    stockQuantity: number;
    warrantyInfo: string;
    keySpecs: Record<string, string>;
    featured: boolean;
  }>,
): Promise<{ product: Product }> {
  const state = loadState();
  requireAdminUser(state);
  const product = state.products.find((p) => p.id === id);
  if (!product) {
    throw new ApiError('Product not found.', 404);
  }

  const nextMrp = payload.mrpPriceCents ?? product.mrpPriceCents;
  const nextSelling = payload.sellingPriceCents ?? product.sellingPriceCents;
  if (nextSelling > nextMrp) {
    throw new ApiError('Selling price cannot exceed MRP price.', 400);
  }

  Object.assign(product, payload, {
    discountPercent: Math.max(0, Math.round(((nextMrp - nextSelling) / nextMrp) * 100)),
    updatedAt: new Date().toISOString(),
  });
  saveState(state);
  return { product };
}

export async function localAdminDeleteProduct(id: number): Promise<{ deletedId: number }> {
  const state = loadState();
  requireAdminUser(state);
  const idx = state.products.findIndex((p) => p.id === id);
  if (idx === -1) {
    throw new ApiError('Product not found.', 404);
  }
  state.products.splice(idx, 1);
  saveState(state);
  return { deletedId: id };
}

export async function localAdminFetchOrders(): Promise<{ orders: Order[] }> {
  const state = loadState();
  requireAdminUser(state);
  return { orders: state.orders };
}

export async function localAdminUpdateOrderStatus(
  id: number,
  status: OrderStage,
): Promise<{ order: Order }> {
  const state = loadState();
  requireAdminUser(state);
  const order = state.orders.find((o) => o.id === id);
  if (!order) {
    throw new ApiError('Order not found.', 404);
  }
  order.status = status;
  order.updatedAt = new Date().toISOString();
  saveState(state);
  return { order };
}

export async function localAdminUpdateOrderPayment(
  id: number,
  paymentStatus: PaymentStatus,
): Promise<{ order: Order }> {
  const state = loadState();
  requireAdminUser(state);
  const order = state.orders.find((o) => o.id === id);
  if (!order) {
    throw new ApiError('Order not found.', 404);
  }
  order.paymentStatus = paymentStatus;
  order.updatedAt = new Date().toISOString();
  saveState(state);
  return { order };
}

export async function localAdminFetchUsers(): Promise<{ users: AuthUser[] }> {
  const state = loadState();
  requireAdminUser(state);
  return { users: state.users.map(toAuthUser) };
}

export async function localAdminUpdateUserRole(
  id: number,
  role: UserRole,
): Promise<{ user: AuthUser }> {
  const state = loadState();
  const currentAdmin = requireAdminUser(state);
  if (id === currentAdmin.id && role !== 'Admin') {
    throw new ApiError('You cannot revoke your own active Admin role.', 400);
  }
  const target = state.users.find((u) => u.id === id);
  if (!target) {
    throw new ApiError('User not found.', 404);
  }
  target.role = role;
  saveState(state);
  return { user: toAuthUser(target) };
}
