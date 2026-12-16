import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import type { Order } from '../types.ts';
import { formatDateTime, formatMoney } from '../lib/format.ts';

interface InvoiceModalProps {
  order: Order | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, onClose }) => {
  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const itemsList = order.items ?? [];
  const sellingSubtotal = itemsList.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Ajo Mart Official Order Invoice
            </p>
            <h2
              id="invoice-modal-title"
              className="text-xl font-extrabold text-[#0F172A] tabular-nums"
            >
              Invoice #{order.orderNumber}
            </h2>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close invoice"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Billing & Order Meta */}
        <div className="mb-6 grid gap-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="mb-1 font-bold uppercase tracking-wider text-slate-500">
              Billed &amp; Shipped To
            </p>
            <p className="text-sm font-bold text-[#0F172A]">{order.customerName}</p>
            <p className="text-slate-700">{order.shippingAddress}</p>
            <p className="text-slate-700">
              {order.shippingCity}, {order.shippingState} — {order.shippingPincode}
            </p>
            <p className="mt-1 text-slate-600">
              {order.customerEmail} · {order.customerPhone}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="mb-1 font-bold uppercase tracking-wider text-slate-500">
              Order Metadata
            </p>
            <p className="text-slate-700">
              Date: <strong className="text-[#0F172A]">{formatDateTime(order.createdAt)}</strong>
            </p>
            <p className="text-slate-700">
              Payment Mode: <strong className="text-[#0F172A]">{order.paymentMethod}</strong>
            </p>
            <p className="text-slate-700">
              Payment Status: <strong className="text-[#059669]">{order.paymentStatus}</strong>
            </p>
            <p className="text-slate-700">
              Fulfillment Stage: <strong className="text-[#2563EB]">{order.status}</strong>
            </p>
          </div>
        </div>

        {/* Line Items */}
        <div className="mb-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2.5">Product &amp; Model</th>
                <th className="px-3 py-2.5 text-right">Unit Price</th>
                <th className="px-3 py-2.5 text-center">Qty</th>
                <th className="px-3 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itemsList.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-3">
                    <p className="font-bold text-[#0F172A]">{item.productTitle}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {item.brand} · {item.modelNumber}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-700">
                    {formatMoney(item.unitPriceCents)}
                  </td>
                  <td className="px-3 py-3 text-center font-semibold tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-[#0F172A] tabular-nums">
                    {formatMoney(item.unitPriceCents * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="ml-auto max-w-xs space-y-2 border-t border-slate-200 pt-4 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Catalog MRP Total</span>
            <span className="tabular-nums">{formatMoney(order.mrpTotalCents)}</span>
          </div>
          <div className="flex justify-between text-[#059669]">
            <span>Instant Catalog Discount</span>
            <span className="tabular-nums">-{formatMoney(order.discountTotalCents)}</span>
          </div>
          <div className="flex justify-between text-slate-700">
            <span>Item Subtotal</span>
            <span className="tabular-nums">{formatMoney(sellingSubtotal)}</span>
          </div>
          {order.couponDiscountCents > 0 && (
            <div className="flex justify-between font-semibold text-[#059669]">
              <span>Coupon ({order.couponCode})</span>
              <span className="tabular-nums">-{formatMoney(order.couponDiscountCents)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-700">
            <span>Express Shipping</span>
            <span className="tabular-nums">
              {order.shippingCents === 0 ? 'FREE' : formatMoney(order.shippingCents)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#0F172A]">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatMoney(order.totalCents)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
