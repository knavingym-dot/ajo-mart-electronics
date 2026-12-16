import React, { useEffect } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import type { CartItem } from '../types.ts';
import { formatMoney } from '../lib/format.ts';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: number, quantity: number) => void;
  onRemoveItem: (productId: number) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const mrpTotalCents = items.reduce(
    (sum, item) => sum + item.product.mrpPriceCents * item.quantity,
    0,
  );
  const subtotalCents = items.reduce(
    (sum, item) => sum + item.product.sellingPriceCents * item.quantity,
    0,
  );
  const savingsCents = Math.max(0, mrpTotalCents - subtotalCents);
  const freeShippingThreshold = 99900;
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotalCents);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/55 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F172A] px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#F97316]" />
            <h2 className="text-base font-bold">
              Shopping Cart <span className="text-slate-300 tabular-nums">({totalCount})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            aria-label="Close shopping cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free Shipping Banner */}
        <div className="border-b border-slate-200 bg-blue-50 px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
            <Truck className="h-4 w-4 shrink-0 text-[#2563EB]" />
            {items.length === 0 ? (
              <span>Free express shipping on electronics orders over ₹999.</span>
            ) : remainingForFreeShipping === 0 ? (
              <span className="text-[#059669]">
                Your order qualifies for FREE Express Shipping!
              </span>
            ) : (
              <span>
                Add <strong className="tabular-nums">{formatMoney(remainingForFreeShipping)}</strong>{' '}
                more for FREE Express Shipping.
              </span>
            )}
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="mb-3 h-12 w-12 text-slate-300" />
              <p className="mb-1 text-base font-bold text-[#0F172A]">Your cart is empty</p>
              <p className="mb-5 text-sm text-slate-500">
                Browse 216+ electronics across 20 departments to add items.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-3.5 py-4 first:pt-0">
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.title}
                    referrerPolicy="no-referrer"
                    className="h-20 w-24 shrink-0 rounded-lg border border-slate-200 bg-[#F8FAFC] object-contain p-1.5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase text-[#2563EB]">
                      {item.product.brand}
                    </p>
                    <p className="mb-1 line-clamp-2 text-xs font-bold text-[#0F172A]">
                      {item.product.title}
                    </p>
                    <div className="mb-2 flex items-baseline gap-2">
                      <span className="text-sm font-extrabold text-[#0F172A] tabular-nums">
                        {formatMoney(item.product.sellingPriceCents * item.quantity)}
                      </span>
                      {item.product.mrpPriceCents > item.product.sellingPriceCents && (
                        <span className="text-[11px] text-slate-400 line-through tabular-nums">
                          {formatMoney(item.product.mrpPriceCents * item.quantity)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center rounded-md border border-slate-300 bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                          className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                          aria-label={`Decrease quantity for ${item.product.title}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[28px] text-center text-xs font-bold text-[#0F172A] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.product.stockQuantity}
                          onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                          className="px-2 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          aria-label={`Increase quantity for ${item.product.title}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-red-600"
                        aria-label={`Remove ${item.product.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-4">
            <div className="mb-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total MRP</span>
                <span className="tabular-nums">{formatMoney(mrpTotalCents)}</span>
              </div>
              {savingsCents > 0 && (
                <div className="flex justify-between font-semibold text-[#059669]">
                  <span>Catalog Discount</span>
                  <span className="tabular-nums">-{formatMoney(savingsCents)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-[#0F172A]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(subtotalCents)}</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Apply promo codes like <strong className="font-mono">ELECTRO10</strong> at checkout.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full rounded-lg bg-[#EA580C] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
