import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('User'), // 'User' | 'Admin'
  tokenVersion: integer('token_version').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  modelNumber: text('model_number').notNull().unique(),
  title: text('title').notNull(),
  brand: text('brand').notNull(),
  category: text('category').notNull(),
  subCategory: text('sub_category').notNull(),
  description: text('description').notNull(),
  mrpPriceCents: integer('mrp_price_cents').notNull(),
  sellingPriceCents: integer('selling_price_cents').notNull(),
  discountPercent: integer('discount_percent').notNull().default(0),
  rating: doublePrecision('rating').notNull().default(4.5),
  reviewCount: integer('review_count').notNull().default(0),
  stockQuantity: integer('stock_quantity').notNull().default(0),
  warrantyInfo: text('warranty_info').notNull(),
  keySpecs: jsonb('key_specs').$type<Record<string, string>>().notNull(),
  imageUrl: text('image_url').notNull(),
  galleryImages: jsonb('gallery_images').$type<string[]>().notNull(),
  featured: boolean('featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cartItems = pgTable(
  'cart_items',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(1),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('cart_items_user_product_idx').on(table.userId, table.productId)],
);

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').notNull(), // 'percent' | 'flat'
  discountValue: integer('discount_value').notNull(),
  minOrderCents: integer('min_order_cents').notNull().default(0),
  active: boolean('active').notNull().default(true),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  shippingCity: text('shipping_city').notNull(),
  shippingState: text('shipping_state').notNull(),
  shippingPincode: text('shipping_pincode').notNull(),
  paymentMethod: text('payment_method').notNull(), // 'Simulated Card' | 'Simulated UPI' | 'Cash on Delivery'
  paymentStatus: text('payment_status').notNull().default('Paid'), // 'Paid' | 'Pending COD' | 'Refunded'
  couponCode: text('coupon_code'),
  mrpTotalCents: integer('mrp_total_cents').notNull(),
  discountTotalCents: integer('discount_total_cents').notNull(),
  couponDiscountCents: integer('coupon_discount_cents').notNull().default(0),
  shippingCents: integer('shipping_cents').notNull().default(0),
  totalCents: integer('total_cents').notNull(),
  status: text('status').notNull().default('Placed'), // 'Placed' | 'Confirmed' | 'Packed' | 'Shipped' | 'Out for Delivery' | 'Delivered'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  productTitle: text('product_title').notNull(),
  modelNumber: text('model_number').notNull(),
  brand: text('brand').notNull(),
  productImage: text('product_image').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  mrpPriceCents: integer('mrp_price_cents').notNull(),
  quantity: integer('quantity').notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  authorName: text('author_name').notNull(),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  verifiedPurchase: boolean('verified_purchase').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
