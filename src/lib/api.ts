import type {
  AdminMetaResponse,
  AuthUser,
  CartSummary,
  CatalogResponse,
  CouponValidationResponse,
  Order,
  OrderStage,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductDetailResponse,
  ProductReview,
  UserRole,
} from '../types.ts';

export class ApiError extends Error {
  status: number;
  field?: string | null;

  constructor(message: string, status: number, field?: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (method !== 'GET' && method !== 'HEAD') {
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }

  const response = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    field?: string | null;
  };

  if (!response.ok) {
    throw new ApiError(
      data.error || 'Something went wrong. Please try again.',
      response.status,
      data.field ?? null,
    );
  }

  return data as T;
}

// ==========================================
// Authentication & Admin Claim
// ==========================================

export function getCurrentUser(): Promise<{ user: AuthUser }> {
  return requestJson<{ user: AuthUser }>('/api/auth/me');
}

export function signUpUser(payload: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ message: string; user: AuthUser }> {
  return requestJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logInUser(payload: {
  email: string;
  password: string;
}): Promise<{ message: string; user: AuthUser }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logOutUser(): Promise<{ message: string }> {
  return requestJson('/api/auth/logout', { method: 'POST' });
}

export function requestOtpCode(email: string): Promise<{
  message: string;
  previewCode: string;
  expiresInSeconds: number;
}> {
  return requestJson('/api/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function verifyOtpCode(payload: {
  email: string;
  otp: string;
  name?: string;
}): Promise<{ message: string; user: AuthUser }> {
  return requestJson('/api/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getAdminStatus(): Promise<{
  hasAdmin: boolean;
  passcodeConfigured: boolean;
}> {
  return requestJson('/api/auth/admin-status');
}

export function claimAdminRole(passcode?: string): Promise<{
  message: string;
  user: AuthUser;
}> {
  return requestJson('/api/auth/claim-admin', {
    method: 'POST',
    body: JSON.stringify({ passcode: passcode || '' }),
  });
}

// ==========================================
// Products & Reviews
// ==========================================

export interface CatalogQueryParams {
  search?: string;
  categories?: string[];
  subCategories?: string[];
  brands?: string[];
  minPriceCents?: number;
  maxPriceCents?: number;
  minRating?: number;
  minDiscount?: number;
  inStockOnly?: boolean;
  sort?: 'popularity' | 'price-asc' | 'price-desc' | 'rating' | 'newest';
}

export function fetchCatalog(params: CatalogQueryParams = {}): Promise<CatalogResponse> {
  const q = new URLSearchParams();
  if (params.search?.trim()) q.set('search', params.search.trim());
  if (params.categories && params.categories.length > 0) {
    q.set('categories', params.categories.join(','));
  }
  if (params.subCategories && params.subCategories.length > 0) {
    q.set('subCategories', params.subCategories.join(','));
  }
  if (params.brands && params.brands.length > 0) {
    q.set('brands', params.brands.join(','));
  }
  if (params.minPriceCents && params.minPriceCents > 0) {
    q.set('minPriceCents', String(params.minPriceCents));
  }
  if (params.maxPriceCents && params.maxPriceCents > 0) {
    q.set('maxPriceCents', String(params.maxPriceCents));
  }
  if (params.minRating && params.minRating > 0) {
    q.set('minRating', String(params.minRating));
  }
  if (params.minDiscount && params.minDiscount > 0) {
    q.set('minDiscount', String(params.minDiscount));
  }
  if (params.inStockOnly) {
    q.set('inStockOnly', 'true');
  }
  if (params.sort) {
    q.set('sort', params.sort);
  }
  const qs = q.toString();
  return requestJson<CatalogResponse>(`/api/products${qs ? `?${qs}` : ''}`);
}

export function fetchProductDetail(slugOrId: string | number): Promise<ProductDetailResponse> {
  return requestJson<ProductDetailResponse>(`/api/products/${encodeURIComponent(String(slugOrId))}`);
}

export function postProductReview(
  productId: number,
  payload: { rating: number; title: string; comment: string },
): Promise<{ review: ProductReview; rating: number; reviewCount: number }> {
  return requestJson(`/api/products/${productId}/reviews`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ==========================================
// Cart & Coupons
// ==========================================

export function fetchCart(): Promise<CartSummary> {
  return requestJson<CartSummary>('/api/cart');
}

export function syncCart(
  items: Array<{ productId: number; quantity: number }>,
  mode: 'merge' | 'replace' = 'merge',
): Promise<CartSummary> {
  return requestJson<CartSummary>('/api/cart', {
    method: 'PUT',
    body: JSON.stringify({ items, mode }),
  });
}

export function addCartItem(productId: number, quantity = 1): Promise<CartSummary> {
  return requestJson<CartSummary>('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
}

export function updateCartItemQty(productId: number, quantity: number): Promise<CartSummary> {
  return requestJson<CartSummary>(`/api/cart/items/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export function removeCartItem(productId: number): Promise<CartSummary> {
  return requestJson<CartSummary>(`/api/cart/items/${productId}`, {
    method: 'DELETE',
  });
}

export function validateCoupon(
  code: string,
  subtotalCents: number,
): Promise<CouponValidationResponse> {
  return requestJson<CouponValidationResponse>('/api/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ code, subtotalCents }),
  });
}

// ==========================================
// Checkout & Order Tracking
// ==========================================

export function placeOrder(payload: {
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
  return requestJson<{ order: Order }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMyOrders(): Promise<{ orders: Order[] }> {
  return requestJson<{ orders: Order[] }>('/api/orders');
}

export function lookupGuestOrder(
  orderNumber: string,
  email: string,
): Promise<{ order: Order }> {
  const q = new URLSearchParams({ orderNumber, email });
  return requestJson<{ order: Order }>(`/api/orders/lookup?${q.toString()}`);
}

// ==========================================
// Admin APIs
// ==========================================

export function fetchAdminMeta(): Promise<AdminMetaResponse> {
  return requestJson<AdminMetaResponse>('/api/admin/meta');
}

export function adminCreateProduct(payload: {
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
  return requestJson('/api/admin/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adminUpdateProduct(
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
  return requestJson(`/api/admin/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function adminDeleteProduct(id: number): Promise<{ deletedId: number }> {
  return requestJson(`/api/admin/products/${id}`, { method: 'DELETE' });
}

export function adminFetchOrders(): Promise<{ orders: Order[] }> {
  return requestJson('/api/admin/orders');
}

export function adminUpdateOrderStatus(
  id: number,
  status: OrderStage,
): Promise<{ order: Order }> {
  return requestJson(`/api/admin/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminUpdateOrderPayment(
  id: number,
  paymentStatus: PaymentStatus,
): Promise<{ order: Order }> {
  return requestJson(`/api/admin/orders/${id}/payment`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentStatus }),
  });
}

export function adminFetchUsers(): Promise<{ users: AuthUser[] }> {
  return requestJson('/api/admin/users');
}

export function adminUpdateUserRole(
  id: number,
  role: UserRole,
): Promise<{ user: AuthUser }> {
  return requestJson(`/api/admin/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}
