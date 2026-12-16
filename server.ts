import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { ELECTROMART_PRODUCTS, type SeedProductInput } from './src/data/catalogSeed.ts';
import { db, isDatabaseConfigured } from './src/db/index.ts';
import {
  cartItems,
  coupons,
  orderItems,
  orders,
  products,
  reviews,
  users,
} from './src/db/schema.ts';
import { ensureCatalogSeeded, ensureSchemaReady } from './src/db/seed.ts';
import {
  clearSessionCookie,
  hashPassword,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from './src/lib/auth.ts';
import { renderPrimaryProductSvg, renderSpecPlateSvg } from './src/lib/productSvgRenderer.ts';
import {
  optionalAuth,
  requireAuth,
  requireRole,
  verifyCsrfForCookieMutation,
  type AuthRequest,
} from './src/middleware/auth.ts';

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Ensure database availability & schema readiness before API database handlers run
app.use('/api', async (req, res, next) => {
  if (req.path.startsWith('/assets/')) {
    next();
    return;
  }
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      error: 'Database is not configured on this deployment.',
      code: 'DB_UNAVAILABLE',
    });
    return;
  }
  try {
    await ensureSchemaReady();
    next();
  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(503).json({
      error: 'Database service is currently unavailable.',
      code: 'DB_UNAVAILABLE',
    });
  }
});

const ORDER_STAGES = [
  'Placed',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
] as const;

const PAYMENT_METHODS = [
  'Simulated Card',
  'Simulated UPI',
  'Cash on Delivery',
] as const;

const PAYMENT_STATUSES = ['Paid', 'Pending COD', 'Refunded'] as const;

const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password cannot exceed 128 characters.')
  .refine((val) => /[A-Z]/.test(val), 'Password must include at least one uppercase letter.')
  .refine((val) => /[a-z]/.test(val), 'Password must include at least one lowercase letter.')
  .refine((val) => /\d/.test(val), 'Password must include at least one number.');

const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Please enter your full name (at least 2 characters).')
      .max(80, 'Full name cannot exceed 80 characters.'),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address.')
      .max(160, 'Email address is too long.'),
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const otpRequestSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
});

const otpVerifySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Please enter a valid 6-digit verification code.'),
  name: z.string().trim().max(80).optional(),
});

interface PendingOtpRecord {
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

const pendingOtps = new Map<string, PendingOtpRecord>();

function hashOtpCode(email: string, code: string): string {
  const secret = process.env['SESSION_SECRET'] || 'ajo-mart-otp-dev-salt';
  return crypto.createHmac('sha256', secret).update(`${email}:${code}`).digest('hex');
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

// ==========================================
// Dynamic Product Spec Plate & Custom SVG Assets
// ==========================================

app.get('/api/assets/spec-plate/:slugFile', async (req: Request, res: Response) => {
  const rawParam = String(req.params['slugFile'] || '');
  const slug = rawParam.replace(/\.svg$/i, '');
  const modeParam = req.query['mode'] === 'blueprint' ? 'blueprint' : 'hardware';

  let seedProduct: SeedProductInput | undefined = ELECTROMART_PRODUCTS.find(
    (item) => item.slug === slug,
  );

  if (!seedProduct) {
    try {
      const found = await db
        .select()
        .from(products)
        .where(eq(products.slug, slug))
        .limit(1);
      const row = found[0];
      if (row) {
        seedProduct = {
          slug: row.slug,
          modelNumber: row.modelNumber,
          title: row.title,
          brand: row.brand,
          category: row.category,
          subCategory: row.subCategory,
          description: row.description,
          mrpPriceCents: row.mrpPriceCents,
          sellingPriceCents: row.sellingPriceCents,
          discountPercent: row.discountPercent,
          rating: row.rating,
          reviewCount: row.reviewCount,
          stockQuantity: row.stockQuantity,
          warrantyInfo: row.warrantyInfo,
          keySpecs: row.keySpecs || {},
          imageUrl: row.imageUrl,
          galleryImages: row.galleryImages || [],
          featured: row.featured,
          svgShape: 'peripherals',
          primaryHex: '#0F172A',
          accentHex: '#2563EB',
        };
      }
    } catch {
      // Ignore DB lookup fallback error
    }
  }

  if (!seedProduct) {
    res.status(404).send('Asset not found');
    return;
  }

  const svg =
    req.query['mode'] === 'primary'
      ? renderPrimaryProductSvg(seedProduct)
      : renderSpecPlateSvg(seedProduct, modeParam);

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(svg);
});

// ==========================================
// Authentication & Admin Bootstrap Routes
// ==========================================

app.post('/api/auth/signup', async (req: Request, res: Response) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Please check your registration details.',
      field: firstIssue?.path?.[0] || null,
    });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing[0]) {
      res.status(409).json({
        error: 'An account with this email address already exists. Please log in instead.',
        field: 'email',
      });
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);

    // Public sign-up always creates standard 'User' role.
    const inserted = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email: normalizedEmail,
        passwordHash,
        role: 'User',
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        tokenVersion: users.tokenVersion,
        createdAt: users.createdAt,
      });

    const createdUser = inserted[0];
    if (!createdUser) {
      res.status(500).json({ error: 'Unable to create your account right now.' });
      return;
    }

    const token = signSessionToken(
      createdUser.id,
      createdUser.email,
      createdUser.tokenVersion,
    );
    setSessionCookie(req, res, token);

    res.status(201).json({
      message: 'Your Ajo Mart account has been created.',
      user: {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        role: 'User',
        createdAt: createdUser.createdAt,
      },
    });
  } catch (error) {
    console.error('Sign up error:', error);
    res.status(500).json({
      error: 'Unable to create your account right now. Please try again in a moment.',
    });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Please enter both email and password.',
      field: firstIssue?.path?.[0] || null,
    });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  try {
    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    const user = found[0];
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const passwordMatches = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!passwordMatches) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const token = signSessionToken(user.id, user.email, user.tokenVersion);
    setSessionCookie(req, res, token);

    res.json({
      message: 'Welcome back to Ajo Mart.',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role === 'Admin' ? 'Admin' : 'User',
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Unable to log in right now. Please try again in a moment.',
    });
  }
});

app.post('/api/auth/otp/request', async (req: Request, res: Response) => {
  const parsed = otpRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please enter a valid email address.',
      field: 'email',
    });
    return;
  }

  const now = Date.now();
  for (const [key, rec] of pendingOtps.entries()) {
    if (rec.expiresAt < now) {
      pendingOtps.delete(key);
    }
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const code = String(crypto.randomInt(100000, 1000000));
  pendingOtps.set(normalizedEmail, {
    codeHash: hashOtpCode(normalizedEmail, code),
    expiresAt: now + 10 * 60 * 1000,
    attempts: 0,
  });

  res.json({
    message: `6-digit VIP security code generated for ${normalizedEmail}.`,
    previewCode: code,
    expiresInSeconds: 600,
  });
});

app.post('/api/auth/otp/verify', async (req: Request, res: Response) => {
  const parsed = otpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Please enter a valid email and 6-digit code.',
      field: firstIssue?.path?.[0] || null,
    });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const record = pendingOtps.get(normalizedEmail);
  if (!record || record.expiresAt < Date.now()) {
    pendingOtps.delete(normalizedEmail);
    res.status(401).json({
      error: 'Your 6-digit OTP has expired or was not requested. Please request a new code.',
      field: 'otp',
    });
    return;
  }

  if (record.attempts >= 5) {
    pendingOtps.delete(normalizedEmail);
    res.status(429).json({
      error: 'Too many incorrect OTP attempts. Please request a new 6-digit code.',
      field: 'otp',
    });
    return;
  }

  const expectedHash = hashOtpCode(normalizedEmail, parsed.data.otp);
  if (!timingSafeEqualsText(expectedHash, record.codeHash)) {
    record.attempts += 1;
    res.status(401).json({
      error: 'Invalid 6-digit code. Please check your digits and try again.',
      field: 'otp',
    });
    return;
  }

  pendingOtps.delete(normalizedEmail);

  try {
    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    let activeUser = found[0];
    if (!activeUser) {
      const derivedName =
        parsed.data.name && parsed.data.name.length >= 2
          ? parsed.data.name
          : normalizedEmail.split('@')[0]?.slice(0, 40) || 'VIP Member';

      const inserted = await db
        .insert(users)
        .values({
          name: derivedName,
          email: normalizedEmail,
          passwordHash: null,
          role: 'User',
        })
        .returning();
      activeUser = inserted[0];
    }

    if (!activeUser) {
      res.status(500).json({ error: 'Unable to complete OTP sign-in right now.' });
      return;
    }

    const token = signSessionToken(activeUser.id, activeUser.email, activeUser.tokenVersion);
    setSessionCookie(req, res, token);

    res.json({
      message: 'VIP OTP verified. Welcome to Ajo Mart.',
      user: {
        id: activeUser.id,
        name: activeUser.name,
        email: activeUser.email,
        role: activeUser.role === 'Admin' ? 'Admin' : 'User',
        createdAt: activeUser.createdAt,
      },
    });
  } catch (error) {
    console.error('OTP verify error:', error);
    res.status(500).json({ error: 'Unable to verify OTP right now. Please try again.' });
  }
});

app.post(
  '/api/auth/logout',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      if (req.authUser) {
        await db
          .update(users)
          .set({
            tokenVersion: sql`${users.tokenVersion} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(users.id, req.authUser.id));
      }
      clearSessionCookie(req, res);
      res.json({ message: 'You have been signed out.' });
    } catch (error) {
      console.error('Logout error:', error);
      clearSessionCookie(req, res);
      res.status(500).json({ error: 'Could not complete sign out cleanly.' });
    }
  },
);

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({ user: req.authUser });
});

app.get('/api/auth/admin-status', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const adminRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'Admin'));
    const hasAdmin = (adminRows[0]?.count ?? 0) > 0;
    const passcodeConfigured = Boolean(process.env['ADMIN_PASSCODE']?.trim());
    res.json({ hasAdmin, passcodeConfigured });
  } catch (error) {
    console.error('Admin status check error:', error);
    res.status(500).json({ error: 'Unable to check admin status.' });
  }
});

app.post(
  '/api/auth/claim-admin',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const adminRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, 'Admin'));
      const hasAdmin = (adminRows[0]?.count ?? 0) > 0;
      const configuredPasscode = process.env['ADMIN_PASSCODE']?.trim() || '';
      const providedPasscode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

      if (hasAdmin) {
        if (!configuredPasscode || !providedPasscode || !timingSafeEqualsText(providedPasscode, configuredPasscode)) {
          res.status(403).json({
            error:
              'An administrator already exists. Provide a valid ADMIN_PASSCODE or ask an existing admin to update your role.',
          });
          return;
        }
      }

      const updated = await db
        .update(users)
        .set({ role: 'Admin', updatedAt: new Date() })
        .where(eq(users.id, req.authUser.id))
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        });

      res.json({
        message: 'Admin privileges activated for your account.',
        user: updated[0],
      });
    } catch (error) {
      console.error('Claim admin error:', error);
      res.status(500).json({ error: 'Unable to update admin role.' });
    }
  },
);

// ==========================================
// Product Catalog & Reviews Routes
// ==========================================

app.get('/api/products', async (req: Request, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const allProducts = await db.select().from(products).orderBy(asc(products.id));

    const search = String(req.query['search'] || '').trim().toLowerCase();
    const categoriesParam = String(req.query['categories'] || '').trim();
    const subCategoriesParam = String(req.query['subCategories'] || '').trim();
    const brandsParam = String(req.query['brands'] || '').trim();
    const minPriceCents = Number(req.query['minPriceCents'] || 0);
    const maxPriceCents = Number(req.query['maxPriceCents'] || 0);
    const minRating = Number(req.query['minRating'] || 0);
    const minDiscount = Number(req.query['minDiscount'] || 0);
    const inStockOnly = req.query['inStockOnly'] === 'true' || req.query['inStockOnly'] === '1';
    const featuredOnly = req.query['featured'] === 'true';
    const sort = String(req.query['sort'] || 'popularity');

    const selectedCategories = categoriesParam
      ? categoriesParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const selectedSubCategories = subCategoriesParam
      ? subCategoriesParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const selectedBrands = brandsParam
      ? brandsParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    // Compute facets from full catalog so sidebar stays rich during filtering
    const categoryMap = new Map<string, number>();
    const brandMap = new Map<string, number>();
    let globalMinPriceCents = allProducts.length ? allProducts[0].sellingPriceCents : 0;
    let globalMaxPriceCents = 0;

    for (const p of allProducts) {
      categoryMap.set(p.category, (categoryMap.get(p.category) ?? 0) + 1);
      brandMap.set(p.brand, (brandMap.get(p.brand) ?? 0) + 1);
      if (p.sellingPriceCents < globalMinPriceCents) globalMinPriceCents = p.sellingPriceCents;
      if (p.sellingPriceCents > globalMaxPriceCents) globalMaxPriceCents = p.sellingPriceCents;
    }

    let filtered = allProducts.filter((p) => {
      if (search) {
        const haystack = `${p.title} ${p.brand} ${p.category} ${p.subCategory} ${p.modelNumber} ${p.description}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      if (selectedCategories.length > 0 && !selectedCategories.includes(p.category)) {
        return false;
      }
      if (selectedSubCategories.length > 0 && !selectedSubCategories.includes(p.subCategory)) {
        return false;
      }
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.brand)) {
        return false;
      }
      if (Number.isFinite(minPriceCents) && minPriceCents > 0 && p.sellingPriceCents < minPriceCents) {
        return false;
      }
      if (Number.isFinite(maxPriceCents) && maxPriceCents > 0 && p.sellingPriceCents > maxPriceCents) {
        return false;
      }
      if (Number.isFinite(minRating) && minRating > 0 && p.rating < minRating) {
        return false;
      }
      if (Number.isFinite(minDiscount) && minDiscount > 0 && p.discountPercent < minDiscount) {
        return false;
      }
      if (inStockOnly && p.stockQuantity <= 0) {
        return false;
      }
      if (featuredOnly && !p.featured) {
        return false;
      }
      return true;
    });

    filtered = [...filtered].sort((a, b) => {
      switch (sort) {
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

    res.json({
      products: filtered,
      totalCount: filtered.length,
      catalogCount: allProducts.length,
      facets: {
        categories: Array.from(categoryMap.entries()).map(([name, count]) => ({
          name,
          count,
        })),
        brands: Array.from(brandMap.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([name, count]) => ({ name, count })),
        minPriceCents: globalMinPriceCents,
        maxPriceCents: globalMaxPriceCents,
      },
    });
  } catch (error) {
    console.error('Products list error:', error);
    res.status(500).json({ error: 'Unable to load product catalog.' });
  }
});

app.get('/api/products/:slugOrId', async (req: Request, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const raw = String(req.params['slugOrId'] || '').trim();
    const isNumeric = /^\d+$/.test(raw);

    const found = await db
      .select()
      .from(products)
      .where(isNumeric ? eq(products.id, Number(raw)) : eq(products.slug, raw))
      .limit(1);

    const product = found[0];
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const productReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, product.id))
      .orderBy(desc(reviews.createdAt));

    const categoryPeers = await db
      .select()
      .from(products)
      .where(eq(products.category, product.category))
      .orderBy(desc(products.rating));

    const relatedProducts = categoryPeers.filter((item) => item.id !== product.id).slice(0, 4);

    res.json({
      product,
      reviews: productReviews,
      relatedProducts,
    });
  } catch (error) {
    console.error('Product detail error:', error);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3, 'Headline must be at least 3 characters.').max(120),
  comment: z.string().trim().min(8, 'Review must be at least 8 characters.').max(1200),
});

app.post(
  '/api/products/:id/reviews',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const productId = Number(req.params['id']);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review input.' });
      return;
    }

    try {
      const existing = await db
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);
      const product = existing[0];
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const inserted = await db
        .insert(reviews)
        .values({
          productId,
          userId: req.authUser?.id ?? null,
          authorName: req.authUser?.name || 'Verified Shopper',
          rating: parsed.data.rating,
          title: parsed.data.title,
          comment: parsed.data.comment,
          verifiedPurchase: true,
        })
        .returning();

      const nextCount = product.reviewCount + 1;
      const nextRating = Number(
        ((product.rating * product.reviewCount + parsed.data.rating) / nextCount).toFixed(1),
      );

      await db
        .update(products)
        .set({
          rating: nextRating,
          reviewCount: nextCount,
          updatedAt: new Date(),
        })
        .where(eq(products.id, productId));

      res.status(201).json({
        review: inserted[0],
        rating: nextRating,
        reviewCount: nextCount,
      });
    } catch (error) {
      console.error('Review post error:', error);
      res.status(500).json({ error: 'Unable to publish your review.' });
    }
  },
);

// ==========================================
// Cart & Coupon Routes
// ==========================================

async function getHydratedCart(userId: number) {
  const rows = await db
    .select({
      cartId: cartItems.id,
      productId: cartItems.productId,
      quantity: cartItems.quantity,
      product: products,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.userId, userId))
    .orderBy(asc(cartItems.id));

  let mrpTotalCents = 0;
  let subtotalCents = 0;
  for (const row of rows) {
    mrpTotalCents += row.product.mrpPriceCents * row.quantity;
    subtotalCents += row.product.sellingPriceCents * row.quantity;
  }

  return {
    items: rows.map((row) => ({
      productId: row.productId,
      quantity: row.quantity,
      product: row.product,
    })),
    mrpTotalCents,
    subtotalCents,
    discountTotalCents: Math.max(0, mrpTotalCents - subtotalCents),
  };
}

app.get('/api/cart', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const cart = await getHydratedCart(req.authUser!.id);
    res.json(cart);
  } catch (error) {
    console.error('Cart fetch error:', error);
    res.status(500).json({ error: 'Unable to load shopping cart.' });
  }
});

const cartSyncSchema = z.object({
  mode: z.enum(['merge', 'replace']).default('merge'),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(25),
      }),
    )
    .max(50),
});

app.put(
  '/api/cart',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = cartSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart sync payload.' });
      return;
    }

    const userId = req.authUser!.id;

    try {
      await ensureCatalogSeeded();
      if (parsed.data.mode === 'replace') {
        await db.delete(cartItems).where(eq(cartItems.userId, userId));
      }

      if (parsed.data.items.length > 0) {
        const requestedIds = parsed.data.items.map((i) => i.productId);
        const dbProducts = await db
          .select()
          .from(products)
          .where(inArray(products.id, requestedIds));
        const stockById = new Map(dbProducts.map((p) => [p.id, p.stockQuantity]));

        const existingRows = await db
          .select()
          .from(cartItems)
          .where(eq(cartItems.userId, userId));
        const existingQtyById = new Map(existingRows.map((r) => [r.productId, r.quantity]));

        for (const item of parsed.data.items) {
          const maxStock = stockById.get(item.productId) ?? 0;
          if (maxStock <= 0) continue;

          const currentQty = existingQtyById.get(item.productId) ?? 0;
          const targetQty = Math.min(
            maxStock,
            parsed.data.mode === 'merge' ? Math.max(currentQty, item.quantity) : item.quantity,
          );
          if (targetQty <= 0) continue;

          await db
            .insert(cartItems)
            .values({
              userId,
              productId: item.productId,
              quantity: targetQty,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [cartItems.userId, cartItems.productId],
              set: { quantity: targetQty, updatedAt: new Date() },
            });
        }
      }

      const cart = await getHydratedCart(userId);
      res.json(cart);
    } catch (error) {
      console.error('Cart sync error:', error);
      res.status(500).json({ error: 'Unable to update shopping cart.' });
    }
  },
);

app.post(
  '/api/cart/items',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const productId = Number(req.body?.productId);
    const quantity = Number(req.body?.quantity ?? 1);
    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
      res.status(400).json({ error: 'Valid productId and quantity are required.' });
      return;
    }

    const userId = req.authUser!.id;
    try {
      const found = await db
        .select()
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);
      const product = found[0];
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      if (product.stockQuantity <= 0) {
        res.status(409).json({ error: 'This product is currently out of stock.' });
        return;
      }

      const existing = await db
        .select()
        .from(cartItems)
        .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
        .limit(1);

      const nextQty = Math.min(
        product.stockQuantity,
        (existing[0]?.quantity ?? 0) + quantity,
      );

      await db
        .insert(cartItems)
        .values({ userId, productId, quantity: nextQty, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: [cartItems.userId, cartItems.productId],
          set: { quantity: nextQty, updatedAt: new Date() },
        });

      const cart = await getHydratedCart(userId);
      res.json(cart);
    } catch (error) {
      console.error('Add to cart error:', error);
      res.status(500).json({ error: 'Unable to add item to cart.' });
    }
  },
);

app.patch(
  '/api/cart/items/:productId',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const productId = Number(req.params['productId']);
    const quantity = Number(req.body?.quantity);
    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity)) {
      res.status(400).json({ error: 'Valid productId and quantity are required.' });
      return;
    }

    const userId = req.authUser!.id;

    try {
      if (quantity <= 0) {
        await db
          .delete(cartItems)
          .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
      } else {
        const found = await db
          .select({ stockQuantity: products.stockQuantity })
          .from(products)
          .where(eq(products.id, productId))
          .limit(1);
        const stock = found[0]?.stockQuantity ?? 0;
        if (stock <= 0) {
          res.status(409).json({ error: 'This item is out of stock.' });
          return;
        }
        const clampedQty = Math.min(stock, quantity);
        await db
          .insert(cartItems)
          .values({ userId, productId, quantity: clampedQty, updatedAt: new Date() })
          .onConflictDoUpdate({
            target: [cartItems.userId, cartItems.productId],
            set: { quantity: clampedQty, updatedAt: new Date() },
          });
      }

      const cart = await getHydratedCart(userId);
      res.json(cart);
    } catch (error) {
      console.error('Update cart quantity error:', error);
      res.status(500).json({ error: 'Unable to update item quantity.' });
    }
  },
);

app.delete(
  '/api/cart/items/:productId',
  verifyCsrfForCookieMutation,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const productId = Number(req.params['productId']);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    try {
      await db
        .delete(cartItems)
        .where(
          and(eq(cartItems.userId, req.authUser!.id), eq(cartItems.productId, productId)),
        );
      const cart = await getHydratedCart(req.authUser!.id);
      res.json(cart);
    } catch (error) {
      console.error('Delete cart item error:', error);
      res.status(500).json({ error: 'Unable to remove item from cart.' });
    }
  },
);

app.post('/api/coupons/validate', async (req: Request, res: Response) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotalCents = Number(req.body?.subtotalCents || 0);
  if (!code) {
    res.status(400).json({ error: 'Please enter a coupon code.' });
    return;
  }

  try {
    await ensureCatalogSeeded();
    const found = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code), eq(coupons.active, true)))
      .limit(1);

    const coupon = found[0];
    if (!coupon) {
      res.status(404).json({ error: `Coupon "${code}" is invalid or expired.` });
      return;
    }

    if (subtotalCents < coupon.minOrderCents) {
      res.status(400).json({
        error: `Coupon ${coupon.code} requires a minimum subtotal of ₹${Math.round(coupon.minOrderCents / 100).toLocaleString('en-IN')}.`,
      });
      return;
    }

    const discountCents =
      coupon.discountType === 'percent'
        ? Math.round((subtotalCents * coupon.discountValue) / 100)
        : Math.min(subtotalCents, coupon.discountValue);

    res.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountCents,
      description:
        coupon.discountType === 'percent'
          ? `${coupon.discountValue}% instant savings applied`
          : `₹${Math.round(coupon.discountValue / 100).toLocaleString('en-IN')} flat savings applied`,
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    res.status(500).json({ error: 'Unable to validate coupon right now.' });
  }
});

// ==========================================
// Checkout & Order Tracking Routes
// ==========================================

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required.').max(100),
  customerEmail: z.string().trim().email('Valid email address is required.').max(160),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid contact phone number.')
    .max(24),
  shippingAddress: z.string().trim().min(5, 'Street address is required.').max(240),
  shippingCity: z.string().trim().min(2, 'City is required.').max(80),
  shippingState: z.string().trim().min(2, 'State / region is required.').max(80),
  shippingPincode: z.string().trim().min(4, 'Postal / PIN code is required.').max(16),
  paymentMethod: z.enum(PAYMENT_METHODS),
  couponCode: z.string().trim().max(32).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1, 'Your cart is empty.')
    .max(50),
});

app.post(
  '/api/orders',
  verifyCsrfForCookieMutation,
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your checkout details.',
      });
      return;
    }

    const input = parsed.data;
    const normalizedEmail = input.customerEmail.toLowerCase();

    try {
      await ensureCatalogSeeded();

      const result = await db.transaction(async (tx) => {
        // Aggregate duplicate productIds safely
        const qtyMap = new Map<number, number>();
        for (const item of input.items) {
          qtyMap.set(item.productId, (qtyMap.get(item.productId) ?? 0) + item.quantity);
        }

        const productIds = Array.from(qtyMap.keys());
        const dbProducts = await tx
          .select()
          .from(products)
          .where(inArray(products.id, productIds));

        if (dbProducts.length !== productIds.length) {
          throw new Error('PRODUCT_MISSING');
        }

        const productById = new Map(dbProducts.map((p) => [p.id, p]));

        let mrpTotalCents = 0;
        let sellingSubtotalCents = 0;

        for (const [productId, quantity] of qtyMap.entries()) {
          const product = productById.get(productId);
          if (!product) {
            throw new Error('PRODUCT_MISSING');
          }

          const updatedStock = await tx
            .update(products)
            .set({
              stockQuantity: sql`${products.stockQuantity} - ${quantity}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(products.id, productId),
                sql`${products.stockQuantity} >= ${quantity}`,
              ),
            )
            .returning({ id: products.id });

          if (!updatedStock[0]) {
            throw new Error(`OUT_OF_STOCK:${product.title}`);
          }

          mrpTotalCents += product.mrpPriceCents * quantity;
          sellingSubtotalCents += product.sellingPriceCents * quantity;
        }

        const discountTotalCents = Math.max(0, mrpTotalCents - sellingSubtotalCents);
        let appliedCouponCode: string | null = null;
        let couponDiscountCents = 0;

        if (input.couponCode && input.couponCode.trim().length > 0) {
          const codeUpper = input.couponCode.trim().toUpperCase();
          const couponRows = await tx
            .select()
            .from(coupons)
            .where(and(eq(coupons.code, codeUpper), eq(coupons.active, true)))
            .limit(1);
          const coupon = couponRows[0];
          if (!coupon) {
            throw new Error(`INVALID_COUPON:${codeUpper}`);
          }
          if (sellingSubtotalCents < coupon.minOrderCents) {
            throw new Error(
              `COUPON_MIN:${coupon.code}:${(coupon.minOrderCents / 100).toFixed(0)}`,
            );
          }
          appliedCouponCode = coupon.code;
          couponDiscountCents =
            coupon.discountType === 'percent'
              ? Math.round((sellingSubtotalCents * coupon.discountValue) / 100)
              : Math.min(sellingSubtotalCents, coupon.discountValue);
        }

        const postCouponSubtotal = Math.max(0, sellingSubtotalCents - couponDiscountCents);
        const shippingCents = postCouponSubtotal >= 99900 ? 0 : 9900;
        const totalCents = postCouponSubtotal + shippingCents;

        const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
        const orderNumber = `EM-${new Date().getFullYear()}-${randomSuffix}`;
        const paymentStatus =
          input.paymentMethod === 'Cash on Delivery' ? 'Pending COD' : 'Paid';

        const insertedOrders = await tx
          .insert(orders)
          .values({
            orderNumber,
            userId: req.authUser?.id ?? null,
            customerName: input.customerName,
            customerEmail: normalizedEmail,
            customerPhone: input.customerPhone,
            shippingAddress: input.shippingAddress,
            shippingCity: input.shippingCity,
            shippingState: input.shippingState,
            shippingPincode: input.shippingPincode,
            paymentMethod: input.paymentMethod,
            paymentStatus,
            couponCode: appliedCouponCode,
            mrpTotalCents,
            discountTotalCents,
            couponDiscountCents,
            shippingCents,
            totalCents,
            status: 'Placed',
          })
          .returning();

        const createdOrder = insertedOrders[0]!;

        const itemRows = Array.from(qtyMap.entries()).map(([productId, quantity]) => {
          const product = productById.get(productId)!;
          return {
            orderId: createdOrder.id,
            productId: product.id,
            productTitle: product.title,
            modelNumber: product.modelNumber,
            brand: product.brand,
            productImage: product.imageUrl,
            unitPriceCents: product.sellingPriceCents,
            mrpPriceCents: product.mrpPriceCents,
            quantity,
          };
        });

        const insertedItems = await tx.insert(orderItems).values(itemRows).returning();

        if (req.authUser) {
          await tx.delete(cartItems).where(eq(cartItems.userId, req.authUser.id));
        }

        return {
          order: { ...createdOrder, items: insertedItems },
          items: insertedItems,
        };
      });

      res.status(201).json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'PRODUCT_MISSING') {
        res.status(400).json({ error: 'One or more products in your cart are unavailable.' });
        return;
      }
      if (msg.startsWith('OUT_OF_STOCK:')) {
        res.status(409).json({
          error: `Insufficient stock for ${msg.slice('OUT_OF_STOCK:'.length)}. Please adjust quantity.`,
        });
        return;
      }
      if (msg.startsWith('INVALID_COUPON:')) {
        res.status(400).json({ error: 'The applied coupon code is invalid or expired.' });
        return;
      }
      if (msg.startsWith('COUPON_MIN:')) {
        const [, code, minAmt] = msg.split(':');
        res.status(400).json({
          error: `Coupon ${code} requires a minimum order of ₹${Number(minAmt).toLocaleString('en-IN')}.`,
        });
        return;
      }
      console.error('Order creation error:', error);
      res.status(500).json({ error: 'Unable to place your order right now.' });
    }
  },
);

async function attachOrderItems<T extends { id: number }>(orderList: T[]) {
  if (orderList.length === 0) return [];
  const ids = orderList.map((o) => o.id);
  const allItems = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, ids))
    .orderBy(asc(orderItems.id));

  const itemsByOrder = new Map<number, typeof allItems>();
  for (const item of allItems) {
    const arr = itemsByOrder.get(item.orderId) || [];
    arr.push(item);
    itemsByOrder.set(item.orderId, arr);
  }

  return orderList.map((o) => ({
    ...o,
    items: itemsByOrder.get(o.id) || [],
  }));
}

app.get('/api/orders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(
        sql`${orders.userId} = ${req.authUser!.id} OR LOWER(${orders.customerEmail}) = ${req.authUser!.email.toLowerCase()}`,
      )
      .orderBy(desc(orders.createdAt));

    const hydrated = await attachOrderItems(userOrders);
    res.json({ orders: hydrated });
  } catch (error) {
    console.error('Fetch user orders error:', error);
    res.status(500).json({ error: 'Unable to load your orders.' });
  }
});

app.get('/api/orders/lookup', async (req: Request, res: Response) => {
  const orderNumber = String(req.query['orderNumber'] || '').trim().toUpperCase();
  const email = String(req.query['email'] || '').trim().toLowerCase();

  if (!orderNumber || !email) {
    res.status(400).json({ error: 'Both Order Number and Email address are required.' });
    return;
  }

  try {
    const found = await db
      .select()
      .from(orders)
      .where(and(eq(orders.orderNumber, orderNumber), eq(orders.customerEmail, email)))
      .limit(1);

    if (!found[0]) {
      res.status(404).json({
        error: 'No order found matching that Order Number and Email address.',
      });
      return;
    }

    const hydrated = await attachOrderItems(found);
    res.json({ order: hydrated[0] });
  } catch (error) {
    console.error('Order lookup error:', error);
    res.status(500).json({ error: 'Unable to look up that order right now.' });
  }
});

// ==========================================
// Protected Admin APIs (RBAC: Admin Only)
// ==========================================

const adminProductSchema = z.object({
  title: z.string().trim().min(3).max(180),
  modelNumber: z.string().trim().min(2).max(60),
  brand: z.string().trim().min(2).max(60),
  category: z.string().trim().min(2).max(80),
  subCategory: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  mrpPriceCents: z.number().int().positive(),
  sellingPriceCents: z.number().int().positive(),
  stockQuantity: z.number().int().min(0),
  warrantyInfo: z.string().trim().min(2).max(160),
  keySpecs: z.record(z.string(), z.string()).default({}),
  imageUrl: z.string().trim().optional(),
  featured: z.boolean().default(false),
});

app.get(
  '/api/admin/meta',
  requireAuth,
  requireRole('Admin'),
  async (_req: AuthRequest, res: Response) => {
    try {
      await ensureCatalogSeeded();
      const [allProducts, allOrders, allUsers] = await Promise.all([
        db.select().from(products),
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            createdAt: users.createdAt,
          })
          .from(users),
      ]);

      const categoryStats = new Map<string, { count: number; totalStock: number }>();
      const brandStats = new Map<string, { count: number; totalStock: number }>();
      let lowStockCount = 0;

      for (const p of allProducts) {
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
      for (const o of allOrders) {
        if (o.paymentStatus !== 'Refunded') {
          totalRevenueCents += o.totalCents;
        }
        if (o.paymentStatus === 'Paid') paidOrdersCount++;
        if (o.paymentStatus === 'Pending COD') pendingCodCount++;
      }

      res.json({
        summary: {
          totalProducts: allProducts.length,
          lowStockCount,
          totalOrders: allOrders.length,
          totalUsers: allUsers.length,
          totalRevenueCents,
          paidOrdersCount,
          pendingCodCount,
        },
        categories: Array.from(categoryStats.entries()).map(([name, v]) => ({
          name,
          ...v,
        })),
        brands: Array.from(brandStats.entries())
          .sort((a, b) => b[1].count - a[1].count)
          .map(([name, v]) => ({ name, ...v })),
      });
    } catch (error) {
      console.error('Admin meta error:', error);
      res.status(500).json({ error: 'Unable to load admin summary.' });
    }
  },
);

app.post(
  '/api/admin/products',
  verifyCsrfForCookieMutation,
  requireAuth,
  requireRole('Admin'),
  async (req: AuthRequest, res: Response) => {
    const parsed = adminProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product payload.',
      });
      return;
    }

    const d = parsed.data;
    if (d.sellingPriceCents > d.mrpPriceCents) {
      res.status(400).json({ error: 'Selling price cannot exceed MRP price.' });
      return;
    }

    const baseSlug = slugify(`${d.brand}-${d.title}`) || `product-${Date.now()}`;
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const discountPercent = Math.max(
      0,
      Math.round(((d.mrpPriceCents - d.sellingPriceCents) / d.mrpPriceCents) * 100),
    );
    const categorySample = ELECTROMART_PRODUCTS.find(
      (item) => item.category.toLowerCase() === d.category.toLowerCase(),
    );
    const primaryImg =
      d.imageUrl?.trim() || categorySample?.imageUrl || '/products/apple-iphone-15-pro-max.jpg';

    try {
      const inserted = await db
        .insert(products)
        .values({
          slug,
          modelNumber: d.modelNumber,
          title: d.title,
          brand: d.brand,
          category: d.category,
          subCategory: d.subCategory,
          description: d.description,
          mrpPriceCents: d.mrpPriceCents,
          sellingPriceCents: d.sellingPriceCents,
          discountPercent,
          rating: 4.6,
          reviewCount: 0,
          stockQuantity: d.stockQuantity,
          warrantyInfo: d.warrantyInfo,
          keySpecs: d.keySpecs,
          imageUrl: primaryImg,
          galleryImages: [primaryImg],
          featured: d.featured,
        })
        .returning();

      res.status(201).json({ product: inserted[0] });
    } catch (error) {
      console.error('Admin create product error:', error);
      res.status(400).json({
        error: 'Unable to create product. Ensure model number is unique.',
      });
    }
  },
);

app.patch(
  '/api/admin/products/:id',
  verifyCsrfForCookieMutation,
  requireAuth,
  requireRole('Admin'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const parsed = adminProductSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product update payload.',
      });
      return;
    }

    try {
      const existing = await db.select().from(products).where(eq(products.id, id)).limit(1);
      const current = existing[0];
      if (!current) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const nextMrp = parsed.data.mrpPriceCents ?? current.mrpPriceCents;
      const nextSelling = parsed.data.sellingPriceCents ?? current.sellingPriceCents;
      if (nextSelling > nextMrp) {
        res.status(400).json({ error: 'Selling price cannot exceed MRP price.' });
        return;
      }

      const discountPercent = Math.max(
        0,
        Math.round(((nextMrp - nextSelling) / nextMrp) * 100),
      );

      const nextImage = parsed.data.imageUrl?.trim();
      const updated = await db
        .update(products)
        .set({
          ...parsed.data,
          ...(nextImage ? { imageUrl: nextImage, galleryImages: [nextImage] } : {}),
          discountPercent,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      res.json({ product: updated[0] });
    } catch (error) {
      console.error('Admin update product error:', error);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  },
);

app.delete(
  '/api/admin/products/:id',
  verifyCsrfForCookieMutation,
  requireAuth,
  requireRole('Admin'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    try {
      const deleted = await db
        .delete(products)
        .where(eq(products.id, id))
        .returning({ id: products.id });

      if (!deleted[0]) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ deletedId: id });
    } catch (error) {
      console.error('Admin delete product error:', error);
      res.status(500).json({ error: 'Unable to delete product.' });
    }
  },
);

app.get(
  '/api/admin/orders',
  requireAuth,
  requireRole('Admin'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
      const hydrated = await attachOrderItems(allOrders);
      res.json({ orders: hydrated });
    } catch (error) {
      console.error('Admin orders error:', error);
      res.status(500).json({ error: 'Unable to load orders.' });
    }
  },
);

app.patch(
  '/api/admin/orders/:id/status',
  verifyCsrfForCookieMutation,
  requireAuth,
  requireRole('Admin'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    const parsed = z.object({ status: z.enum(ORDER_STAGES) }).safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid order ID or status stage.' });
      return;
    }

    try {
      const updated = await db
        .update(orders)
        .set({ status: parsed.data.status, updatedAt: new Date() })
        .where(eq(orders.id, id))
        .returning();
      if (!updated[0]) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const hydrated = await attachOrderItems(updated);
      res.json({ order: hydrated[0] });
    } catch (error) {
      console.error('Admin update order status error:', error);
      res.status(500).json({ error: 'Unable to update order status.' });
    }
  },
);

app.patch(
  '/api/admin/orders/:id/payment',
  verifyCsrfForCookieMutation,
  requireAuth,
  requireRole('Admin'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    const parsed = z.object({ paymentStatus: z.enum(PAYMENT_STATUSES) }).safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid order ID or payment status.' });
      return;
    }

    try {
      const updated = await db
        .update(orders)
        .set({ paymentStatus: parsed.data.paymentStatus, updatedAt: new Date() })
        .where(eq(orders.id, id))
        .returning();
      if (!updated[0]) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const hydrated = await attachOrderItems(updated);
      res.json({ order: hydrated[0] });
    } catch (error) {
      console.error('Admin update payment status error:', error);
      res.status(500).json({ error: 'Unable to update payment status.' });
    }
  },
);

app.get(
  '/api/admin/users',
  requireAuth,
  requireRole('Admin'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const allUsers = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(asc(users.id));
      res.json({ users: allUsers });
    } catch (error) {
      console.error('Admin users error:', error);
      res.status(500).json({ error: 'Unable to load users.' });
    }
  },
);

app.patch(
  '/api/admin/users/:id/role',
  verifyCsrfForCookieMutation,
  requireAuth,
  requireRole('Admin'),
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params['id']);
    const parsed = z.object({ role: z.enum(['User', 'Admin']) }).safeParse(req.body);
    if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
      res.status(400).json({ error: 'Invalid user ID or role.' });
      return;
    }

    if (id === req.authUser!.id && parsed.data.role !== 'Admin') {
      res.status(400).json({ error: 'You cannot revoke your own active Admin role.' });
      return;
    }

    try {
      const updated = await db
        .update(users)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        });
      if (!updated[0]) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: updated[0] });
    } catch (error) {
      console.error('Admin update role error:', error);
      res.status(500).json({ error: 'Unable to update user role.' });
    }
  },
);

// ==========================================
// Vite Middleware / Static Production Mount
// ==========================================

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ajo Mart server running on http://0.0.0.0:${PORT}`);
  });
}

const isVercelRuntime = Boolean(process.env['VERCEL']);
if (!isVercelRuntime) {
  startServer();
}

export default app;
