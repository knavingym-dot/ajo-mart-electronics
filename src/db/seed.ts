import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import { coupons, products, reviews } from './schema.ts';
import { ELECTROMART_PRODUCTS } from '../data/catalogSeed.ts';

let seedDone = false;
let seedPromise: Promise<void> | null = null;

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
