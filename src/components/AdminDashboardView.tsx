import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CreditCard,
  DollarSign,
  FileText,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  ActiveRoute,
  AdminMetaResponse,
  AuthUser,
  Order,
  OrderStage,
  PaymentStatus,
  Product,
  UserRole,
} from '../types.ts';
import {
  adminCreateProduct,
  adminDeleteProduct,
  adminFetchOrders,
  adminFetchUsers,
  adminUpdateOrderPayment,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  adminUpdateUserRole,
  ApiError,
  fetchAdminMeta,
  fetchCatalog,
} from '../lib/api.ts';
import { formatDateShort, formatDateTime, formatMoney, ORDER_STAGE_STEPS } from '../lib/format.ts';
import { InvoiceModal } from './InvoiceModal.tsx';

interface AdminDashboardViewProps {
  user: AuthUser | null;
  onCatalogMutated: () => void;
  onNavigate: (route: ActiveRoute) => void;
}

type AdminTab = 'overview' | 'products' | 'orders' | 'payments' | 'users';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  onCatalogMutated,
  onNavigate,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [meta, setMeta] = useState<AdminMetaResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [usersList, setUsersList] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [productQuery, setProductQuery] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Create / Edit Product Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategory, setFormCategory] = useState('Smartphones');
  const [formSubCategory, setFormSubCategory] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formMrpDollars, setFormMrpDollars] = useState('999');
  const [formPriceDollars, setFormPriceDollars] = useState('849');
  const [formStock, setFormStock] = useState('25');
  const [formWarranty, setFormWarranty] = useState('1-Year Manufacturer Warranty');
  const [formSpecKey, setFormSpecKey] = useState('Highlights');
  const [formSpecVal, setFormSpecVal] = useState('');
  const [formFeatured, setFormFeatured] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAllAdminData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [metaRes, catRes, ordersRes, usersRes] = await Promise.all([
        fetchAdminMeta(),
        fetchCatalog({ sort: 'newest' }),
        adminFetchOrders(),
        adminFetchUsers(),
      ]);
      setMeta(metaRes);
      setProducts(catRes.products);
      setOrders(ordersRes.orders);
      setUsersList(usersRes.users);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load admin console data.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'Admin') {
      loadAllAdminData();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  if (!user || user.role !== 'Admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-[#EA580C]" />
          <h1 className="mb-2 text-xl font-extrabold text-[#0F172A]">
            Administrator Access Required
          </h1>
          <p className="mb-5 text-sm text-slate-600">
            This management console is restricted to accounts with the Admin role.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'store' })}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white"
            >
              Return to Store
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'account', mode: user ? 'profile' : 'login' })}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
            >
              Account Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormTitle('');
    setFormModel('');
    setFormBrand('');
    setFormCategory(meta?.categories[0]?.name || 'Smartphones');
    setFormSubCategory('Electronics');
    setFormDescription('');
    setFormMrpDollars('49999');
    setFormPriceDollars('39999');
    setFormStock('20');
    setFormWarranty('1-Year Manufacturer Warranty');
    setFormSpecKey('Specs');
    setFormSpecVal('');
    setFormFeatured(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormTitle(p.title);
    setFormModel(p.modelNumber);
    setFormBrand(p.brand);
    setFormCategory(p.category);
    setFormSubCategory(p.subCategory);
    setFormDescription(p.description);
    setFormMrpDollars(String(Math.round(p.mrpPriceCents / 100)));
    setFormPriceDollars(String(Math.round(p.sellingPriceCents / 100)));
    setFormStock(String(p.stockQuantity));
    setFormWarranty(p.warrantyInfo);
    const firstSpec = Object.entries(p.keySpecs || {})[0];
    setFormSpecKey(firstSpec?.[0] || 'Highlights');
    setFormSpecVal(firstSpec?.[1] || '');
    setFormFeatured(p.featured);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const mrpPriceCents = Math.round(Number(formMrpDollars) * 100);
    const sellingPriceCents = Math.round(Number(formPriceDollars) * 100);
    const stockQuantity = Math.max(0, Math.round(Number(formStock)));

    if (
      !Number.isFinite(mrpPriceCents) ||
      mrpPriceCents <= 0 ||
      !Number.isFinite(sellingPriceCents) ||
      sellingPriceCents <= 0
    ) {
      setFormError('Enter valid positive pricing.');
      return;
    }
    if (sellingPriceCents > mrpPriceCents) {
      setFormError('Selling price cannot exceed MRP price.');
      return;
    }

    setSavingProduct(true);
    try {
      const keySpecs = editingProduct
        ? { ...editingProduct.keySpecs, ...(formSpecVal.trim() ? { [formSpecKey.trim() || 'Specs']: formSpecVal.trim() } : {}) }
        : formSpecVal.trim()
          ? { [formSpecKey.trim() || 'Specs']: formSpecVal.trim() }
          : { Authenticity: 'Verified Original Ajo Mart Hardware' };

      if (editingProduct) {
        await adminUpdateProduct(editingProduct.id, {
          title: formTitle,
          modelNumber: formModel,
          brand: formBrand,
          category: formCategory,
          subCategory: formSubCategory,
          description: formDescription,
          mrpPriceCents,
          sellingPriceCents,
          stockQuantity,
          warrantyInfo: formWarranty,
          keySpecs,
          featured: formFeatured,
        });
      } else {
        await adminCreateProduct({
          title: formTitle,
          modelNumber: formModel,
          brand: formBrand,
          category: formCategory,
          subCategory: formSubCategory,
          description: formDescription,
          mrpPriceCents,
          sellingPriceCents,
          stockQuantity,
          warrantyInfo: formWarranty,
          keySpecs,
          featured: formFeatured,
        });
      }
      setModalOpen(false);
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    try {
      await adminDeleteProduct(p.id);
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete product.');
    }
  };

  const handleOrderStageChange = async (orderId: number, status: OrderStage) => {
    try {
      const res = await adminUpdateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update order stage.');
    }
  };

  const handlePaymentStatusChange = async (orderId: number, paymentStatus: PaymentStatus) => {
    try {
      const res = await adminUpdateOrderPayment(orderId, paymentStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      const metaRes = await fetchAdminMeta();
      setMeta(metaRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update payment status.');
    }
  };

  const handleUserRoleChange = async (targetUserId: number, role: UserRole) => {
    try {
      const res = await adminUpdateUserRole(targetUserId, role);
      setUsersList((prev) => prev.map((u) => (u.id === targetUserId ? res.user : u)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update user role.');
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.modelNumber.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
            Ajo Mart Operations
          </p>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Admin Management Console</h1>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Electronics Product
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'overview' as AdminTab, label: 'Overview & Categories', icon: Box },
          { id: 'products' as AdminTab, label: `Products (${products.length})`, icon: ShoppingBag },
          { id: 'orders' as AdminTab, label: `Orders (${orders.length})`, icon: FileText },
          { id: 'payments' as AdminTab, label: 'Payments Ledger', icon: CreditCard },
          { id: 'users' as AdminTab, label: `Users (${usersList.length})`, icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-[#0F172A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : (
        <>
          {/* TAB 1: OVERVIEW & CATEGORIES/BRANDS */}
          {tab === 'overview' && meta && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Gross Order Revenue</span>
                    <DollarSign className="h-4 w-4 text-[#059669]" />
                  </div>
                  <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                    {formatMoney(meta.summary.totalRevenueCents)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {meta.summary.paidOrdersCount} Paid · {meta.summary.pendingCodCount} Pending COD
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Catalog SKUs</span>
                    <Box className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                    {meta.summary.totalProducts}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Across {meta.categories.length} departments
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Low Stock Alerts (&le; 8)</span>
                    <AlertTriangle className="h-4 w-4 text-[#EA580C]" />
                  </div>
                  <p className="text-2xl font-extrabold text-[#EA580C] tabular-nums">
                    {meta.summary.lowStockCount}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    SKUs needing inventory replenishment
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Total Orders / Users</span>
                    <Users className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                    {meta.summary.totalOrders} / {meta.summary.totalUsers}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">Orders placed · Registered accounts</p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Categories Table */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h2 className="mb-3 text-sm font-extrabold text-[#0F172A]">
                    Departments &amp; Inventory ({meta.categories.length})
                  </h2>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2">Category</th>
                        <th className="py-2 text-right">SKUs</th>
                        <th className="py-2 text-right">Units in Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {meta.categories.map((c) => (
                        <tr key={c.name}>
                          <td className="py-2 font-semibold text-[#0F172A]">{c.name}</td>
                          <td className="py-2 text-right tabular-nums">{c.count}</td>
                          <td className="py-2 text-right font-semibold text-[#059669] tabular-nums">
                            {c.totalStock}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Brands Table */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h2 className="mb-3 text-sm font-extrabold text-[#0F172A]">
                    Brands Directory ({meta.brands.length})
                  </h2>
                  <div className="max-h-96 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2">Brand</th>
                          <th className="py-2 text-right">SKUs</th>
                          <th className="py-2 text-right">Units in Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {meta.brands.map((b) => (
                          <tr key={b.name}>
                            <td className="py-2 font-semibold text-[#0F172A]">{b.name}</td>
                            <td className="py-2 text-right tabular-nums">{b.count}</td>
                            <td className="py-2 text-right font-semibold text-[#2563EB] tabular-nums">
                              {b.totalStock}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS CRUD */}
          {tab === 'products' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full max-w-sm">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder="Search SKUs by title, model, brand, category..."
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {filteredProducts.length} items shown
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                      <th className="px-3 py-2.5">Product</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">MRP</th>
                      <th className="px-3 py-2.5 text-right">Selling</th>
                      <th className="px-3 py-2.5 text-center">Stock</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.imageUrl}
                              alt={p.title}
                              referrerPolicy="no-referrer"
                              className="h-10 w-12 shrink-0 rounded border border-slate-200 bg-[#F8FAFC] object-contain p-0.5"
                            />
                            <div className="min-w-0 max-w-xs">
                              <p className="truncate font-bold text-[#0F172A]">{p.title}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {p.brand} · {p.modelNumber}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{p.category}</td>
                        <td className="px-3 py-2.5 text-right text-slate-400 line-through tabular-nums">
                          {formatMoney(p.mrpPriceCents)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#0F172A] tabular-nums">
                          {formatMoney(p.sellingPriceCents)}
                        </td>
                        <td className="px-3 py-2.5 text-center tabular-nums">
                          <span
                            className={`inline-block rounded px-2 py-0.5 font-bold ${
                              p.stockQuantity === 0
                                ? 'bg-red-100 text-red-700'
                                : p.stockQuantity <= 8
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-[#059669]'
                            }`}
                          >
                            {p.stockQuantity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="rounded border border-slate-300 p-1.5 text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB]"
                              aria-label={`Edit ${p.title}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              className="rounded border border-slate-300 p-1.5 text-slate-500 hover:border-red-300 hover:text-red-600"
                              aria-label={`Delete ${p.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: ORDERS & 6-STAGE TRACKING */}
          {tab === 'orders' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              {orders.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No customer orders placed yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                        <th className="px-3 py-2.5">Order</th>
                        <th className="px-3 py-2.5">Customer</th>
                        <th className="px-3 py-2.5">Items</th>
                        <th className="px-3 py-2.5 text-right">Total</th>
                        <th className="px-3 py-2.5">Fulfillment Stage</th>
                        <th className="px-3 py-2.5 text-right">Invoice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-3 py-3">
                            <p className="font-mono font-bold text-[#0F172A]">{o.orderNumber}</p>
                            <p className="text-[11px] text-slate-400">
                              {formatDateTime(o.createdAt)}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-semibold text-[#0F172A]">{o.customerName}</p>
                            <p className="text-[11px] text-slate-500">
                              {o.customerEmail} · {o.shippingCity}
                            </p>
                          </td>
                          <td className="px-3 py-3 tabular-nums">
                            {(o.items ?? []).reduce((s, i) => s + i.quantity, 0)} units
                          </td>
                          <td className="px-3 py-3 text-right font-bold text-[#0F172A] tabular-nums">
                            {formatMoney(o.totalCents)}
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={o.status}
                              onChange={(e) =>
                                handleOrderStageChange(o.id, e.target.value as OrderStage)
                              }
                              aria-label={`Order ${o.orderNumber} stage`}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#2563EB]"
                            >
                              {ORDER_STAGE_STEPS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(o)}
                              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-bold text-[#0F172A] hover:border-[#2563EB]"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PAYMENTS LEDGER */}
          {tab === 'payments' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              {orders.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No payment transactions recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                        <th className="px-3 py-2.5">Order #</th>
                        <th className="px-3 py-2.5">Method</th>
                        <th className="px-3 py-2.5">Coupon</th>
                        <th className="px-3 py-2.5 text-right">Amount</th>
                        <th className="px-3 py-2.5">Payment Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">
                            {o.orderNumber}
                          </td>
                          <td className="px-3 py-3 font-medium text-slate-700">
                            {o.paymentMethod}
                          </td>
                          <td className="px-3 py-3 font-mono text-slate-500">
                            {o.couponCode
                              ? `${o.couponCode} (-${formatMoney(o.couponDiscountCents)})`
                              : '—'}
                          </td>
                          <td className="px-3 py-3 text-right font-extrabold text-[#0F172A] tabular-nums">
                            {formatMoney(o.totalCents)}
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={o.paymentStatus}
                              onChange={(e) =>
                                handlePaymentStatusChange(
                                  o.id,
                                  e.target.value as PaymentStatus,
                                )
                              }
                              aria-label={`Payment status for ${o.orderNumber}`}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-[#0F172A]"
                            >
                              <option value="Paid">Paid</option>
                              <option value="Pending COD">Pending COD</option>
                              <option value="Refunded">Refunded</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: USERS & RBAC */}
          {tab === 'users' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Email</th>
                      <th className="px-3 py-2.5">Joined</th>
                      <th className="px-3 py-2.5">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usersList.map((u) => (
                      <tr key={u.id}>
                        <td className="px-3 py-3 font-bold text-[#0F172A]">{u.name}</td>
                        <td className="px-3 py-3 text-slate-600">{u.email}</td>
                        <td className="px-3 py-3 text-slate-500">
                          {formatDateShort(u.createdAt)}
                        </td>
                        <td className="px-3 py-3">
                          <select
                            value={u.role}
                            disabled={u.id === user.id}
                            onChange={(e) =>
                              handleUserRoleChange(u.id, e.target.value as UserRole)
                            }
                            aria-label={`Role for ${u.email}`}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-[#0F172A] disabled:opacity-60"
                          >
                            <option value="User">User</option>
                            <option value="Admin">Admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-prod-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="admin-prod-modal-title"
                className="text-lg font-extrabold text-[#0F172A]"
              >
                {editingProduct ? 'Edit Product' : 'Add Electronics Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close product modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Product Title *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Brand *</label>
                <input
                  type="text"
                  required
                  value={formBrand}
                  onChange={(e) => setFormBrand(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Model Number *
                </label>
                <input
                  type="text"
                  required
                  value={formModel}
                  onChange={(e) => setFormModel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Category *
                </label>
                <input
                  type="text"
                  required
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Sub-Category *
                </label>
                <input
                  type="text"
                  required
                  value={formSubCategory}
                  onChange={(e) => setFormSubCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  MRP Price (INR ₹) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={formMrpDollars}
                  onChange={(e) => setFormMrpDollars(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Selling Price (INR ₹) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={formPriceDollars}
                  onChange={(e) => setFormPriceDollars(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Stock Quantity *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={formStock}
                  onChange={(e) => setFormStock(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Warranty *
                </label>
                <input
                  type="text"
                  required
                  value={formWarranty}
                  onChange={(e) => setFormWarranty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Primary Spec Label
                </label>
                <input
                  type="text"
                  value={formSpecKey}
                  onChange={(e) => setFormSpecKey(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Primary Spec Value
                </label>
                <input
                  type="text"
                  value={formSpecVal}
                  onChange={(e) => setFormSpecVal(e.target.value)}
                  placeholder="e.g. OLED 120Hz · 256GB NVMe"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Description *
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={formFeatured}
                  onChange={(e) => setFormFeatured(e.target.checked)}
                />
                Feature this product in priority rankings
              </label>

              {formError && (
                <p className="text-xs font-medium text-red-600 sm:col-span-2">{formError}</p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
};
