import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import type { ActiveRoute, AuthUser, Order } from '../types.ts';
import { ApiError, fetchMyOrders, lookupGuestOrder } from '../lib/api.ts';
import { formatDateTime, formatMoney, ORDER_STAGE_STEPS } from '../lib/format.ts';
import { InvoiceModal } from './InvoiceModal.tsx';

interface OrdersViewProps {
  user: AuthUser | null;
  highlightOrderNumber?: string;
  onNavigate: (route: ActiveRoute) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  user,
  highlightOrderNumber,
  onNavigate,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Guest / manual order lookup
  const [lookupNumber, setLookupNumber] = useState(highlightOrderNumber || '');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUpOrder, setLookedUpOrder] = useState<Order | null>(null);

  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchMyOrders()
      .then((res) => {
        if (active) setOrders(res.orders);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load orders.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookedUpOrder(null);
    setLookupLoading(true);
    try {
      const res = await lookupGuestOrder(lookupNumber, lookupEmail);
      setLookedUpOrder(res.order);
    } catch (err) {
      setLookupError(
        err instanceof ApiError ? err.message : 'Unable to locate order.',
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const renderOrderCard = (order: Order) => {
    const activeStageIdx = Math.max(0, ORDER_STAGE_STEPS.indexOf(order.status));
    return (
      <article
        key={order.id}
        className={`overflow-hidden rounded-xl border bg-white shadow-xs ${
          highlightOrderNumber === order.orderNumber
            ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
            : 'border-slate-200'
        }`}
      >
        {/* Top Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="block text-[11px] font-semibold uppercase text-slate-500">
                Order Number
              </span>
              <span className="font-mono text-sm font-bold text-[#0F172A]">
                {order.orderNumber}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase text-slate-500">
                Placed On
              </span>
              <span className="font-medium text-slate-700">
                {formatDateTime(order.createdAt)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase text-slate-500">
                Total
              </span>
              <span className="font-extrabold text-[#0F172A] tabular-nums">
                {formatMoney(order.totalCents)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase text-slate-500">
                Payment
              </span>
              <span className="font-semibold text-[#059669]">
                {order.paymentMethod} ({order.paymentStatus})
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInvoiceOrder(order)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <FileText className="h-3.5 w-3.5" />
            Invoice
          </button>
        </div>

        {/* 6-Stage Order Tracker */}
        <div className="border-b border-slate-100 px-5 py-5">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
              <Truck className="h-4 w-4 text-[#2563EB]" />
              Current Status: <span className="text-[#2563EB]">{order.status}</span>
            </span>
            <span className="text-slate-500">
              Ship to {order.shippingCity}, {order.shippingState} ({order.shippingPincode})
            </span>
          </div>

          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            {ORDER_STAGE_STEPS.map((stage, idx) => {
              const completed = idx <= activeStageIdx;
              const current = idx === activeStageIdx;
              return (
                <li
                  key={stage}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${
                    current
                      ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                      : completed
                        ? 'border-emerald-200 bg-emerald-50 text-[#059669]'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completed ? 'opacity-100' : 'opacity-30'
                    }`}
                  />
                  <span className="truncate">{stage}</span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Line Items */}
        <ul className="divide-y divide-slate-100 px-5 py-3">
          {(order.items ?? []).map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3">
              <img
                src={item.productImage}
                alt={item.productTitle}
                referrerPolicy="no-referrer"
                className="h-14 w-16 shrink-0 rounded border border-slate-200 bg-[#F8FAFC] object-contain p-1"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[#0F172A]">
                  {item.productTitle}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  {item.brand} · {item.modelNumber} · Qty {item.quantity}
                </p>
              </div>
              <span className="text-sm font-extrabold text-[#0F172A] tabular-nums">
                {formatMoney(item.unitPriceCents * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 lg:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Orders &amp; Shipment Tracking
          </h1>
          <p className="text-sm text-slate-600">
            Track live 6-stage fulfillment progress and download itemized invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ view: 'store' })}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0F172A] hover:border-[#2563EB]"
        >
          Continue Shopping
        </button>
      </div>

      {/* Guest / Order Lookup Box */}
      <section className="mb-8 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-1 text-sm font-extrabold text-[#0F172A]">
          Track Any Order by Order Number
        </h2>
        <p className="mb-3 text-xs text-slate-500">
          Placed an order as a guest or want to inspect a specific shipment? Enter your Order Number
          and email address.
        </p>
        <form onSubmit={handleLookup} className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            value={lookupNumber}
            onChange={(e) => setLookupNumber(e.target.value.toUpperCase())}
            placeholder="Order Number (e.g. EM-2026-A1B2C3)"
            aria-label="Order Number"
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-[#2563EB] focus:outline-none sm:col-span-5"
          />
          <input
            type="email"
            required
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
            placeholder="Email used at checkout"
            aria-label="Checkout email address"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none sm:col-span-5"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60 sm:col-span-2"
          >
            <Search className="h-4 w-4" />
            {lookupLoading ? 'Checking...' : 'Track'}
          </button>
        </form>
        {lookupError && (
          <p className="mt-2.5 text-xs font-medium text-red-600">{lookupError}</p>
        )}
      </section>

      {lookedUpOrder && (
        <section className="mb-8 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Lookup Result
          </h2>
          {renderOrderCard(lookedUpOrder)}
        </section>
      )}

      {/* Signed-In User Order History */}
      <section>
        <h2 className="mb-4 text-base font-extrabold text-[#0F172A]">
          {user ? `Order History for ${user.name}` : 'Your Account Order History'}
        </h2>

        {!user ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <Package className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="mb-1 text-base font-bold text-[#0F172A]">
              Sign in to view all past orders automatically
            </p>
            <p className="mb-4 text-sm text-slate-600">
              Or use the Order Lookup form above with your confirmation number and email.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'account', mode: 'login' })}
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
            >
              Sign In to Ajo Mart
            </button>
          </div>
        ) : loading ? (
          <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <p className="mb-2 text-base font-bold text-[#0F172A]">No orders placed yet</p>
            <p className="mb-4 text-sm text-slate-600">
              Once you complete checkout, every shipment will appear here with live 6-stage tracking.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'store' })}
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-bold text-white hover:bg-blue-700"
            >
              Shop Electronics
            </button>
          </div>
        ) : (
          <div className="space-y-5">{orders.map((order) => renderOrderCard(order))}</div>
        )}
      </section>

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
};
