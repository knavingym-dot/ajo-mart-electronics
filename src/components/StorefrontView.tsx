import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cpu,
  Gamepad2,
  Headphones,
  Joystick,
  Laptop,
  LayoutGrid,
  Microwave,
  Monitor,
  Plane,
  Projector,
  Refrigerator,
  SlidersHorizontal,
  Smartphone,
  Speaker,
  Star,
  Tablet,
  Tv,
  Watch,
  Wifi,
  Wind,
  X,
} from 'lucide-react';
import type { CatalogFacet, Product } from '../types.ts';
import { CATEGORY_SHORT_LABELS, formatMoney } from '../lib/format.ts';
import { ProductCard } from './ProductCard.tsx';

interface StorefrontViewProps {
  products: Product[];
  allCatalogProducts: Product[];
  totalCount: number;
  catalogCount: number;
  loading: boolean;
  error: string | null;
  categoriesFacet: CatalogFacet[];
  brandsFacet: CatalogFacet[];
  globalMaxPriceCents: number;
  selectedCategories: string[];
  selectedSubCategories: string[];
  selectedBrands: string[];
  maxPriceCents: number;
  minRating: number;
  minDiscount: number;
  inStockOnly: boolean;
  sortBy: 'popularity' | 'price-asc' | 'price-desc' | 'rating' | 'newest';
  searchQuery: string;
  onToggleCategory: (cat: string) => void;
  onSetSingleCategory: (cat: string | null) => void;
  onToggleSubCategory: (subCat: string) => void;
  onClearSubCategories: () => void;
  onToggleBrand: (brand: string) => void;
  onMaxPriceChange: (cents: number) => void;
  onMinRatingChange: (rating: number) => void;
  onMinDiscountChange: (discount: number) => void;
  onInStockChange: (val: boolean) => void;
  onSortChange: (sort: 'popularity' | 'price-asc' | 'price-desc' | 'rating' | 'newest') => void;
  onClearFilters: () => void;
  onSelectProduct: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

const DEPARTMENT_ICONS: Record<string, React.FC<{ className?: string }>> = {
  Smartphones: Smartphone,
  'Laptops & Ultrabooks': Laptop,
  'Desktops & Monitors': Monitor,
  'Smart TVs': Tv,
  'Projectors & Cinema': Projector,
  'Headphones & Earbuds': Headphones,
  'Speakers & Soundbars': Speaker,
  'Smartwatches & Fitness': Watch,
  'Cameras & Lenses': Camera,
  'Drones & Action Cams': Plane,
  Tablets: Tablet,
  'E-Readers & Paper Tabs': BookOpen,
  'Gaming Consoles': Gamepad2,
  'Gaming Gear & VR': Joystick,
  'Home Appliances': Refrigerator,
  'Vacuums & Air Care': Wind,
  'Kitchen Tech': Microwave,
  'Coffee & Mixers': Coffee,
  'Smart Home & Wi-Fi': Wifi,
  'Storage, Power & Peripherals': Cpu,
};

const DEPARTMENT_DESCRIPTIONS: Record<string, string> = {
  'Home Appliances':
    'Inverter split ACs, frost-free smart refrigerators, front-load steam washers, and built-in dishwashers with installation support.',
  Smartphones:
    'Flagship 5G handsets, AI camera systems, foldable displays, and ultra-fast charging phones from top global brands.',
  'Laptops & Ultrabooks':
    'Apple Silicon MacBooks, OLED ultrabooks, RTX gaming laptops, and thin-and-light creator machines.',
  'Desktops & Monitors':
    'All-in-one Retina desktops, mini workstations, 4K IPS designer displays, and high-refresh OLED gaming monitors.',
  'Smart TVs':
    '4K OLED Evo, Neo QLED, Mini-LED, and Google TVs calibrated for cinema contrast and 120Hz console play.',
  'Headphones & Earbuds':
    'Active noise cancelling over-ear headphones, lossless spatial audio earbuds, and studio-grade wireless headsets.',
};

interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  promoCode: string;
  imageUrl: string;
  categoryTarget?: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'mega-sale',
    eyebrow: 'VIP Member Storefront · Code ELECTRO10 for Extra 10% Off',
    title: '20 Electronics Departments, Curated in Fresh Detail',
    subtitle:
      'Discover 216 verified gadgets and appliances with authentic studio product photography, INR pricing, and express dispatch.',
    ctaLabel: 'Shop Smartphones',
    promoCode: 'ELECTRO10',
    imageUrl: '/src/assets/images/hero_electromart_banner_1797336172488.jpg',
    categoryTarget: 'Smartphones',
  },
  {
    id: 'home-appliances',
    eyebrow: 'Home Appliances Showcase · Save ₹5,000 on ₹49,999+ (MEGA5000)',
    title: 'Smart Refrigerators, Inverter ACs & Steam Washers',
    subtitle:
      'Energy-efficient 5-star appliances engineered for Indian homes with official manufacturer warranty.',
    ctaLabel: 'Explore Home Appliances',
    promoCode: 'MEGA5000',
    imageUrl: '/src/assets/images/prod_samsung_side_fridge_1797338543069.jpg',
    categoryTarget: 'Home Appliances',
  },
  {
    id: 'pro-computing',
    eyebrow: 'Creator & Gaming Studio · Save ₹2,000 on ₹19,999+ (SAVE2000)',
    title: 'M3 Ultrabooks, Mechanical Keyboards & 4K OLED Displays',
    subtitle:
      'Upgrade your workspace with silent Apple Silicon laptops, QMK keyboards, and calibrated monitors.',
    ctaLabel: 'Browse Laptops',
    promoCode: 'SAVE2000',
    imageUrl: '/src/assets/images/prod_macbook_air_m3_1797336172846.jpg',
    categoryTarget: 'Laptops & Ultrabooks',
  },
];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  products,
  allCatalogProducts,
  totalCount,
  catalogCount,
  loading,
  error,
  categoriesFacet,
  brandsFacet,
  globalMaxPriceCents,
  selectedCategories,
  selectedSubCategories,
  selectedBrands,
  maxPriceCents,
  minRating,
  minDiscount,
  inStockOnly,
  sortBy,
  searchQuery,
  onToggleCategory,
  onSetSingleCategory,
  onToggleSubCategory,
  onClearSubCategories,
  onToggleBrand,
  onMaxPriceChange,
  onMinRatingChange,
  onMinDiscountChange,
  onInStockChange,
  onSortChange,
  onClearFilters,
  onSelectProduct,
  onQuickView,
  onAddToCart,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const PAGE_SIZE = 24;

  useEffect(() => {
    setCurrentPage(1);
  }, [products]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const displayedProducts = showAll
    ? products
    : products.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const rangeStart = products.length === 0 ? 0 : showAll ? 1 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = showAll ? products.length : Math.min(safePage * PAGE_SIZE, products.length);

  const goToPage = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeSlide = HERO_SLIDES[slideIdx] || HERO_SLIDES[0];

  const sliderMax = Math.max(globalMaxPriceCents || 25000000, 25000000);
  const effectiveMaxPrice = maxPriceCents > 0 ? maxPriceCents : sliderMax;

  const activeDepartment = selectedCategories.length === 1 ? selectedCategories[0] : null;

  const departmentMeta = useMemo(() => {
    if (!activeDepartment) return null;
    const deptItems = allCatalogProducts.filter((p) => p.category === activeDepartment);
    const subCatCounts = new Map<string, number>();
    const brandCounts = new Map<string, number>();
    for (const p of deptItems) {
      subCatCounts.set(p.subCategory, (subCatCounts.get(p.subCategory) ?? 0) + 1);
      brandCounts.set(p.brand, (brandCounts.get(p.brand) ?? 0) + 1);
    }
    return {
      totalInDepartment: deptItems.length,
      subCategories: Array.from(subCatCounts.entries()).sort((a, b) => b[1] - a[1]),
      brands: Array.from(brandCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    };
  }, [activeDepartment, allCatalogProducts]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategories.length > 0 ||
    selectedSubCategories.length > 0 ||
    selectedBrands.length > 0 ||
    (maxPriceCents > 0 && maxPriceCents < sliderMax) ||
    minRating > 0 ||
    minDiscount > 0 ||
    inStockOnly;

  const visibleBrands = brandsFacet.filter((b) =>
    b.name.toLowerCase().includes(brandSearch.trim().toLowerCase()),
  );

  // Ratings-First Sidebar
  const filterSidebarContent = (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-amber-100 pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#064E3B]">
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-xs font-semibold text-[#059669] hover:underline"
          >
            Clear All
          </button>
        )}
      </div>

      {/* 1. Customer Rating (Ratings-First) */}
      <div className="border-b border-amber-100 pb-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#064E3B]">
          Customer Rating
        </p>
        <div className="space-y-1.5 text-xs">
          {[
            { label: 'All Ratings', val: 0 },
            { label: '4.5 ★ & above', val: 4.5 },
            { label: '4.7 ★ & above', val: 4.7 },
          ].map((opt) => (
            <label
              key={opt.val}
              className="flex cursor-pointer items-center gap-2 text-slate-700 hover:text-[#064E3B]"
            >
              <input
                type="radio"
                name="rating-filter"
                checked={minRating === opt.val}
                onChange={() => onMinRatingChange(opt.val)}
                className="h-3.5 w-3.5 accent-[#059669]"
              />
              <span className={minRating === opt.val ? 'font-bold text-[#059669]' : ''}>
                {opt.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* 2. Price Range Slider */}
      <div className="border-b border-amber-100 pb-4">
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor="price-range-slider"
            className="text-xs font-bold uppercase tracking-wider text-[#064E3B]"
          >
            Max Price
          </label>
          <span className="text-xs font-bold text-[#059669] tabular-nums">
            {effectiveMaxPrice >= sliderMax
              ? 'Any Price'
              : `Up to ${formatMoney(effectiveMaxPrice)}`}
          </span>
        </div>
        <input
          id="price-range-slider"
          type="range"
          min={200000}
          max={sliderMax}
          step={500000}
          value={effectiveMaxPrice}
          onChange={(e) => {
            const val = Number(e.target.value);
            onMaxPriceChange(val >= sliderMax ? 0 : val);
          }}
          className="h-2 w-full cursor-pointer accent-[#059669]"
        />
        <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
          <span>₹2,000</span>
          <span>{formatMoney(sliderMax)}</span>
        </div>
      </div>

      {/* 3. In-Stock Toggle */}
      <div className="border-b border-amber-100 pb-4">
        <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-slate-700">
          <span>In Stock Only</span>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => onInStockChange(e.target.checked)}
            className="h-4 w-4 rounded border-emerald-300 accent-[#059669]"
          />
        </label>
      </div>

      {/* 4. Discount */}
      <div className="border-b border-amber-100 pb-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#064E3B]">
          Discount
        </p>
        <div className="space-y-1.5 text-xs">
          {[
            { label: 'All Deals', val: 0 },
            { label: '10% off or more', val: 10 },
            { label: '15% off or more', val: 15 },
            { label: '20% off or more', val: 20 },
          ].map((opt) => (
            <label key={opt.val} className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="radio"
                name="discount-filter"
                checked={minDiscount === opt.val}
                onChange={() => onMinDiscountChange(opt.val)}
                className="h-3.5 w-3.5 accent-[#059669]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 5. 20 Departments Multi-Select */}
      <div className="border-b border-amber-100 pb-4">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#064E3B]">
          Departments ({categoriesFacet.length})
        </p>
        <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {categoriesFacet.map((cat) => (
            <label
              key={cat.name}
              className="flex cursor-pointer items-center justify-between gap-2 rounded py-0.5 text-slate-700 hover:text-[#059669]"
            >
              <span className="flex items-center gap-2 truncate">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat.name)}
                  onChange={() => onToggleCategory(cat.name)}
                  className="h-3.5 w-3.5 rounded border-emerald-300 accent-[#059669]"
                />
                <span className="truncate">{cat.name}</span>
              </span>
              <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                {cat.count}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* 6. Brands Multi-Select */}
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#064E3B]">
          Brands ({brandsFacet.length})
        </p>
        <input
          type="text"
          value={brandSearch}
          onChange={(e) => setBrandSearch(e.target.value)}
          placeholder="Filter brands..."
          aria-label="Filter brands"
          className="mb-2 w-full rounded border border-emerald-200 px-2.5 py-1 text-xs focus:border-[#059669] focus:outline-none"
        />
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {visibleBrands.map((b) => (
            <label
              key={b.name}
              className="flex cursor-pointer items-center justify-between gap-2 rounded py-0.5 text-slate-700 hover:text-[#059669]"
            >
              <span className="flex items-center gap-2 truncate">
                <input
                  type="checkbox"
                  checked={selectedBrands.includes(b.name)}
                  onChange={() => onToggleBrand(b.name)}
                  className="h-3.5 w-3.5 rounded border-emerald-300 accent-[#059669]"
                />
                <span className="truncate">{b.name}</span>
              </span>
              <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                {b.count}
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  const DeptIcon = activeDepartment ? DEPARTMENT_ICONS[activeDepartment] || LayoutGrid : LayoutGrid;

  return (
    <div>
      {/* Top Icon Strip for All 20 Departments */}
      <nav
        aria-label="All 20 Electronics Departments"
        className="border-b border-amber-200 bg-[#FEF9C3] shadow-xs"
      >
        <div className="mx-auto flex max-w-[1440px] items-stretch gap-2 overflow-x-auto px-4 py-2.5 lg:px-6">
          <button
            type="button"
            onClick={() => onSetSingleCategory(null)}
            className={`flex min-w-[78px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-center transition ${
              selectedCategories.length === 0
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'border border-amber-200/80 bg-white/90 text-[#064E3B] hover:bg-white'
            }`}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-bold leading-tight">
              All ({catalogCount || 216})
            </span>
          </button>

          {categoriesFacet.map((cat) => {
            const Icon = DEPARTMENT_ICONS[cat.name] || LayoutGrid;
            const active =
              selectedCategories.length === 1 && selectedCategories[0] === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onSetSingleCategory(active ? null : cat.name)}
                className={`flex min-w-[86px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-center transition ${
                  active
                    ? 'bg-[#059669] text-white shadow-sm ring-1 ring-[#047857]'
                    : 'border border-amber-200/80 bg-white/85 text-[#064E3B] hover:border-amber-400 hover:bg-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-[92px] truncate text-[11px] font-semibold leading-tight">
                  {CATEGORY_SHORT_LABELS[cat.name] || cat.name}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1440px] px-4 py-5 lg:px-6">
        {/* Clean Main Storefront Hero + Side-by-Side Promo Banners */}
        {!hasActiveFilters && (
          <>
            <section
              aria-label="Featured electronics promotions"
              className="relative mb-5 overflow-hidden rounded-2xl border border-emerald-200 bg-[#064E3B] text-white shadow-md"
            >
              <div className="grid items-center gap-6 md:grid-cols-12">
                <div className="p-6 sm:p-8 md:col-span-7 lg:p-10">
                  <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#6EE7B7]">
                    {activeSlide.eyebrow}
                  </p>
                  <h1 className="mb-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl lg:text-4xl">
                    {activeSlide.title}
                  </h1>
                  <p className="mb-6 max-w-xl text-sm leading-relaxed text-emerald-100/90">
                    {activeSlide.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeSlide.categoryTarget) {
                          onSetSingleCategory(activeSlide.categoryTarget);
                        }
                      }}
                      className="rounded-lg bg-[#10B981] px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-[#059669]"
                    >
                      {activeSlide.ctaLabel}
                    </button>
                    <span className="rounded-md border border-emerald-700 bg-emerald-900/70 px-3 py-2 font-mono text-xs text-emerald-100">
                      Code: <strong className="text-[#6EE7B7]">{activeSlide.promoCode}</strong>
                    </span>
                  </div>
                </div>

                <div className="relative h-52 bg-emerald-900 sm:h-64 md:col-span-5 md:h-76">
                  <img
                    src={activeSlide.imageUrl}
                    alt={activeSlide.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#064E3B] via-transparent to-transparent md:w-20" />
                </div>
              </div>

              {/* Carousel Controls */}
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                  }
                  className="rounded-md bg-emerald-950/75 p-1.5 text-white backdrop-blur hover:bg-emerald-950"
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 px-1">
                  {HERO_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === slideIdx ? 'w-5 bg-[#6EE7B7]' : 'w-2 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
                  className="rounded-md bg-emerald-950/75 p-1.5 text-white backdrop-blur hover:bg-emerald-950"
                  aria-label="Next slide"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </section>

            {/* Side-by-Side Promo Banners */}
            <section
              aria-label="Featured Department Promotions"
              className="mb-6 grid gap-4 md:grid-cols-2"
            >
              <div className="flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-[#FEF9C3] to-[#FFFDF4] p-5 shadow-xs">
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded bg-[#059669] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Home Appliances
                  </span>
                  <h2 className="mt-2 text-lg font-extrabold text-[#064E3B]">
                    Smart Cooling &amp; Steam Washers
                  </h2>
                  <p className="mt-1 text-xs text-amber-950/75">
                    5-Star dual inverter ACs, side-by-side fridges &amp; Bosch front loaders.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSetSingleCategory('Home Appliances')}
                    className="mt-3 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#047857]"
                  >
                    Explore Home Appliances
                  </button>
                </div>
                <img
                  src="/src/assets/images/prod_bosch_front_washer_1797338542741.jpg"
                  alt="Bosch Front Load Washing Machine"
                  referrerPolicy="no-referrer"
                  className="h-28 w-32 shrink-0 rounded-xl border border-amber-200 bg-white object-contain p-1.5 shadow-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-[#FEF3C7] to-[#FEFCE8] p-5 shadow-xs">
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded bg-[#EA580C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Audio &amp; Studio
                  </span>
                  <h2 className="mt-2 text-lg font-extrabold text-[#064E3B]">
                    ANC Headphones &amp; Spatial Sound
                  </h2>
                  <p className="mt-1 text-xs text-amber-950/75">
                    Sony WH-1000XM5, AirPods Pro, Bose QuietComfort &amp; studio gear.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSetSingleCategory('Headphones & Earbuds')}
                    className="mt-3 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#047857]"
                  >
                    Shop Headphones &amp; Earbuds
                  </button>
                </div>
                <img
                  src="/src/assets/images/prod_sony_xm5_headphones_1797336172399.jpg"
                  alt="Sony WH-1000XM5 Wireless Headphones"
                  referrerPolicy="no-referrer"
                  className="h-28 w-32 shrink-0 rounded-xl border border-amber-200 bg-white object-contain p-1.5 shadow-xs"
                />
              </div>
            </section>
          </>
        )}

        {/* Dedicated Department View Header with Tailored Sub-Category & Brand Quick Filters */}
        {activeDepartment && departmentMeta && (
          <section
            aria-label={`${activeDepartment} Department`}
            className="mb-6 rounded-2xl border border-amber-200 bg-gradient-to-br from-[#FEF9C3] via-[#FEFCE8] to-white p-5 shadow-xs"
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-amber-200/70 pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white shadow-xs">
                  <DeptIcon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-extrabold text-[#064E3B]">
                      {activeDepartment}
                    </h1>
                    <span className="rounded bg-white px-2 py-0.5 text-xs font-bold text-[#059669] ring-1 ring-amber-200 tabular-nums">
                      {departmentMeta.totalInDepartment} products
                    </span>
                  </div>
                  <p className="mt-1 max-w-2xl text-xs text-amber-950/75">
                    {DEPARTMENT_DESCRIPTIONS[activeDepartment] ||
                      `Explore verified ${activeDepartment} models with official warranty, customer ratings, and fast delivery.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSetSingleCategory(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-[#064E3B] transition hover:bg-amber-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All 20 Departments
              </button>
            </div>

            {/* Tailored Sub-Category Quick Filters */}
            {departmentMeta.subCategories.length > 0 && (
              <div className="mb-3">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-950/70">
                  Sub-Categories in {CATEGORY_SHORT_LABELS[activeDepartment] || activeDepartment}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onClearSubCategories}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      selectedSubCategories.length === 0
                        ? 'bg-[#064E3B] text-white'
                        : 'border border-amber-200 bg-white text-[#064E3B] hover:bg-amber-50'
                    }`}
                  >
                    All Types
                  </button>
                  {departmentMeta.subCategories.map(([subCat, cnt]) => {
                    const active = selectedSubCategories.includes(subCat);
                    return (
                      <button
                        key={subCat}
                        type="button"
                        onClick={() => onToggleSubCategory(subCat)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#059669] text-white shadow-xs'
                            : 'border border-amber-200 bg-white text-[#064E3B] hover:border-amber-400 hover:bg-amber-50'
                        }`}
                      >
                        {subCat} ({cnt})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tailored Brand Quick Filters */}
            {departmentMeta.brands.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-950/70">
                  Top Brands in {CATEGORY_SHORT_LABELS[activeDepartment] || activeDepartment}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {departmentMeta.brands.slice(0, 10).map(([brand, cnt]) => {
                    const active = selectedBrands.includes(brand);
                    return (
                      <button
                        key={brand}
                        type="button"
                        onClick={() => onToggleBrand(brand)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#064E3B] text-white shadow-xs'
                            : 'border border-amber-200 bg-white/90 text-[#064E3B] hover:border-amber-400 hover:bg-white'
                        }`}
                      >
                        {brand} ({cnt})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Storefront Grid Layout: Ratings-First Left Sidebar + Right Product Grid */}
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Desktop Sidebar */}
          <aside className="hidden w-64 shrink-0 self-start rounded-xl border border-amber-200/90 bg-white p-4 shadow-xs lg:sticky lg:top-20 lg:block">
            {filterSidebarContent}
          </aside>

          {/* Mobile Filters Drawer */}
          {mobileFiltersOpen && (
            <div
              className="fixed inset-0 z-50 flex lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Catalog Filters"
            >
              <div
                className="fixed inset-0 bg-emerald-950/50"
                onClick={() => setMobileFiltersOpen(false)}
              />
              <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-2xl">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-base font-bold text-[#064E3B]">Filter Catalog</span>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="rounded p-1 text-slate-500 hover:bg-emerald-50"
                    aria-label="Close filters"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {filterSidebarContent}
              </div>
            </div>
          )}

          {/* Main Product Area */}
          <div className="min-w-0 flex-1">
            {/* Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/90 bg-white px-4 py-3 shadow-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 px-3 py-1.5 text-xs font-bold text-[#064E3B] hover:border-[#059669] lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filters
                </button>
                <p className="text-sm text-slate-600">
                  Showing{' '}
                  {totalCount > 0 && (
                    <strong className="font-bold text-[#064E3B] tabular-nums">
                      {rangeStart}–{rangeEnd} of{' '}
                    </strong>
                  )}
                  <strong className="font-bold text-[#064E3B] tabular-nums">
                    {totalCount}
                  </strong>{' '}
                  {totalCount === 1 ? 'product' : 'products'}
                  {searchQuery.trim() && (
                    <span>
                      {' '}
                      for <strong className="text-[#064E3B]">"{searchQuery.trim()}"</strong>
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="sort-select" className="text-xs font-semibold text-slate-500">
                  Sort by:
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) =>
                    onSortChange(
                      e.target.value as
                        | 'popularity'
                        | 'price-asc'
                        | 'price-desc'
                        | 'rating'
                        | 'newest',
                    )
                  }
                  className="rounded-md border border-amber-200 bg-[#FEFCE8] px-2.5 py-1.5 text-xs font-semibold text-[#064E3B] focus:border-[#059669] focus:outline-none"
                >
                  <option value="popularity">Popularity</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Customer Rating</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
              </div>
            </div>

            {/* Active Filter Summary Bar */}
            {hasActiveFilters && (
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                {selectedCategories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onToggleCategory(c)}
                    className="inline-flex items-center gap-1 rounded border border-amber-300 bg-[#FEF9C3] px-2.5 py-1 font-semibold text-[#064E3B] hover:bg-amber-200/70"
                  >
                    {c}
                    <X className="h-3 w-3" />
                  </button>
                ))}
                {selectedSubCategories.map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => onToggleSubCategory(sc)}
                    className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2.5 py-1 font-semibold text-[#059669] hover:bg-amber-50"
                  >
                    {sc}
                    <X className="h-3 w-3" />
                  </button>
                ))}
                {selectedBrands.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => onToggleBrand(b)}
                    className="inline-flex items-center gap-1 rounded border border-amber-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-amber-50"
                  >
                    Brand: {b}
                    <X className="h-3 w-3" />
                  </button>
                ))}
                {minRating > 0 && (
                  <button
                    type="button"
                    onClick={() => onMinRatingChange(0)}
                    className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-[#059669]"
                  >
                    <Star className="h-3 w-3 fill-current" />
                    {minRating}+ Rating
                    <X className="h-3 w-3" />
                  </button>
                )}
                {minDiscount > 0 && (
                  <button
                    type="button"
                    onClick={() => onMinDiscountChange(0)}
                    className="inline-flex items-center gap-1 rounded border border-orange-200 bg-orange-50 px-2.5 py-1 font-semibold text-[#EA580C]"
                  >
                    {minDiscount}%+ Off
                    <X className="h-3 w-3" />
                  </button>
                )}
                {inStockOnly && (
                  <button
                    type="button"
                    onClick={() => onInStockChange(false)}
                    className="inline-flex items-center gap-1 rounded border border-amber-200 bg-white px-2.5 py-1 font-semibold text-slate-700"
                  >
                    In Stock Only
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="ml-1 font-semibold text-amber-900 underline hover:text-[#064E3B]"
                >
                  Reset all
                </button>
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Loading Skeleton */}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-[360px] animate-pulse rounded-xl border border-amber-200/80 bg-white p-4"
                  >
                    <div className="mb-4 h-44 rounded bg-[#FEF9C3]/70" />
                    <div className="mb-2 h-4 w-3/4 rounded bg-[#FEF9C3]/70" />
                    <div className="mb-4 h-4 w-1/2 rounded bg-[#FEF9C3]/70" />
                    <div className="h-8 rounded bg-[#FEF9C3]/70" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-white p-12 text-center shadow-xs">
                <h3 className="mb-2 text-lg font-bold text-[#064E3B]">
                  No matching electronics found
                </h3>
                <p className="mx-auto mb-5 max-w-md text-sm text-slate-600">
                  Try widening your price slider, clearing a brand filter, or searching a broader
                  product term.
                </p>
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#047857]"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {displayedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelectProduct={onSelectProduct}
                      onQuickView={onQuickView}
                      onAddToCart={onAddToCart}
                    />
                  ))}
                </div>

                {products.length > PAGE_SIZE && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3 shadow-xs">
                    <div className="text-xs text-slate-600 tabular-nums">
                      {showAll ? (
                        <span>Showing all {products.length} electronics</span>
                      ) : (
                        <span>
                          Page <strong className="text-[#064E3B]">{safePage}</strong> of{' '}
                          <strong className="text-[#064E3B]">{totalPages}</strong> ({products.length}{' '}
                          total)
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!showAll && (
                        <>
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => goToPage(safePage - 1)}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Prev
                          </button>

                          {Array.from({ length: totalPages }, (_, i) => i + 1)
                            .filter(
                              (pageNum) =>
                                pageNum === 1 ||
                                pageNum === totalPages ||
                                Math.abs(pageNum - safePage) <= 1,
                            )
                            .reduce<Array<number | 'ellipsis'>>((acc, pageNum, idx, arr) => {
                              if (idx > 0 && pageNum - arr[idx - 1] > 1) {
                                acc.push('ellipsis');
                              }
                              acc.push(pageNum);
                              return acc;
                            }, [])
                            .map((item, idx) =>
                              item === 'ellipsis' ? (
                                <span
                                  key={`ellipsis-${idx}`}
                                  className="px-1.5 text-xs text-slate-400"
                                >
                                  …
                                </span>
                              ) : (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => goToPage(item)}
                                  className={`min-w-[30px] rounded-md px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
                                    item === safePage
                                      ? 'bg-[#059669] text-white shadow-xs'
                                      : 'border border-amber-200 bg-white text-[#064E3B] hover:bg-amber-50'
                                  }`}
                                >
                                  {item}
                                </button>
                              ),
                            )}

                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => goToPage(safePage + 1)}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setShowAll((prev) => !prev);
                          setCurrentPage(1);
                        }}
                        className="ml-1 rounded-md border border-amber-200 bg-[#FEF9C3] px-3 py-1.5 text-xs font-bold text-[#064E3B] hover:bg-amber-200/70"
                      >
                        {showAll ? 'Paginate (24/page)' : `Show All (${products.length})`}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
