import React from 'react';
import type { ProductCategory } from '../data/catalog';
import { useLanguage, translateCategory } from '../context/LanguageContext';

interface Props {
  onAskCopilotQuickPrompt: (prompt: string) => void;
  onCategorySelect?: (cat: ProductCategory) => void;
  selectedCategory?: ProductCategory;
  isAuthenticated?: boolean;
}

export const HeroBanner: React.FC<Props> = ({
  onCategorySelect,
  onAskCopilotQuickPrompt,
  selectedCategory,
  isAuthenticated = false,
}) => {
  const { t, lang } = useLanguage();
  const quickCategories: Array<{ label: string; cat: ProductCategory }> = [
    { label: translateCategory('All Items', lang), cat: 'All' },
    { label: translateCategory("Men's Apparel", lang), cat: "Men's Apparel" },
    { label: translateCategory("Women's Apparel", lang), cat: "Women's Apparel" },
    { label: translateCategory('Footwear', lang), cat: 'Footwear' },
    { label: translateCategory('Accessories', lang), cat: 'Accessories' },
    { label: translateCategory('Home Essentials', lang), cat: 'Home Essentials' },
  ];

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0071DC] via-[#004F9A] to-[#003B75] border border-[#004F9A] shadow-2xl mb-8">
      {/* Decorative Glow Elements */}
      <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 -mb-12 w-72 h-72 bg-[#FFC220]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative px-6 py-8 sm:px-10 sm:py-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        {/* Main Banner Text & Headlines */}
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFC220]/20 border border-[#FFC220]/40 text-[#FFC220] text-xs font-semibold">
            <i className="fa-solid fa-bolt text-[#FFC220] text-xs" />
            <span>{t.heroBadge}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
            {t.heroTitle1} <br className="hidden sm:inline" />
            <span className="text-[#FFC220]">{t.heroTitle2}</span>
          </h1>

          <p className="text-xs sm:text-sm text-white/80 leading-relaxed font-sans">
            {t.heroSubtitle}
          </p>

          {/* Trust Guarantees */}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-white/70">
            <span className="flex items-center gap-1.5 text-white/90">
              <i className="fa-solid fa-truck-fast text-[#FFC220] text-xs" />
              {t.heroGuarantee3}
            </span>
            <span className="flex items-center gap-1.5 text-white/90">
              <i className="fa-solid fa-shield-halved text-emerald-300 text-xs" />
              {t.heroGuarantee2}
            </span>
            <span className="flex items-center gap-1.5 text-white/90">
              <i className="fa-solid fa-wand-magic-sparkles text-[#FFC220] text-xs" />
              {t.heroGuarantee1}
            </span>
          </div>
        </div>

        {/* Quick Copilot Prompts Card */}
        <div
          data-tour="hero-actions"
          className="w-full lg:w-80 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4.5 space-y-3 shrink-0 shadow-xl"
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/20">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <i className="fa-solid fa-wand-magic-sparkles text-[#FFC220] text-xs" />
              {t.heroQuickTitle}
            </span>
            <span className="text-[10px] font-semibold bg-[#FFC220]/20 text-[#FFC220] px-1.5 py-0.5 rounded border border-[#FFC220]/40">
              {t.heroQuickLive}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <button
              onClick={() => onAskCopilotQuickPrompt('Find me a breathable linen overshirt in size M under $50 and add it to my cart.')}
              className="w-full text-start p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 hover:border-[#FFC220]/50 text-white/90 hover:text-white transition-all cursor-pointer flex items-center justify-between group"
              title={isAuthenticated ? t.conciergeBtn : t.signInRequired}
            >
              <span className="truncate pe-2 font-sans">
                <i className={`fa-solid ${isAuthenticated ? 'fa-magnifying-glass' : 'fa-lock text-[#FFC220]'} me-1.5 text-[10px]`} />
                {t.heroQuick1}
              </span>
              <i className={`fa-solid ${lang === 'ar' ? 'fa-arrow-left' : 'fa-arrow-right'} text-[10px] text-white/40 group-hover:text-[#FFC220] transition-transform`} />
            </button>

            <button
              onClick={() => onAskCopilotQuickPrompt('Estimate express delivery time and carrier rates for my cart via ShipVex partner network.')}
              className="w-full text-start p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 hover:border-[#FFC220]/50 text-white/90 hover:text-white transition-all cursor-pointer flex items-center justify-between group"
              title={isAuthenticated ? t.conciergeBtn : t.signInRequired}
            >
              <span className="truncate pe-2 font-sans">
                <i className={`fa-solid ${isAuthenticated ? 'fa-truck-fast' : 'fa-lock text-[#FFC220]'} me-1.5 text-[10px]`} />
                {t.heroQuick2}
              </span>
              <i className={`fa-solid ${lang === 'ar' ? 'fa-arrow-left' : 'fa-arrow-right'} text-[10px] text-white/40 group-hover:text-[#FFC220] transition-transform`} />
            </button>

            <button
              onClick={() => onAskCopilotQuickPrompt('What is the Aislexa 30-day return policy and quality guarantee?')}
              className="w-full text-start p-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 hover:border-[#FFC220]/50 text-white/90 hover:text-white transition-all cursor-pointer flex items-center justify-between group"
              title={isAuthenticated ? t.conciergeBtn : t.signInRequired}
            >
              <span className="truncate pe-2 font-sans">
                <i className={`fa-solid ${isAuthenticated ? 'fa-rotate' : 'fa-lock text-[#FFC220]'} me-1.5 text-[10px]`} />
                {t.heroQuick3}
              </span>
              <i className={`fa-solid ${lang === 'ar' ? 'fa-arrow-left' : 'fa-arrow-right'} text-[10px] text-white/40 group-hover:text-[#FFC220] transition-transform`} />
            </button>
          </div>
        </div>
      </div>

      {/* Category Pills Strip */}
      <div className="bg-[#003B75] px-6 py-3 border-t border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="text-xs text-white/60 shrink-0 pe-1 flex items-center gap-1">
          <i className="fa-solid fa-bag-shopping text-[#FFC220] text-[10px]" />
          {t.heroFilterLabel}
        </span>
        {quickCategories.map((item) => (
          <button
            key={item.cat}
            onClick={() => onCategorySelect?.(item.cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer ${
              selectedCategory === item.cat
                ? 'bg-[#FFC220] text-slate-900 font-bold shadow-md'
                : 'bg-white/10 hover:bg-white/20 text-white/80 border border-white/10 hover:border-white/30'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
};
