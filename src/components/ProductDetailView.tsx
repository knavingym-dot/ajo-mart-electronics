import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import type { ActiveRoute, AuthUser, Product, ProductReview } from '../types.ts';
import { ApiError, fetchProductDetail, postProductReview } from '../lib/api.ts';
import { formatDateShort, formatMoney } from '../lib/format.ts';
import { ProductCard } from './ProductCard.tsx';

interface ProductDetailViewProps {
  slug: string;
  user: AuthUser | null;
  pincode: string;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onQuickView: (product: Product) => void;
  onNavigate: (route: ActiveRoute) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  slug,
  user,
  pincode,
  onAddToCart,
  onBuyNow,
  onQuickView,
  onNavigate,
}) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Review form state
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revError, setRevError] = useState<string | null>(null);
  const [revSuccess, setRevSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setActiveImageIdx(0);
    setQuantity(1);
    setRevSuccess(null);
    setRevError(null);

    fetchProductDetail(slug)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setReviews(res.reviews);
        setRelatedProducts(res.relatedProducts);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load product.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setRevError(null);
    setRevSuccess(null);
    setRevSubmitting(true);

    try {
      const res = await postProductReview(product.id, {
        rating: revRating,
        title: revTitle,
        comment: revComment,
      });
      setReviews((prev) => [res.review, ...prev]);
      setProduct((prev) =>
        prev
          ? { ...prev, rating: res.rating, reviewCount: res.reviewCount }
          : prev,
      );
      setRevTitle('');
      setRevComment('');
      setRevRating(5);
      setRevSuccess('Your verified review has been published.');
    } catch (err) {
      setRevError(
        err instanceof ApiError ? err.message : 'Unable to submit review right now.',
      );
    } finally {
      setRevSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 lg:px-6">
        <div className="h-[460px] animate-pulse rounded-xl border border-slate-200 bg-white p-6" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <h2 className="mb-2 text-lg font-bold text-[#0F172A]">
            {error || 'Product not found'}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'store' })}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  const gallery =
    product.galleryImages && product.galleryImages.length > 0
      ? product.galleryImages
      : [product.imageUrl];
  const activeImg = gallery[activeImageIdx] || product.imageUrl;
  const inStock = product.stockQuantity > 0;
  const savingsCents = Math.max(0, product.mrpPriceCents - product.sellingPriceCents);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'store' })}
          className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Electronics
        </button>
        <span>/</span>
        <span>{product.category}</span>
        <span>/</span>
        <span>{product.subCategory}</span>
        <span>/</span>
        <span className="font-mono text-slate-700">{product.modelNumber}</span>
      </nav>

      {/* Main Product Showcase */}
      <div className="mb-8 grid gap-8 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8 lg:grid-cols-12">
        {/* 3-Image Gallery */}
        <div className="lg:col-span-5">
          <div className="mb-3 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] p-6">
            <img
              src={activeImg}
              alt={`${product.title} view ${activeImageIdx + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full object-contain"
            />
          </div>
          {gallery.length > 1 && (
            <div className="grid grid-cols-3 gap-2.5">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`overflow-hidden rounded-lg border p-2 transition ${
                    activeImageIdx === idx
                      ? 'border-[#2563EB] bg-blue-50/40 ring-2 ring-[#2563EB]/25'
                      : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="mx-auto h-16 w-full object-contain"
                  />
                  <span className="mt-1 block text-center text-[10px] font-semibold text-slate-500">
                    {idx === 0 ? 'Product' : `View ${idx + 1}`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Buy Box & Specs Summary */}
        <div className="lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[#2563EB]">
              {product.brand}
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono text-slate-500">Model {product.modelNumber}</span>
          </div>

          <h1 className="mb-3 text-xl font-extrabold leading-snug text-[#0F172A] sm:text-2xl">
            {product.title}
          </h1>

          <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 rounded bg-[#059669] px-2 py-0.5 font-bold text-white tabular-nums">
              {product.rating.toFixed(1)}
              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
            </span>
            <span className="font-medium text-slate-600 tabular-nums">
              {product.reviewCount.toLocaleString()} customer ratings
            </span>
            <span className="text-slate-300">|</span>
            {inStock ? (
              <span className="font-bold text-[#059669]">
                In Stock ({product.stockQuantity} units available)
              </span>
            ) : (
              <span className="font-bold text-red-600">Currently Out of Stock</span>
            )}
          </div>

          {/* Pricing Card */}
          <div className="mb-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
                {formatMoney(product.sellingPriceCents)}
              </span>
              {product.mrpPriceCents > product.sellingPriceCents && (
                <span className="text-sm text-slate-400 line-through tabular-nums">
                  MRP {formatMoney(product.mrpPriceCents)}
                </span>
              )}
              {product.discountPercent > 0 && (
                <span className="rounded bg-[#EA580C] px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                  {product.discountPercent}% OFF
                </span>
              )}
            </div>
            {savingsCents > 0 && (
              <p className="mt-1 text-xs font-semibold text-[#059669] tabular-nums">
                You save {formatMoney(savingsCents)} · Use code ELECTRO10 at checkout for 10% extra
              </p>
            )}
          </div>

          <p className="mb-5 text-sm leading-relaxed text-slate-700">
            {product.description}
          </p>

          {/* Delivery & Warranty */}
          <div className="mb-6 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-bold text-[#0F172A]">
                  Express Delivery to {pincode}
                </p>
                <p className="text-slate-500">
                  Free shipping on orders ₹999+ · Dispatched within 24 hrs
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-bold text-[#0F172A]">Warranty Protection</p>
                <p className="text-slate-500">{product.warrantyInfo}</p>
              </div>
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="pdp-qty" className="text-xs font-bold text-slate-600">
                Quantity
              </label>
              <select
                id="pdp-qty"
                value={quantity}
                disabled={!inStock}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold text-[#0F172A]"
              >
                {Array.from(
                  { length: Math.min(10, Math.max(1, product.stockQuantity)) },
                  (_, i) => i + 1,
                ).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => onAddToCart(product, quantity)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </button>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => onBuyNow(product, quantity)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#EA580C] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>
          </div>
        </div>
      </div>

      {/* Technical Specifications & Reviews */}
      <div className="mb-10 grid gap-6 lg:grid-cols-12">
        {/* Technical Specs Table */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="mb-4 text-base font-extrabold text-[#0F172A]">
            Technical Specifications
          </h2>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="grid grid-cols-3 gap-2 py-2.5">
              <dt className="font-semibold text-slate-500">Brand</dt>
              <dd className="col-span-2 font-medium text-[#0F172A]">{product.brand}</dd>
            </div>
            <div className="grid grid-cols-3 gap-2 py-2.5">
              <dt className="font-semibold text-slate-500">Model No.</dt>
              <dd className="col-span-2 font-mono text-xs text-[#0F172A]">
                {product.modelNumber}
              </dd>
            </div>
            <div className="grid grid-cols-3 gap-2 py-2.5">
              <dt className="font-semibold text-slate-500">Department</dt>
              <dd className="col-span-2 text-[#0F172A]">
                {product.category} — {product.subCategory}
              </dd>
            </div>
            {Object.entries(product.keySpecs || {}).map(([key, val]) => (
              <div key={key} className="grid grid-cols-3 gap-2 py-2.5">
                <dt className="font-semibold text-slate-500">{key}</dt>
                <dd className="col-span-2 text-[#0F172A]">{val}</dd>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2 py-2.5">
              <dt className="font-semibold text-slate-500">Warranty</dt>
              <dd className="col-span-2 text-[#0F172A]">{product.warrantyInfo}</dd>
            </div>
          </dl>
        </section>

        {/* Customer Reviews & Write Review */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-extrabold text-[#0F172A]">
                Customer Reviews
              </h2>
              <p className="text-xs text-slate-500">
                Average {product.rating.toFixed(1)} out of 5 across{' '}
                {product.reviewCount.toLocaleString()} ratings
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-2.5 py-1 text-sm font-bold text-white tabular-nums">
              {product.rating.toFixed(1)}
              <Star className="h-4 w-4 fill-current" />
            </span>
          </div>

          {/* Write a Review */}
          <div className="mb-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-2 text-sm font-bold text-[#0F172A]">Write a Review</h3>
            {user ? (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="rev-rating" className="text-xs font-semibold text-slate-600">
                    Your Rating:
                  </label>
                  <select
                    id="rev-rating"
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                  >
                    <option value={5}>5 Stars — Excellent</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Average</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Poor</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Review headline (e.g. Fast performance and bright OLED screen)"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
                <textarea
                  required
                  minLength={8}
                  maxLength={1200}
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share how the hardware performs in daily use..."
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
                {revError && <p className="text-xs font-medium text-red-600">{revError}</p>}
                {revSuccess && (
                  <p className="text-xs font-medium text-[#059669]">{revSuccess}</p>
                )}
                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {revSubmitting ? 'Publishing...' : 'Publish Review'}
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-600">
                  Sign in to your Ajo Mart account to rate and review this product.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ view: 'account', mode: 'login' })}
                  className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Sign In to Review
                </button>
              </div>
            )}
          </div>

          {/* Review List */}
          {reviews.length === 0 ? (
            <p className="text-sm text-slate-500">
              No written reviews yet for this model. Be the first to share your experience.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reviews.map((rev) => (
                <article key={rev.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-[#059669] px-1.5 py-0.5 text-[11px] font-bold text-white">
                        {rev.rating} ★
                      </span>
                      <h4 className="text-sm font-bold text-[#0F172A]">{rev.title}</h4>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {formatDateShort(rev.createdAt)}
                    </span>
                  </div>
                  <p className="mb-2 text-sm text-slate-700">{rev.comment}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{rev.authorName}</span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[#059669]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified Buyer
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-extrabold text-[#0F172A]">
            More in {product.category}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                onSelectProduct={(s) => onNavigate({ view: 'product', slug: s })}
                onQuickView={onQuickView}
                onAddToCart={(p) => onAddToCart(p, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
