import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, ShoppingCart, Star, X } from 'lucide-react';
import type { Product } from '../types.ts';
import { formatMoney } from '../lib/format.ts';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onOpenFullDetail: (slug: string) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onOpenFullDetail,
}) => {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const specsEntries = Object.entries(product.keySpecs || {});
  const inStock = product.stockQuantity > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Close quick view"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          {/* Left Image */}
          <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] p-5">
            <div className="flex aspect-[4/3] items-center justify-center">
              <img
                src={product.imageUrl}
                alt={product.title}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500">
              <span className="font-mono">Model: {product.modelNumber}</span>
              <span>{product.subCategory}</span>
            </div>
          </div>

          {/* Right Info */}
          <div className="flex flex-col justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                <span>{product.brand}</span>
                <span className="text-slate-300">·</span>
                <span className="text-slate-500">{product.category}</span>
              </div>

              <h2
                id="quick-view-title"
                className="mb-2 pr-8 text-lg font-bold leading-snug text-[#0F172A]"
              >
                {product.title}
              </h2>

              <div className="mb-3 flex items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-1 rounded bg-[#059669] px-2 py-0.5 font-bold text-white tabular-nums">
                  {product.rating.toFixed(1)}
                  <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                </span>
                <span className="text-slate-500 tabular-nums">
                  {product.reviewCount.toLocaleString()} verified ratings
                </span>
              </div>

              <div className="mb-3 flex flex-wrap items-baseline gap-2.5 rounded-lg bg-slate-50 p-3">
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  {formatMoney(product.sellingPriceCents)}
                </span>
                {product.mrpPriceCents > product.sellingPriceCents && (
                  <span className="text-sm text-slate-400 line-through tabular-nums">
                    {formatMoney(product.mrpPriceCents)}
                  </span>
                )}
                {product.discountPercent > 0 && (
                  <span className="text-xs font-bold text-[#EA580C] tabular-nums">
                    {product.discountPercent}% OFF
                  </span>
                )}
              </div>

              <p className="mb-3 text-sm leading-relaxed text-slate-600">
                {product.description}
              </p>

              <div className="mb-4 flex items-center gap-2 text-xs font-medium text-slate-700">
                <ShieldCheck className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                <span>{product.warrantyInfo}</span>
              </div>

              {specsEntries.length > 0 && (
                <div className="mb-4 space-y-1.5 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Key Specifications
                  </p>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {specsEntries.slice(0, 4).map(([k, v]) => (
                      <li key={k} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold text-[#0F172A]">{k}:</strong> {v}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-3">
                <label htmlFor="qv-qty" className="text-xs font-semibold text-slate-600">
                  Qty
                </label>
                <select
                  id="qv-qty"
                  value={quantity}
                  disabled={!inStock}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="rounded-md border border-slate-300 px-2.5 py-2 text-sm font-semibold text-[#0F172A]"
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
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => {
                    onAddToCart(product, quantity);
                    onClose();
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500"
                >
                  <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                  {inStock ? 'Add to Cart' : 'Out of Stock'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullDetail(product.slug);
                }}
                className="w-full rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                Open Full Product Page &amp; Reviews
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
