export type UserRole = 'User' | 'Admin';

export interface AuthUser {
  id: number;
  uid?: string | null;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Product {
  id: number;
  slug: string;
  modelNumber: string;
  title: string;
  brand: string;
  category: string;
  subCategory: string;
  description: string;
  mrpPriceCents: number;
  sellingPriceCents: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  stockQuantity: number;
  warrantyInfo: string;
  keySpecs: Record<string, string>;
  imageUrl: string;
  galleryImages: string[];
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReview {
  id: number;
  productId: number;
  userId: number | null;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface CatalogFacet {
  name: string;
  count: number;
}

export interface CatalogResponse {
  products: Product[];
  totalCount: number;
  catalogCount: number;
  facets: {
    categories: CatalogFacet[];
    brands: CatalogFacet[];
    minPriceCents: number;
    maxPriceCents: number;
  };
}

export interface ProductDetailResponse {
  product: Product;
  reviews: ProductReview[];
  relatedProducts: Product[];
}

export interface CartItem {
  productId: number;
  quantity: number;
  product: Product;
}

export interface CartSummary {
  items: CartItem[];
  mrpTotalCents: number;
  subtotalCents: number;
  discountTotalCents: number;
}

export type OrderStage =
  | 'Placed'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered';

export type PaymentMethod = 'Simulated Card' | 'Simulated UPI' | 'Cash on Delivery';

export type PaymentStatus = 'Paid' | 'Pending COD' | 'Refunded';

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  productTitle: string;
  modelNumber: string;
  brand: string;
  productImage: string;
  unitPriceCents: number;
  mrpPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  couponCode: string | null;
  mrpTotalCents: number;
  discountTotalCents: number;
  couponDiscountCents: number;
  shippingCents: number;
  totalCents: number;
  status: OrderStage;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface CouponValidationResponse {
  valid: boolean;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  discountCents: number;
  description: string;
}

export interface AdminMetaResponse {
  summary: {
    totalProducts: number;
    lowStockCount: number;
    totalOrders: number;
    totalUsers: number;
    totalRevenueCents: number;
    paidOrdersCount: number;
    pendingCodCount: number;
  };
  categories: Array<{ name: string; count: number; totalStock: number }>;
  brands: Array<{ name: string; count: number; totalStock: number }>;
}

export type ActiveRoute =
  | { view: 'store' }
  | { view: 'product'; slug: string }
  | { view: 'checkout' }
  | { view: 'orders'; orderNumber?: string }
  | { view: 'account'; mode?: 'login' | 'signup' | 'otp' | 'forgot' | 'profile' }
  | { view: 'admin' };
