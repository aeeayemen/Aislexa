import React, { useState } from 'react';
import type { ProductCategory } from '../data/catalog';
import type { CartItem, InferenceMode, BYOKConfig, CustomerUser } from '../types/agentWeb';
import { useLanguage, translateCategory } from '../context/LanguageContext';

interface Props {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: ProductCategory;
  onCategoryChange: (cat: ProductCategory) => void;
  cart: CartItem[];
  onOpenCart: () => void;
  ordersCount?: number;
  onOpenOrders?: () => void;
  currentUser: CustomerUser | null;
  onOpenAuth: () => void;
  isCopilotOpen: boolean;
  onToggleCopilot: () => void;
  isExecuting: boolean;
  onOpenInspector: () => void;
  onStartTour?: () => void;
  mode: InferenceMode;
  byokConfig: BYOKConfig;
}

const CATEGORIES: ProductCategory[] = [
  'All Departments',
  'Clothing & Apparel',
  'Footwear',
  'Electronics',
  'Home & Kitchen',
  'Daily Deals',
];

export const Navbar: React.FC<Props> = ({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  cart,
  onOpenCart,
  ordersCount = 0,
  onOpenOrders,
  currentUser,
  onOpenAuth,
  isCopilotOpen,
  onToggleCopilot,
  isExecuting,
  onOpenInspector,
  onStartTour,
  mode,
  byokConfig,
}) => {
  const [isDeptOpen, setIsDeptOpen] = useState(false);
  const { lang, toggleLang, t } = useLanguage();

  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  return (
    <header className="sticky top-0 z-40 select-none shadow-md">
      {/* 1. Main Walmart Primary Blue Bar (#0071DC) */}
      <div className="bg-[#0071DC] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-3 sm:gap-6">
          {/* Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => onCategoryChange('All Departments')}
              className="flex items-center gap-1.5 focus:outline-none cursor-pointer group"
              title="Aislexa Home"
            >
              <span className="font-black text-2xl tracking-tighter text-white">
                Aisl<span className="text-[#FFC220]">exa</span>
              </span>
              {/* Spark Icon */}
              <i className="fa-solid fa-bolt text-[#FFC220] text-sm group-hover:rotate-12 transition-transform" />
            </button>
          </div>

          {/* "Departments" Pill Button */}
          <div className="relative hidden md:block shrink-0">
            <button
              onClick={() => setIsDeptOpen(!isDeptOpen)}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#004F9A] hover:bg-[#003B75] text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
            >
              <i className="fa-solid fa-grid-2 text-white text-xs" />
              <span>{t.departments}</span>
              <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${isDeptOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDeptOpen && (
              <div className="absolute top-full left-0 mt-2 w-56 bg-white text-slate-800 rounded-2xl shadow-2xl py-2 z-50 border border-slate-200 animate-in fade-in zoom-in-95">
                <div className="px-4 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                  {t.allDepartments}
                </div>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      onCategoryChange(cat);
                      setIsDeptOpen(false);
                    }}
                    className={`w-full text-start px-4 py-2.5 text-xs font-medium transition-colors flex items-center justify-between cursor-pointer ${selectedCategory === cat
                      ? 'bg-[#EBF5FF] text-[#0071DC] font-bold'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                  >
                    <span>{translateCategory(cat, lang)}</span>
                    {selectedCategory === cat && <span className="w-1.5 h-1.5 rounded-full bg-[#0071DC]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Walmart-Style Wide Pill Search Bar */}
          <form onSubmit={handleSearchSubmit} data-tour="search-bar" className="flex-1 max-w-2xl relative">
            <div className="relative flex items-center bg-white rounded-full h-11 pl-4 pr-1 shadow-sm border border-transparent focus-within:ring-2 focus-within:ring-[#FFC220] focus-within:border-transparent transition-all">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-transparent text-xs sm:text-sm text-slate-800 placeholder-slate-500 focus:outline-none pr-8"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-12 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <i className="fa-solid fa-xmark text-sm" />
                </button>
              )}
              {/* Yellow Search Button (#FFC220) */}
              <button
                type="submit"
                className="w-9 h-9 rounded-full bg-[#FFC220] hover:bg-[#FDB813] flex items-center justify-center text-slate-900 shrink-0 transition-colors cursor-pointer shadow-sm"
                title="Search Products"
              >
                <i className="fa-solid fa-magnifying-glass text-sm text-slate-900" />
              </button>
            </div>
          </form>

          {/* Right Action Icons: Tour Guide, Language Switcher, Account, My Orders, Spec/BYOK, Cart */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Tour Guide Replay Button */}
            {onStartTour && (
              <button
                type="button"
                onClick={onStartTour}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer border border-white/25"
                title={lang === 'ar' ? 'جولة تعريفية' : 'Tour Guide'}
                aria-label={lang === 'ar' ? 'جولة تعريفية' : 'Tour Guide'}
              >
                <i className="fa-solid fa-route text-[#FFC220] text-xs" />
                <span className="hidden xl:inline">{lang === 'ar' ? 'جولة تعريفية' : 'Tour Guide'}</span>
              </button>
            )}

            {/* EN / عربي Language Switcher + Account Group */}
            <div data-tour="lang-account" className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLang}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer border border-white/25"
                title="Switch Language (English / العربية)"
              >
                <i className="fa-solid fa-globe text-[#FFC220] text-xs" />
                <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
              </button>

              {/* Account / User Profile Button */}
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-[#004F9A] text-white text-xs font-semibold transition-colors cursor-pointer border border-white/20"
                title={currentUser ? `Aislexa Account · ${currentUser.name}` : t.signIn}
              >
                <i className="fa-solid fa-circle-user text-[#FFC220] text-sm" />
                <div className="text-start leading-tight hidden md:block">
                  <span className="text-[10px] block opacity-80 font-normal">
                    {currentUser ? (currentUser.isDemo ? 'Demo' : t.signIn) : t.signIn}
                  </span>
                  <span className="truncate max-w-[85px] block font-bold">
                    {currentUser ? currentUser.name.split(' ')[0] : t.signIn}
                  </span>
                </div>
              </button>
            </div>

            {/* My Orders / ShipVex Shipments Button */}
            {onOpenOrders && (
              <button
                data-tour="orders-tracking"
                onClick={onOpenOrders}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-[#004F9A] text-white text-xs font-semibold transition-colors cursor-pointer border border-white/20 relative"
                title={t.myOrders}
              >
                <i className="fa-solid fa-box-open text-[#FFC220] text-sm" />
                <div className="text-start leading-tight hidden md:block">
                  <span>{t.myOrders}</span>
                </div>
                {currentUser && ordersCount > 0 && (
                  <span className="ml-1 bg-[#FFC220] text-slate-900 font-bold text-[10px] px-1.5 py-0.2 rounded-full">
                    {ordersCount}
                  </span>
                )}
                {!currentUser && (
                  <span className="ml-0.5 text-[#FFC220] text-[10px]" title="Sign in required">
                    <i className="fa-solid fa-lock" />
                  </span>
                )}
              </button>
            )}

            {/* Reorder / My Items */}
            <button
              onClick={() => onCategoryChange('Daily Deals')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-[#004F9A] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <i className="fa-solid fa-rotate text-sm" />
              <div className="text-start leading-tight">
                <span className="text-[10px] block opacity-80 font-normal">{t.reorder}</span>
                <span>{t.myItems}</span>
              </div>
            </button>

            {/* Account / Judge Spec & BYOK Button */}
            <button
              onClick={onOpenInspector}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-[#004F9A] text-white text-xs font-semibold transition-colors cursor-pointer border border-white/20"
              title={`MVP 0.3 Inspector · [${mode.toUpperCase()}] · ${byokConfig.model}`}
            >
              <i className="fa-solid fa-shield-halved text-[#FFC220] text-sm" />
              <div className="text-start leading-tight hidden sm:block">
                <span className="text-[10px] block opacity-80 font-normal">{t.hackathonSpec}</span>
                <span>{t.byokAudit}</span>
              </div>
            </button>

            {/* Walmart Cart Button with Subtotal Pill */}
            <button
              onClick={onOpenCart}
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#004F9A] hover:bg-[#003B75] text-white text-xs font-bold transition-all cursor-pointer shadow-sm relative group"
              title="View Shopping Cart"
            >
              <div className="relative">
                <i className="fa-solid fa-cart-shopping text-base text-white group-hover:scale-105 transition-transform" />
                {totalCartCount > 0 && (
                  <span className="absolute -top-2 -right-2.5 bg-[#FFC220] text-slate-900 font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center shadow-sm">
                    {totalCartCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline font-bold">
                ${cartSubtotal.toFixed(2)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Sub-Header Category Strip (#004F9A / Deep Navy Strip) */}
      <div className="bg-[#004F9A] text-white px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between border-t border-[#005AB0]">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          {/* Quick Department Link Pills */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => onCategoryChange(cat)}
                className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition-colors cursor-pointer ${selectedCategory === cat
                  ? 'bg-white text-[#0071DC] font-bold shadow-sm'
                  : 'text-white/90 hover:bg-white/15 hover:text-white font-medium'
                  }`}
              >
                {translateCategory(cat, lang)}
              </button>
            ))}
          </div>

          {/* Contextual Embedded AI Assistant Pill */}
          <button
            data-tour="concierge-trigger"
            onClick={onToggleCopilot}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ml-2 shadow-sm ${isCopilotOpen
              ? 'bg-[#FFC220] text-slate-900 ring-2 ring-white/50'
              : 'bg-white/15 hover:bg-white/25 text-[#FFC220]'
              }`}
            title={currentUser ? t.conciergeBtn : t.signInRequired}
          >
            <i
              className={`fa-solid ${currentUser
                  ? isExecuting
                    ? 'fa-spinner fa-spin text-white'
                    : 'fa-wand-magic-sparkles text-[#FFC220]'
                  : 'fa-lock text-[#FFC220]'
                } text-xs`}
            />
            <span className="hidden sm:inline">{t.conciergeBtn}</span>
            <span className="sm:hidden">{t.conciergeBtn}</span>
            {currentUser ? (
              <span
                className={`w-2 h-2 rounded-full ${isExecuting ? 'bg-white animate-ping' : 'bg-emerald-400'
                  }`}
              />
            ) : (
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFC220]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
