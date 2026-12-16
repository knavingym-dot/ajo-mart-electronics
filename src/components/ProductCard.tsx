import React from 'react';
import { Eye, ShoppingCart, Star } from 'lucide-react';
import type { Product } from '../types.ts';
import { formatMoney } from '../lib/format.ts';

interface ProductCardProps {
  product: Product;
  onSelectProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelectProduct,
  onQuickView,
  onAddToCart,
}) => {
  const inStock = product.stockQuantity > 0;
  const lowStock = inStock && product.stockQuantity <= 6;
  const savingsCents = Math.max(0, product.mrpPriceCents - product.sellingPriceCents);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-xl border border-amber-200/80 bg-white transition duration-150 hover:border-amber-400 hover:shadow-md">
      <div>
        {/* Image Container */}
        <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-amber-100 bg-[#F8FAFC] p-3">
          <button
            type="button"
            onClick={() => onSelectProduct(product.slug)}
            className="flex h-full w-full items-center justify-center focus-visible:outline-2 focus-visible:outline-[#059669]"
            aria-label={`View ${product.title}`}
          >
            <img
              src={product.imageUrl}
              alt={product.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain transition duration-200 group-hover:scale-[1.03]"
            />
          </button>

          {product.discountPercent > 0 && (
            <span className="absolute left-2.5 top-2.5 rounded bg-[#EA580C] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums shadow-sm">
              {product.discountPercent}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="absolute right-2.5 top-2.5 rounded-md border border-amber-200 bg-white/95 p-1.5 text-slate-600 shadow-sm transition hover:border-[#059669] hover:text-[#059669]"
            aria-label={`Quick view ${product.title}`}
            title="Quick View"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>

        {/* Product Info */}
        <div className="p-3.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#059669]">
              {product.brand}
            </span>
            <span className="truncate font-mono text-[11px] text-slate-400">
              {product.modelNumber}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectProduct(product.slug)}
            className="mb-2 line-clamp-2 min-h-[40px] text-left text-sm font-semibold leading-snug text-[#064E3B] transition hover:text-[#059669]"
          >
            {product.title}
          </button>

          {/* Rating & Reviews */}
          <div className="mb-2.5 flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded bg-[#059669] px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
              {product.rating.toFixed(1)}
              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
            </span>
            <span className="text-slate-500 tabular-nums">
              ({product.reviewCount.toLocaleString()})
            </span>
            <span className="ml-auto text-[11px] font-medium text-slate-500">
              {inStock ? (
                lowStock ? (
                  <span className="font-semibold text-[#EA580C]">
                    Only {product.stockQuantity} left
                  </span>
                ) : (
                  <span className="text-[#059669]">In Stock</span>
                )
              ) : (
                <span className="font-semibold text-red-600">Out of Stock</span>
              )}
            </span>
          </div>

          {/* Pricing */}
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-lg font-extrabold text-[#064E3B] tabular-nums">
              {formatMoney(product.sellingPriceCents)}
            </span>
            {product.mrpPriceCents > product.sellingPriceCents && (
              <span className="text-xs text-slate-400 line-through tabular-nums">
                {formatMoney(product.mrpPriceCents)}
              </span>
            )}
            {savingsCents > 0 && (
              <span className="text-[11px] font-semibold text-[#059669] tabular-nums">
                Save {formatMoney(savingsCents)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer Action */}
      <div className="border-t border-amber-100 px-3.5 py-2.5">
        <button
          type="button"
          disabled={!inStock}
          onClick={() => onAddToCart(product)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#047857] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
        >
          <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
          {inStock ? 'Add to Cart' : 'Unavailable'}
        </button>
      </div>
    </article>
  );
};
