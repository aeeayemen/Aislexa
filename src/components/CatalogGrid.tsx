import React, { useState } from 'react';
import type { Product, ProductCategory } from '../data/catalog';
import { useLanguage, translateCategory, translateBadge } from '../context/LanguageContext';

interface Props {
  products: Product[];
  totalAvailable: number;
  selectedCategory: ProductCategory;
  searchQuery: string;
  onClearSearch: () => void;
  maxPrice?: number;
  onMaxPriceChange: (val?: number) => void;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'rating';
  onSortByChange: (sort: 'featured' | 'price-asc' | 'price-desc' | 'rating') => void;
  onSelectProductToCart: (product: Product, size: 'S' | 'M' | 'L' | 'XL' | 'One Size') => void;
  onAskConciergeAboutProduct: (product: Product) => void;
  isExecuting: boolean;
  isAuthenticated?: boolean;
  productsSource?: 'database' | 'local';
}

export const CatalogGrid: React.FC<Props> = ({
  products,
  totalAvailable,
  selectedCategory,
  searchQuery,
  onClearSearch,
  maxPrice,
  onMaxPriceChange,
  sortBy,
  onSortByChange,
  onSelectProductToCart,
  onAskConciergeAboutProduct,
  isExecuting,
  isAuthenticated = false,
  productsSource = 'local',
}) => {
  // Local size selection state per product SKU
  const [selectedSizes, setSelectedSizes] = useState<Record<string, 'S' | 'M' | 'L' | 'XL' | 'One Size'>>({});
  const { t, pick, lang } = useLanguage();

  const getSizeForProduct = (p: Product): 'S' | 'M' | 'L' | 'XL' | 'One Size' => {
    return selectedSizes[p.id] || p.sizes[0] || 'M';
  };

  const handleSizeClick = (productId: string, sz: 'S' | 'M' | 'L' | 'XL' | 'One Size') => {
    setSelectedSizes((prev) => ({ ...prev, [productId]: sz }));
  };

  return (
    <div className="space-y-5">
      {/* Catalog Filter & Controls Bar */}
      <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-[#1E293B] tracking-tight">
              {selectedCategory === 'All' || selectedCategory === 'All Departments' ? t.allProductsTitle : translateCategory(selectedCategory, lang)}
            </h2>
            <span className="bg-slate-100 text-[#64748B] text-xs font-semibold px-2.5 py-0.5 rounded-full border border-[#E2E8F0]">
              {products.length} {t.itemsOf} {totalAvailable} {t.itemsLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{productsSource === 'database' ? t.liveDbBadge : t.catalogCacheBadge}</span>
            </span>
          </div>
          {searchQuery && (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-[#64748B]">Filtered by:</span>
              <span className="inline-flex items-center gap-1.5 bg-blue-50 text-[#0071DC] border border-blue-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                "{searchQuery}"
                <button
                  onClick={onClearSearch}
                  className="hover:text-[#1E293B] font-bold cursor-pointer ml-0.5 text-sm"
                >
                  ×
                </button>
              </span>
            </div>
          )}
        </div>

        {/* Filter Dropdowns: Price Filter & Sort */}
        <div className="flex items-center gap-3">
          {/* Price Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <i className="fa-solid fa-sliders text-[#64748B] text-xs" />
            <select
              value={maxPrice !== undefined ? String(maxPrice) : 'all'}
              onChange={(e) => {
                const val = e.target.value === 'all' ? undefined : Number(e.target.value);
                onMaxPriceChange(val);
              }}
              className="bg-[#F2F4F7] border border-[#E2E8F0] text-[#1E293B] rounded-full px-3 py-1.5 focus:outline-none focus:border-[#0071DC] cursor-pointer font-medium"
            >
              <option value="all">{t.allPrices}</option>
              <option value="30">{lang === 'ar' ? 'أقل من $30' : 'Under $30'}</option>
              <option value="50">{lang === 'ar' ? 'أقل من $50' : 'Under $50'}</option>
              <option value="80">{lang === 'ar' ? 'أقل من $80' : 'Under $80'}</option>
            </select>
          </div>

          {/* Sort By Dropdown */}
          <div className="text-xs">
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as any)}
              className="bg-[#F2F4F7] border border-[#E2E8F0] text-[#1E293B] rounded-full px-3 py-1.5 focus:outline-none focus:border-[#0071DC] cursor-pointer font-medium"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="price-asc">{t.sortPriceAsc}</option>
              <option value="price-desc">{t.sortPriceDesc}</option>
              <option value="rating">{t.sortRating}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Cards Grid (Walmart 4-Column Responsive Layout) */}
      {products.length === 0 ? (
        <div className="text-center py-16 bg-white border border-[#E2E8F0] rounded-2xl p-8 space-y-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-[#64748B]">
            <i className="fa-solid fa-box-open text-xl" />
          </div>
          <h3 className="text-base font-bold text-[#1E293B]">{t.noProductsFound}</h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            {t.noProductsSub}
          </p>
          <button
            onClick={() => {
              onClearSearch();
              onMaxPriceChange(undefined);
            }}
            className="px-5 py-2 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {products.map((product) => {
            const currentSize = getSizeForProduct(product);
            const savings = product.originalPrice ? product.originalPrice - product.price : 0;

            return (
              <div
                key={product.id}
                className="group rounded-2xl bg-white border border-[#E2E8F0] hover:border-slate-300 hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden relative"
              >
                {/* Product Image & Badges */}
                <div className="relative h-60 w-full overflow-hidden bg-slate-50 p-3 flex items-center justify-center">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  {/* Top Badges (Walmart Rollback Yellow #FFC220 or Best Seller Blue) */}
                  <div className="absolute top-3 left-3 flex flex-col gap-1 items-start">
                    {product.badge === 'Rollback' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFC220] text-slate-900 shadow-sm uppercase tracking-wide">
                        {translateBadge(product.badge, lang)}
                      </span>
                    ) : product.badge ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0071DC] text-white shadow-sm">
                        {translateBadge(product.badge, lang)}
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    {/* Pricing Display (Walmart style: Bold "Now $XX.XX") */}
                    <div className="flex items-baseline gap-2 mb-1">
                      <span className="text-xl font-extrabold text-[#1E293B]">
                        {t.nowPrice} ${product.price.toFixed(2)}
                      </span>
                      {product.originalPrice && (
                        <span className="text-xs text-[#64748B] line-through">
                          ${product.originalPrice.toFixed(2)}
                        </span>
                      )}
                      {savings > 0 && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {t.savePrice} ${savings.toFixed(2)}
                        </span>
                      )}
                    </div>

                    {/* Product Name */}
                    <h3 className="font-semibold text-xs sm:text-sm text-[#1E293B] group-hover:text-[#0071DC] transition-colors line-clamp-2 leading-snug">
                      {pick(product, 'title') || product.name}
                    </h3>

                    {/* Ratings & Star Display */}
                    <div className="flex items-center gap-1 text-xs text-amber-500 mt-1.5">
                      <i className="fa-solid fa-star text-[#FFC220] text-[10px]" />
                      <span className="font-bold text-[#1E293B] text-[11px]">{product.rating.toFixed(1)}</span>
                      <span className="text-[11px] text-[#64748B]">({product.reviewsCount})</span>
                    </div>

                    {/* Shipping Badge */}
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] mt-2 font-medium">
                      <i className="fa-solid fa-truck-fast text-[#0071DC] text-[10px]" />
                      <span>{translateBadge(product.shippingBadge || 'Free 2-day delivery', lang)}</span>
                    </div>
                  </div>

                  {/* Size Selector (If multiple sizes available) */}
                  {product.sizes.length > 1 && (
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                      <span className="text-[#64748B] text-[11px]">{t.sizeLabel}</span>
                      <div className="flex gap-1">
                        {product.sizes.map((sz) => (
                          <button
                            key={sz}
                            onClick={() => handleSizeClick(product.id, sz)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                              currentSize === sz
                                ? 'bg-[#0071DC] text-white'
                                : 'bg-slate-100 text-[#1E293B] hover:bg-slate-200'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Walmart-Style Action Buttons: + Add & Ask AI */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {/* Primary "+ Add" Button */}
                    <button
                      onClick={() => onSelectProductToCart(product, currentSize)}
                      disabled={isExecuting}
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#0071DC] hover:bg-[#004F9A] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm disabled:opacity-50"
                      title={isAuthenticated ? 'Add item to your cart' : 'Sign in required to add items to cart'}
                    >
                      {isAuthenticated ? (
                        <>
                          <i className="fa-solid fa-plus text-[10px]" />
                          <span>{t.addToCart}</span>
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-lock text-[10px] text-[#FFC220]" />
                          <span>{t.signInToAdd}</span>
                        </>
                      )}
                    </button>

                    {/* Secondary "Ask AI" Button */}
                    <button
                      onClick={() => onAskConciergeAboutProduct(product)}
                      disabled={isExecuting}
                      className="flex items-center justify-center gap-1 py-2 px-3 rounded-full bg-slate-100 hover:bg-blue-50 text-[#1E293B] hover:text-[#0071DC] border border-[#E2E8F0] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      title={isAuthenticated ? 'Ask AI Assistant about fabric, sizing, or fit' : 'Sign in required to consult AI Assistant'}
                    >
                      {isAuthenticated ? (
                        <i className="fa-solid fa-wand-magic-sparkles text-[#FFC220] text-[10px]" />
                      ) : (
                        <i className="fa-solid fa-lock text-[#FFC220] text-[10px]" />
                      )}
                      <span>{t.askConcierge}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
