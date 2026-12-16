import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  MapPin,
  PackageCheck,
  Smartphone,
  Tag,
  Truck,
} from 'lucide-react';
import type {
  ActiveRoute,
  AuthUser,
  CartItem,
  Order,
  PaymentMethod,
} from '../types.ts';
import { ApiError, placeOrder, validateCoupon } from '../lib/api.ts';
import { formatMoney } from '../lib/format.ts';
import { InvoiceModal } from './InvoiceModal.tsx';

interface CheckoutViewProps {
  items: CartItem[];
  user: AuthUser | null;
  defaultPincode: string;
  onOrderSuccess: (order: Order) => void;
  onNavigate: (route: ActiveRoute) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  user,
  defaultPincode,
  onOrderSuccess,
  onNavigate,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Shipping details
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingState, setShippingState] = useState('');
  const [shippingPincode, setShippingPincode] = useState(defaultPincode || '');

  // Step 2: Payment & Coupon
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Simulated Card');
  const [cardLast4, setCardLast4] = useState('4242');
  const [upiId, setUpiId] = useState('shopper@upi');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountCents: number;
    description: string;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
    }
  }, [user]);

  const mrpTotalCents = items.reduce(
    (sum, i) => sum + i.product.mrpPriceCents * i.quantity,
    0,
  );
  const subtotalCents = items.reduce(
    (sum, i) => sum + i.product.sellingPriceCents * i.quantity,
    0,
  );
  const catalogDiscountCents = Math.max(0, mrpTotalCents - subtotalCents);
  const couponDiscountCents = appliedCoupon
    ? Math.min(subtotalCents, appliedCoupon.discountCents)
    : 0;
  const postCouponSubtotal = Math.max(0, subtotalCents - couponDiscountCents);
  const shippingCents = postCouponSubtotal >= 99900 ? 0 : 9900;
  const grandTotalCents = postCouponSubtotal + shippingCents;

  const handleApplyCoupon = async (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponError(null);
    setCouponLoading(true);
    try {
      const res = await validateCoupon(code, subtotalCents);
      setAppliedCoupon({
        code: res.code,
        discountCents: res.discountCents,
        description: res.description,
      });
      setCouponInput(res.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof ApiError ? err.message : 'Unable to apply coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleAddressContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setStep(2);
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await placeOrder({
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        shippingCity,
        shippingState,
        shippingPincode,
        paymentMethod,
        couponCode: appliedCoupon?.code ?? null,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
      });
      setPlacedOrder(res.order);
      setStep(3);
      onOrderSuccess(res.order);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Unable to place your order right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0 && step !== 3) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <h1 className="mb-2 text-xl font-extrabold text-[#0F172A]">
            Your cart is empty
          </h1>
          <p className="mb-5 text-sm text-slate-600">
            Add electronics from our catalog before checking out.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'store' })}
            className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Browse Ajo Mart Catalog
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 lg:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'store' })}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Storefront
        </button>

        {/* Step Indicator */}
        <ol className="flex items-center gap-3 text-xs font-bold">
          {[
            { num: 1, label: 'Delivery Address' },
            { num: 2, label: 'Payment & Review' },
            { num: 3, label: 'Confirmation' },
          ].map((s) => (
            <li key={s.num} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] ${
                  step >= s.num
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {step > s.num ? '✓' : s.num}
              </span>
              <span className={step >= s.num ? 'text-[#0F172A]' : 'text-slate-400'}>
                {s.label}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Step 3: Order Confirmation */}
      {step === 3 && placedOrder ? (
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-start gap-4 border-b border-slate-100 pb-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[#059669]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#059669]">
                Order Placed Successfully
              </p>
              <h1 className="text-2xl font-extrabold text-[#0F172A]">
                Thank you, {placedOrder.customerName}!
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Order <strong className="font-mono text-[#0F172A]">{placedOrder.orderNumber}</strong>{' '}
                has been confirmed for {placedOrder.shippingCity}, {placedOrder.shippingState}.
              </p>
            </div>
          </div>

          <div className="mb-6 grid gap-4 rounded-lg bg-slate-50 p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-bold text-slate-500">Order Status</p>
              <p className="mt-0.5 text-sm font-bold text-[#2563EB]">{placedOrder.status}</p>
            </div>
            <div>
              <p className="font-bold text-slate-500">Payment</p>
              <p className="mt-0.5 text-sm font-bold text-[#0F172A]">
                {placedOrder.paymentMethod} ({placedOrder.paymentStatus})
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-500">Total Charged</p>
              <p className="mt-0.5 text-sm font-extrabold text-[#0F172A] tabular-nums">
                {formatMoney(placedOrder.totalCents)}
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-500">Guest Lookup Email</p>
              <p className="mt-0.5 font-medium text-[#0F172A]">{placedOrder.customerEmail}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                onNavigate({ view: 'orders', orderNumber: placedOrder.orderNumber })
              }
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              <PackageCheck className="h-4 w-4" />
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => setInvoiceOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-[#0F172A] hover:border-[#2563EB]"
            >
              <FileText className="h-4 w-4" />
              View / Print Invoice
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'store' })}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Checkout Form */}
          <div className="lg:col-span-8">
            {step === 1 && (
              <form
                onSubmit={handleAddressContinue}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="mb-5 flex items-center gap-2 border-b border-slate-100 pb-3">
                  <MapPin className="h-5 w-5 text-[#2563EB]" />
                  <h1 className="text-lg font-extrabold text-[#0F172A]">
                    1. Shipping &amp; Contact Information
                  </h1>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="co-name"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      Full Name *
                    </label>
                    <input
                      id="co-name"
                      type="text"
                      required
                      minLength={2}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="co-email"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      Email for Receipt &amp; Tracking *
                    </label>
                    <input
                      id="co-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="co-phone"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      Mobile Phone *
                    </label>
                    <input
                      id="co-phone"
                      type="tel"
                      required
                      minLength={7}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="co-pincode"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      ZIP / PIN Code *
                    </label>
                    <input
                      id="co-pincode"
                      type="text"
                      required
                      minLength={4}
                      value={shippingPincode}
                      onChange={(e) => setShippingPincode(e.target.value)}
                      placeholder="560001"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="co-address"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      Street Address, Apartment / Suite *
                    </label>
                    <input
                      id="co-address"
                      type="text"
                      required
                      minLength={5}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="42 MG Road, Indiranagar"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="co-city"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      City *
                    </label>
                    <input
                      id="co-city"
                      type="text"
                      required
                      minLength={2}
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="co-state"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      State / Region *
                    </label>
                    <input
                      id="co-state"
                      type="text"
                      required
                      minLength={2}
                      value={shippingState}
                      onChange={(e) => setShippingState(e.target.value)}
                      placeholder="Karnataka"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="submit"
                    className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
                  >
                    Continue to Payment
                  </button>
                </div>
              </form>
            )}

            {step === 2 && (
              <form
                onSubmit={handleConfirmOrder}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-[#2563EB]" />
                    <h1 className="text-lg font-extrabold text-[#0F172A]">
                      2. Simulated Payment &amp; Order Review
                    </h1>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-bold text-[#2563EB] hover:underline"
                  >
                    Edit Address
                  </button>
                </div>

                {/* Shipping Summary Box */}
                <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <p className="font-bold text-[#0F172A]">
                    Delivering to {customerName} ({customerPhone})
                  </p>
                  <p>
                    {shippingAddress}, {shippingCity}, {shippingState} {shippingPincode}
                  </p>
                </div>

                {/* Clear Demo/Mock Payment Disclosure */}
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <Lock className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>
                    <strong>Simulated Payment Mode:</strong> No real card or bank charge is
                    processed. Choose a payment option below to generate a verified test order.
                  </span>
                </div>

                {/* Payment Method Options */}
                <div className="mb-6 space-y-3">
                  {[
                    {
                      id: 'Simulated Card' as PaymentMethod,
                      label: 'Credit / Debit Card (Simulated)',
                      sub: 'Instant mock authorization · Visa, Mastercard, Amex',
                      icon: CreditCard,
                    },
                    {
                      id: 'Simulated UPI' as PaymentMethod,
                      label: 'Instant UPI / Wallet (Simulated)',
                      sub: 'Zero-fee simulated instant payment transfer',
                      icon: Smartphone,
                    },
                    {
                      id: 'Cash on Delivery' as PaymentMethod,
                      label: 'Cash on Delivery (Pay at Doorstep)',
                      sub: 'Marked Pending COD until delivery verification',
                      icon: Truck,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition ${
                          active
                            ? 'border-[#2563EB] bg-blue-50/40 ring-1 ring-[#2563EB]'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment-method"
                          checked={active}
                          onChange={() => setPaymentMethod(opt.id)}
                          className="mt-1 h-4 w-4 text-[#2563EB]"
                        />
                        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
                        <div className="flex-1 text-xs">
                          <p className="text-sm font-bold text-[#0F172A]">{opt.label}</p>
                          <p className="text-slate-500">{opt.sub}</p>
                          {active && opt.id === 'Simulated Card' && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <span className="text-slate-600">Test Card Ending:</span>
                              <input
                                type="text"
                                maxLength={4}
                                value={cardLast4}
                                onChange={(e) =>
                                  setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                                }
                                className="w-20 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                                aria-label="Simulated card last 4 digits"
                              />
                            </div>
                          )}
                          {active && opt.id === 'Simulated UPI' && (
                            <div className="mt-2.5 flex items-center gap-2">
                              <span className="text-slate-600">Simulated UPI ID:</span>
                              <input
                                type="text"
                                value={upiId}
                                onChange={(e) => setUpiId(e.target.value)}
                                className="w-44 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                                aria-label="Simulated UPI handle"
                              />
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>

                {submitError && (
                  <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                    {submitError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#EA580C] px-8 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-60"
                  >
                    {submitting
                      ? 'Confirming Order...'
                      : `Place Order · ${formatMoney(grandTotalCents)}`}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right Order Summary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 border-b border-slate-100 pb-3 text-base font-extrabold text-[#0F172A]">
                Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
              </h2>

              <ul className="mb-4 max-h-60 space-y-3 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li key={item.productId} className="flex items-center gap-3 text-xs">
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.title}
                      referrerPolicy="no-referrer"
                      className="h-12 w-14 shrink-0 rounded border border-slate-200 bg-[#F8FAFC] object-contain p-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#0F172A]">
                        {item.product.title}
                      </p>
                      <p className="text-slate-500">Qty: {item.quantity}</p>
                    </div>
                    <span className="font-bold text-[#0F172A] tabular-nums">
                      {formatMoney(item.product.sellingPriceCents * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Coupon Box */}
              <div className="mb-4 border-t border-slate-100 pt-4">
                <label
                  htmlFor="coupon-input"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <Tag className="h-3.5 w-3.5 text-[#2563EB]" />
                  Promo Coupon
                </label>
                <div className="flex gap-2">
                  <input
                    id="coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="ELECTRO10"
                    className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={couponLoading}
                    onClick={() => handleApplyCoupon()}
                    className="shrink-0 rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Apply
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  {['ELECTRO10', 'SAVE2000', 'MEGA5000'].map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleApplyCoupon(code)}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono font-semibold text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      {code}
                    </button>
                  ))}
                </div>
                {couponError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{couponError}</p>
                )}
                {appliedCoupon && (
                  <div className="mt-2 flex items-center justify-between rounded bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-[#059669]">
                    <span>
                      {appliedCoupon.code}: {appliedCoupon.description}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="ml-2 underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Total MRP</span>
                  <span className="tabular-nums">{formatMoney(mrpTotalCents)}</span>
                </div>
                {catalogDiscountCents > 0 && (
                  <div className="flex justify-between font-medium text-[#059669]">
                    <span>Catalog Discount</span>
                    <span className="tabular-nums">-{formatMoney(catalogDiscountCents)}</span>
                  </div>
                )}
                {couponDiscountCents > 0 && (
                  <div className="flex justify-between font-semibold text-[#059669]">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span className="tabular-nums">-{formatMoney(couponDiscountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="tabular-nums">
                    {shippingCents === 0 ? (
                      <span className="font-bold text-[#059669]">FREE</span>
                    ) : (
                      formatMoney(shippingCents)
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#0F172A]">
                  <span>Order Total</span>
                  <span className="tabular-nums">{formatMoney(grandTotalCents)}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      <InvoiceModal order={invoiceOpen ? placedOrder : null} onClose={() => setInvoiceOpen(false)} />
    </div>
  );
};
