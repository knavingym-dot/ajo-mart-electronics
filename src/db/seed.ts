import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import { coupons, products, reviews } from './schema.ts';
import { ELECTROMART_PRODUCTS } from '../data/catalogSeed.ts';

let schemaDone = false;
let schemaPromise: Promise<void> | null = null;
let seedDone = false;
let seedPromise: Promise<void> | null = null;

async function createTablesIfNeeded(): Promise<void> {
  const existingCheck = await db.execute(sql`
    SELECT to_regclass('public.users')::text AS users_tbl,
           to_regclass('public.products')::text AS products_tbl;
  `);
  const row = existingCheck.rows[0] as
    | { users_tbl?: string | null; products_tbl?: string | null }
    | undefined;
  if (row?.users_tbl && row?.products_tbl) {
    schemaDone = true;
    return;
  }

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      uid TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'User',
      token_version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      model_number TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      sub_category TEXT NOT NULL,
      description TEXT NOT NULL,
      mrp_price_cents INTEGER NOT NULL,
      selling_price_cents INTEGER NOT NULL,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      rating DOUBLE PRECISION NOT NULL DEFAULT 4.5,
      review_count INTEGER NOT NULL DEFAULT 0,
      stock_quantity INTEGER NOT NULL DEFAULT 0,
      warranty_info TEXT NOT NULL,
      key_specs JSONB NOT NULL,
      image_url TEXT NOT NULL,
      gallery_images JSONB NOT NULL,
      featured BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS cart_items (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL DEFAULT 1,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, product_id)
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS coupons (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL,
      discount_value INTEGER NOT NULL,
      min_order_cents INTEGER NOT NULL DEFAULT 0,
      active BOOLEAN NOT NULL DEFAULT TRUE
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_state TEXT NOT NULL,
      shipping_pincode TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'Paid',
      coupon_code TEXT,
      mrp_total_cents INTEGER NOT NULL,
      discount_total_cents INTEGER NOT NULL,
      coupon_discount_cents INTEGER NOT NULL DEFAULT 0,
      shipping_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Placed',
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_title TEXT NOT NULL,
      model_number TEXT NOT NULL,
      brand TEXT NOT NULL,
      product_image TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      mrp_price_cents INTEGER NOT NULL,
      quantity INTEGER NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      verified_purchase BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  schemaDone = true;
}

export async function ensureSchemaReady(): Promise<void> {
  if (schemaDone) return;
  if (!schemaPromise) {
    schemaPromise = createTablesIfNeeded().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
}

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

async function runSeed(): Promise<void> {
  const existingCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products);
  const existingProductCount = existingCountRows[0]?.count ?? 0;

  if (existingProductCount < ELECTROMART_PRODUCTS.length) {
    await db
      .insert(products)
      .values(
        ELECTROMART_PRODUCTS.map((p) => ({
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
          keySpecs: p.keySpecs,
          imageUrl: p.imageUrl,
          galleryImages: p.galleryImages,
          featured: p.featured,
        })),
      )
      .onConflictDoNothing({ target: products.slug });
  }

  for (const item of ELECTROMART_PRODUCTS) {
    await db
      .update(products)
      .set({
        category: item.category,
        imageUrl: item.imageUrl,
        galleryImages: item.galleryImages,
      })
      .where(sql`${products.slug} = ${item.slug}`);
  }


  await db
    .insert(coupons)
    .values([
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
    ])
    .onConflictDoNothing({ target: coupons.code });

  const existingReviewRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reviews);
  if ((existingReviewRows[0]?.count ?? 0) === 0) {
    const dbProducts = await db
      .select({ id: products.id, slug: products.slug })
      .from(products);
    const idBySlug = new Map(dbProducts.map((row) => [row.slug, row.id]));

    const reviewValues = INITIAL_REVIEWS.map((r) => {
      const productId = idBySlug.get(r.slug);
      if (!productId) return null;
      return {
        productId,
        userId: null,
        authorName: r.authorName,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        verifiedPurchase: true,
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);

    if (reviewValues.length > 0) {
      await db.insert(reviews).values(reviewValues);
    }
  }

  seedDone = true;
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (seedDone) return;
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}
