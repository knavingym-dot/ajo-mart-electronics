import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type {
  ActiveRoute,
  AuthUser,
  CartItem,
  CatalogFacet,
  Order,
  Product,
} from './types.ts';
import {
  addCartItem,
  ApiError,
  fetchCart,
  fetchCatalog,
  getCurrentUser,
  removeCartItem,
  syncCart,
  updateCartItemQty,
} from './lib/api.ts';
import { BrandLogo } from './components/BrandLogo.tsx';
import { Navbar } from './components/Navbar.tsx';
import { StorefrontView } from './components/StorefrontView.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { QuickViewModal } from './components/QuickViewModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { OrdersView } from './components/OrdersView.tsx';
import { AccountAuthView } from './components/AccountAuthView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';

const GUEST_CART_STORAGE_KEY = 'electromart_guest_cart_v1';
const PINCODE_STORAGE_KEY = 'electromart_pincode_v1';

function parseRouteFromLocation(): ActiveRoute {
  const path = window.location.pathname;
  if (path === '/admin') return { view: 'admin' };
  if (path === '/checkout') return { view: 'checkout' };
  if (path === '/orders') return { view: 'orders' };
  if (path === '/account') return { view: 'account', mode: 'login' };
  if (path.startsWith('/product/')) {
    const slug = decodeURIComponent(path.slice('/product/'.length));
    if (slug) return { view: 'product', slug };
  }
  return { view: 'store' };
}

function pathForRoute(route: ActiveRoute): string {
  switch (route.view) {
    case 'admin':
      return '/admin';
    case 'checkout':
      return '/checkout';
    case 'orders':
      return '/orders';
    case 'account':
      return '/account';
    case 'product':
      return `/product/${encodeURIComponent(route.slug)}`;
    case 'store':
    default:
      return '/';
  }
}

function readGuestCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function App() {
  const [route, setRoute] = useState<ActiveRoute>(() => parseRouteFromLocation());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [pincode, setPincode] = useState<string>(() => {
    try {
      return localStorage.getItem(PINCODE_STORAGE_KEY) || '560001';
    } catch {
      return '560001';
    }
  });

  // Catalog state
  const [allCatalogProducts, setAllCatalogProducts] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [catalogCount, setCatalogCount] = useState(216);
  const [categoriesFacet, setCategoriesFacet] = useState<CatalogFacet[]>([]);
  const [brandsFacet, setBrandsFacet] = useState<CatalogFacet[]>([]);
  const [globalMaxPriceCents, setGlobalMaxPriceCents] = useState(30000000);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogRefreshNonce, setCatalogRefreshNonce] = useState(0);

  // Filter & Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('All');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubCategories, setSelectedSubCategories] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [maxPriceCents, setMaxPriceCents] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [minDiscount, setMinDiscount] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<
    'popularity' | 'price-asc' | 'price-desc' | 'rating' | 'newest'
  >('popularity');

  // Cart & Modals
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readGuestCartFromStorage());
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const navigate = useCallback((next: ActiveRoute) => {
    setRoute(next);
    const nextPath = pathForRoute(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load initial user session + full catalog snapshot for navbar instant search
  useEffect(() => {
    getCurrentUser()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  // Hydrate server cart when signed in (merging any guest cart items first)
  useEffect(() => {
    if (!user) return;
    const guestItems = readGuestCartFromStorage();
    const hydrate = async () => {
      try {
        if (guestItems.length > 0) {
          const merged = await syncCart(
            guestItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
            'merge',
          );
          setCartItems(merged.items);
          localStorage.removeItem(GUEST_CART_STORAGE_KEY);
        } else {
          const serverCart = await fetchCart();
          setCartItems(serverCart.items);
        }
      } catch {
        // Keep current cart state on transient error
      }
    };
    hydrate();
  }, [user?.id]);

  // Persist guest cart in localStorage when unauthenticated
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(cartItems));
      } catch {
        // Ignore quota errors
      }
    }
  }, [cartItems, user]);

  // Load unfiltered snapshot for instant search dropdown
  useEffect(() => {
    fetchCatalog({ sort: 'popularity' })
      .then((res) => {
        setAllCatalogProducts(res.products);
        setCatalogCount(res.catalogCount);
      })
      .catch(() => {
        // Handled by main catalog query
      });
  }, [catalogRefreshNonce]);

  // Load filtered catalog whenever filters change
  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    setCatalogError(null);

    const effectiveCategories =
      selectedCategories.length > 0
        ? selectedCategories
        : searchCategory !== 'All'
          ? [searchCategory]
          : [];

    fetchCatalog({
      search: searchQuery,
      categories: effectiveCategories,
      subCategories: selectedSubCategories,
      brands: selectedBrands,
      maxPriceCents: maxPriceCents > 0 ? maxPriceCents : undefined,
      minRating: minRating > 0 ? minRating : undefined,
      minDiscount: minDiscount > 0 ? minDiscount : undefined,
      inStockOnly,
      sort: sortBy,
    })
      .then((res) => {
        if (!active) return;
        setProducts(res.products);
        setTotalCount(res.totalCount);
        setCatalogCount(res.catalogCount);
        setCategoriesFacet(res.facets.categories);
        setBrandsFacet(res.facets.brands);
        setGlobalMaxPriceCents(res.facets.maxPriceCents);
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog.');
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    searchQuery,
    searchCategory,
    selectedCategories,
    selectedSubCategories,
    selectedBrands,
    maxPriceCents,
    minRating,
    minDiscount,
    inStockOnly,
    sortBy,
    catalogRefreshNonce,
  ]);

  const handlePincodeChange = (pin: string) => {
    setPincode(pin);
    try {
      localStorage.setItem(PINCODE_STORAGE_KEY, pin);
    } catch {
      // Ignore
    }
  };

  const handleAddToCart = async (product: Product, quantity = 1) => {
    if (product.stockQuantity <= 0) return;

    if (user) {
      try {
        const updated = await addCartItem(product.id, quantity);
        setCartItems(updated.items);
        showToast(`Added "${product.brand} ${product.modelNumber}" to cart`);
        return;
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 401) {
            setUser(null);
            showToast('Your session expired. Please sign in again.');
            return;
          }
          if (err.status === 409 || err.status === 400 || err.status === 404) {
            showToast(err.message);
            return;
          }
        }
        // Fallback to local update only if network blips
      }
    }

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const existing = prev[idx]!;
        const nextQty = Math.min(product.stockQuantity, existing.quantity + quantity);
        const clone = [...prev];
        clone[idx] = { ...existing, quantity: nextQty, product };
        return clone;
      }
      return [
        ...prev,
        { productId: product.id, quantity: Math.min(product.stockQuantity, quantity), product },
      ];
    });
    showToast(`Added "${product.brand} ${product.modelNumber}" to cart`);
  };

  const handleBuyNow = async (product: Product, quantity = 1) => {
    if (product.stockQuantity <= 0) return;
    await handleAddToCart(product, quantity);
    navigate({ view: 'checkout' });
  };

  const handleUpdateQty = async (productId: number, quantity: number) => {
    if (user) {
      try {
        const updated = await updateCartItemQty(productId, quantity);
        setCartItems(updated.items);
        return;
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 401) {
            setUser(null);
            showToast('Your session expired. Please sign in again.');
            return;
          }
          if (err.status === 409 || err.status === 400) {
            showToast(err.message);
            return;
          }
        }
        // Fallback below on transient error
      }
    }

    setCartItems((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) =>
        i.productId === productId
          ? { ...i, quantity: Math.min(i.product.stockQuantity, quantity) }
          : i,
      );
    });
  };

  const handleRemoveCartItem = async (productId: number) => {
    if (user) {
      try {
        const updated = await removeCartItem(productId);
        setCartItems(updated.items);
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          showToast('Your session expired. Please sign in again.');
          return;
        }
        // Fallback below on transient error
      }
    }
    setCartItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleOrderSuccess = (_order: Order) => {
    setCartItems([]);
    try {
      localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setCatalogRefreshNonce((n) => n + 1);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSearchCategory('All');
    setSelectedCategories([]);
    setSelectedSubCategories([]);
    setSelectedBrands([]);
    setMaxPriceCents(0);
    setMinRating(0);
    setMinDiscount(0);
    setInStockOnly(false);
    setSortBy('popularity');
  };

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const categoryNames = useMemo(
    () => categoriesFacet.map((c) => c.name),
    [categoriesFacet],
  );

  if (!authChecked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FEFCE8] px-4">
        <div className="mb-4 rounded-2xl border border-amber-200 bg-white px-5 py-3 shadow-xs">
          <BrandLogo onDark={false} />
        </div>
        <p className="text-xs font-semibold text-amber-900/75">
          Loading your Ajo Mart session...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#FEF9C3] via-[#FEFCE8] to-[#FEF3C7] px-4 py-6 text-[#064E3B]">
        <AccountAuthView
          user={null}
          initialMode={route.view === 'account' ? route.mode : 'login'}
          onAuthSuccess={(u) => {
            setUser(u);
            navigate({ view: 'store' });
            showToast(`Welcome to Ajo Mart, ${u.name}!`);
          }}
          onLogoutSuccess={() => {
            setUser(null);
            setCartItems([]);
          }}
          onNavigate={navigate}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FEFCE8] text-[#064E3B]">
      <Navbar
        user={user}
        cartCount={cartCount}
        searchQuery={searchQuery}
        searchCategory={searchCategory}
        categories={categoryNames}
        allProducts={allCatalogProducts}
        pincode={pincode}
        onPincodeChange={handlePincodeChange}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (route.view !== 'store') navigate({ view: 'store' });
        }}
        onSearchCategoryChange={(cat) => {
          setSearchCategory(cat);
          setSelectedCategories(cat === 'All' ? [] : [cat]);
          setSelectedSubCategories([]);
          setSelectedBrands([]);
        }}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route.view === 'store' && (
          <StorefrontView
            products={products}
            allCatalogProducts={allCatalogProducts}
            totalCount={totalCount}
            catalogCount={catalogCount}
            loading={catalogLoading}
            error={catalogError}
            categoriesFacet={categoriesFacet}
            brandsFacet={brandsFacet}
            globalMaxPriceCents={globalMaxPriceCents}
            selectedCategories={selectedCategories}
            selectedSubCategories={selectedSubCategories}
            selectedBrands={selectedBrands}
            maxPriceCents={maxPriceCents}
            minRating={minRating}
            minDiscount={minDiscount}
            inStockOnly={inStockOnly}
            sortBy={sortBy}
            searchQuery={searchQuery}
            onToggleCategory={(cat) => {
              setSelectedCategories((prev) => {
                const next = prev.includes(cat)
                  ? prev.filter((c) => c !== cat)
                  : [...prev, cat];
                setSearchCategory(next.length === 1 ? next[0]! : 'All');
                return next;
              });
              setSelectedSubCategories([]);
            }}
            onSetSingleCategory={(cat) => {
              setSelectedCategories(cat ? [cat] : []);
              setSearchCategory(cat || 'All');
              setSelectedSubCategories([]);
              setSelectedBrands([]);
            }}
            onToggleSubCategory={(subCat) =>
              setSelectedSubCategories((prev) =>
                prev.includes(subCat)
                  ? prev.filter((s) => s !== subCat)
                  : [...prev, subCat],
              )
            }
            onClearSubCategories={() => setSelectedSubCategories([])}
            onToggleBrand={(brand) =>
              setSelectedBrands((prev) =>
                prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand],
              )
            }
            onMaxPriceChange={setMaxPriceCents}
            onMinRatingChange={setMinRating}
            onMinDiscountChange={setMinDiscount}
            onInStockChange={setInStockOnly}
            onSortChange={setSortBy}
            onClearFilters={clearFilters}
            onSelectProduct={(slug) => navigate({ view: 'product', slug })}
            onQuickView={(p) => setQuickViewProduct(p)}
            onAddToCart={(p) => handleAddToCart(p, 1)}
          />
        )}

        {route.view === 'product' && (
          <ProductDetailView
            slug={route.slug}
            user={user}
            pincode={pincode}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onQuickView={(p) => setQuickViewProduct(p)}
            onNavigate={navigate}
          />
        )}

        {route.view === 'checkout' && (
          <CheckoutView
            items={cartItems}
            user={user}
            defaultPincode={pincode}
            onOrderSuccess={handleOrderSuccess}
            onNavigate={navigate}
          />
        )}

        {route.view === 'orders' && (
          <OrdersView
            user={user}
            highlightOrderNumber={route.orderNumber}
            onNavigate={navigate}
          />
        )}

        {route.view === 'account' && (
          <AccountAuthView
            user={user}
            initialMode={route.mode}
            onAuthSuccess={(u) => {
              setUser(u);
              navigate({ view: 'store' });
            }}
            onLogoutSuccess={() => {
              setUser(null);
              setCartItems([]);
              navigate({ view: 'store' });
            }}
            onNavigate={navigate}
          />
        )}

        {route.view === 'admin' && (
          <AdminDashboardView
            user={user}
            onCatalogMutated={() => setCatalogRefreshNonce((n) => n + 1)}
            onNavigate={navigate}
          />
        )}
      </main>

      {/* Storefront Footer */}
      <footer className="mt-12 border-t border-amber-200 bg-[#064E3B] py-8 text-xs text-emerald-100/80 print:hidden">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 lg:px-6">
          <div>
            <p className="text-sm font-extrabold text-white">
              Ajo <span className="text-[#6EE7B7]">Mart</span>
            </p>
            <p className="mt-1 text-emerald-200/80">
              {catalogCount} Verified Original Electronics Across 20 Departments · Free Express
              Shipping ₹999+
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-semibold">
            <button
              type="button"
              onClick={() => navigate({ view: 'store' })}
              className="hover:text-white"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'orders' })}
              className="hover:text-white"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'account', mode: user ? 'profile' : 'login' })}
              className="hover:text-white"
            >
              Account
            </button>
            {user?.role === 'Admin' && (
              <button
                type="button"
                onClick={() => navigate({ view: 'admin' })}
                className="text-[#6EE7B7] hover:underline"
              >
                Admin Console
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Global Slide-over Cart & Quick View */}
      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={() => navigate({ view: 'checkout' })}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onOpenFullDetail={(slug) => navigate({ view: 'product', slug })}
      />

      {/* Non-blocking Add-to-Cart Confirmation Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg bg-[#064E3B] px-4 py-3 text-xs font-semibold text-white shadow-xl ring-1 ring-emerald-300/25"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6EE7B7]" />
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => {
              setToastMsg(null);
              setCartOpen(true);
            }}
            className="ml-2 font-bold text-[#6EE7B7] hover:underline"
          >
            View Cart
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
