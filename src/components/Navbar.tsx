import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { ActiveRoute, AuthUser, Product } from '../types.ts';
import { formatMoney } from '../lib/format.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface NavbarProps {
  user: AuthUser | null;
  cartCount: number;
  searchQuery: string;
  searchCategory: string;
  categories: string[];
  allProducts: Product[];
  pincode: string;
  onPincodeChange: (pin: string) => void;
  onSearchChange: (query: string) => void;
  onSearchCategoryChange: (cat: string) => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenCart: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  cartCount,
  searchQuery,
  searchCategory,
  categories,
  allProducts,
  pincode,
  onPincodeChange,
  onSearchChange,
  onSearchCategoryChange,
  onNavigate,
  onOpenCart,
}) => {
  const [pinOpen, setPinOpen] = useState(false);
  const [pinDraft, setPinDraft] = useState(pincode);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPinDraft(pincode);
  }, [pincode]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return allProducts
      .filter((p) => {
        if (searchCategory && searchCategory !== 'All' && p.category !== searchCategory) {
          return false;
        }
        return (
          p.title.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.modelNumber.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [allProducts, searchQuery, searchCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    onNavigate({ view: 'store' });
  };

  const handlePinSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.trim();
    if (cleaned.length >= 4) {
      onPincodeChange(cleaned);
      setPinOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#064E3B] text-white shadow-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-2.5 lg:flex-nowrap lg:gap-5 lg:px-6">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => onNavigate({ view: 'store' })}
          className="shrink-0 rounded-md text-left focus-visible:outline-2 focus-visible:outline-[#6EE7B7]"
          aria-label="Ajo Mart Home"
        >
          <BrandLogo />
        </button>

        {/* Delivery Pincode Selector */}
        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => setPinOpen((prev) => !prev)}
            className="flex items-center gap-1.5 rounded-md border border-emerald-700/80 bg-emerald-900/60 px-2.5 py-1.5 text-left text-xs transition hover:border-emerald-400"
            aria-expanded={pinOpen}
            aria-label="Change delivery postal code"
          >
            <MapPin className="h-4 w-4 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
            <span className="leading-tight">
              <span className="block text-[10px] text-emerald-200/80">Deliver to</span>
              <span className="font-semibold text-white tabular-nums">{pincode}</span>
            </span>
          </button>

          {pinOpen && (
            <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-lg border border-slate-200 bg-white p-4 text-[#0F172A] shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold">Choose Delivery Location</h3>
                <button
                  type="button"
                  onClick={() => setPinOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close location popover"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mb-3 text-xs text-slate-600">
                Enter your ZIP or PIN code to check express delivery availability.
              </p>
              <form onSubmit={handlePinSave} className="flex gap-2">
                <input
                  type="text"
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value)}
                  placeholder="e.g. 10001 or 560001"
                  maxLength={12}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  aria-label="Postal or PIN code"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Apply
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Instant Live Search Bar with Category Dropdown */}
        <div ref={searchBoxRef} className="relative order-last w-full lg:order-none lg:flex-1">
          <form
            onSubmit={handleSearchSubmit}
            className="flex h-10 w-full overflow-hidden rounded-lg bg-white ring-2 ring-transparent focus-within:ring-[#6EE7B7]"
            role="search"
          >
            <label htmlFor="nav-cat-select" className="sr-only">
              Search category
            </label>
            <select
              id="nav-cat-select"
              value={searchCategory}
              onChange={(e) => {
                onSearchCategoryChange(e.target.value);
                onNavigate({ view: 'store' });
              }}
              className="hidden max-w-[165px] border-r border-amber-200 bg-[#FEFCE8] px-2.5 text-xs font-medium text-[#064E3B] focus:outline-none sm:block"
            >
              <option value="All">All 20 Departments</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <label htmlFor="nav-search-input" className="sr-only">
              Search electronics
            </label>
            <input
              id="nav-search-input"
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search smartphones, laptops, OLED TVs, appliances, or model numbers..."
              className="min-w-0 flex-1 px-3.5 text-sm text-[#064E3B] placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="px-2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="flex items-center justify-center bg-[#10B981] px-4 text-white transition hover:bg-[#059669]"
              aria-label="Search catalog"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {searchFocused && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-slate-200 bg-white text-[#0F172A] shadow-2xl">
              <div className="border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Matching Products
              </div>
              <ul className="divide-y divide-slate-100">
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        onNavigate({ view: 'product', slug: item.slug });
                      }}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-blue-50/70"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-10 w-12 shrink-0 rounded border border-slate-100 bg-[#F8FAFC] object-contain p-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.brand} · {item.category}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-[#0F172A] tabular-nums">
                        {formatMoney(item.sellingPriceCents)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:gap-3">
          {user?.role === 'Admin' && (
            <button
              type="button"
              onClick={() => onNavigate({ view: 'admin' })}
              className="flex items-center gap-1.5 rounded-md bg-emerald-800/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-400/40 transition hover:bg-emerald-700 hover:text-white"
            >
              <ShieldCheck className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
              <span className="hidden sm:inline">Admin Console</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate({ view: 'orders' })}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-emerald-800 hover:text-white"
          >
            <Package className="h-4 w-4 text-emerald-200" aria-hidden="true" />
            <span className="hidden sm:inline">Orders</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate({
                view: 'account',
                mode: user ? 'profile' : 'login',
              })
            }
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-emerald-800 hover:text-white"
          >
            <UserIcon className="h-4 w-4 text-emerald-200" aria-hidden="true" />
            <span className="max-w-[110px] truncate">
              {user ? user.name.split(' ')[0] : 'Sign In'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative flex items-center gap-2 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#059669]"
            aria-label={`Open shopping cart with ${cartCount} items`}
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex min-w-[20px] items-center justify-center rounded bg-[#064E3B] px-1.5 py-0.5 text-[11px] font-extrabold text-[#6EE7B7] tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
