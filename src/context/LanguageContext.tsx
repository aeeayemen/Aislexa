import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppLang = 'en' | 'ar';

const STORAGE_KEY = 'app_lang';

/**
 * Resolves ${field}_${lang} with automatic fallback to the opposite language or base field.
 */
export function pickLang<T extends Record<string, any>>(
  row: T | null | undefined,
  field: string,
  lang: AppLang
): string {
  if (!row) return '';
  const primary = row[`${field}_${lang}`];
  if (typeof primary === 'string' && primary.trim()) return primary;
  const fallbackLang: AppLang = lang === 'ar' ? 'en' : 'ar';
  const secondary = row[`${field}_${fallbackLang}`];
  if (typeof secondary === 'string' && secondary.trim()) return secondary;
  const legacy = row[field] ?? row[field === 'title' ? 'name' : field];
  return typeof legacy === 'string' ? legacy : '';
}

const STATUS_MAP: Record<string, { en: string; ar: string }> = {
  pending: { en: 'Pending', ar: 'قيد الانتظار' },
  confirmed: { en: 'Confirmed', ar: 'تم التأكيد' },
  processing: { en: 'Processing', ar: 'قيد التجهيز' },
  dispatched: { en: 'Dispatched', ar: 'تم الإرسال' },
  in_transit: { en: 'In Transit', ar: 'قيد النقل' },
  'in transit': { en: 'In Transit', ar: 'قيد النقل' },
  out_for_delivery: { en: 'Out for Delivery', ar: 'خرج للتوصيل' },
  'out for delivery': { en: 'Out for Delivery', ar: 'خرج للتوصيل' },
  delivered: { en: 'Delivered', ar: 'تم التسليم' },
  cancelled: { en: 'Cancelled', ar: 'ملغي' },
  active: { en: 'Active', ar: 'نشط' },
  offline: { en: 'Offline', ar: 'غير متصل' },
};

export function translateStatus(status: string | undefined, lang: AppLang): string {
  if (!status) return '';
  const key = status.trim().toLowerCase().replace(/-/g, '_');
  const match = STATUS_MAP[key] || STATUS_MAP[status.trim().toLowerCase()];
  if (match) return match[lang];
  return status;
}

const CATEGORY_MAP: Record<string, { en: string; ar: string }> = {
  'All Departments': { en: 'All Departments', ar: 'جميع الأقسام' },
  'All': { en: 'All Items', ar: 'كل المنتجات' },
  'All Items': { en: 'All Items', ar: 'كل المنتجات' },
  'Clothing & Apparel': { en: 'Clothing & Apparel', ar: 'الملابس والأزياء' },
  "Men's Apparel": { en: "Men's Apparel", ar: 'ملابس رجالية' },
  "Women's Apparel": { en: "Women's Apparel", ar: 'ملابس نسائية' },
  'Footwear': { en: 'Footwear', ar: 'الأحذية' },
  'Electronics': { en: 'Electronics', ar: 'الإلكترونيات' },
  'Accessories': { en: 'Accessories', ar: 'الإكسسوارات' },
  'Home & Kitchen': { en: 'Home & Kitchen', ar: 'المنزل والمطبخ' },
  'Home Essentials': { en: 'Home Essentials', ar: 'مستلزمات المنزل' },
  'Daily Deals': { en: 'Daily Deals', ar: 'العروض اليومية' },
};

export function translateCategory(cat: string, lang: AppLang): string {
  return CATEGORY_MAP[cat]?.[lang] || cat;
}

const BADGE_MAP: Record<string, { en: string; ar: string }> = {
  Rollback: { en: 'Rollback', ar: 'تخفيض' },
  'Best Seller': { en: 'Best Seller', ar: 'الأكثر مبيعاً' },
  Popular: { en: 'Popular', ar: 'رائج' },
  Clearance: { en: 'Clearance', ar: 'تصفية' },
  'Free 2-day delivery': { en: 'Free 2-day delivery', ar: 'توصيل مجاني خلال يومين' },
  'Free pickup today': { en: 'Free pickup today', ar: 'استلام مجاني اليوم' },
};

export function translateBadge(badge: string | undefined, lang: AppLang): string {
  if (!badge) return '';
  return BADGE_MAP[badge]?.[lang] || badge;
}

const TRANSLATIONS = {
  en: {
    brandSub: 'Smart Retail & Logistics',
    departments: 'Departments',
    searchPlaceholder: 'Search products, brands, or SKUs...',
    allDepartments: 'All Departments',
    clothing: 'Clothing & Apparel',
    footwear: 'Footwear',
    electronics: 'Electronics',
    homeKitchen: 'Home & Kitchen',
    dailyDeals: 'Daily Deals',
    reorder: 'Reorder',
    myItems: 'My Items',
    hackathonSpec: 'Operations',
    byokAudit: 'BYOK & Audit',
    myOrders: 'My Orders',
    cart: 'Cart',
    signIn: 'Sign In',
    account: 'Account',
    demoUser: 'Demo',
    signOut: 'Sign Out',
    conciergeBtn: 'Shopping Concierge',
    inspectorBtn: 'Operations Inspector',
    heroBadge: 'Aislexa Smart Retail · Live Carrier Integration (MVP 0.3)',
    heroTitle1: 'Everyday Low Prices',
    heroTitle2: 'Powered by Real-Time Commerce & Logistics.',
    heroSubtitle: 'Shop verified US inventory across apparel, footwear, electronics, and home goods—with live ShipVex carrier rates and end-to-end tracking.',
    heroGuarantee1: 'Zero Key Leakage',
    heroGuarantee2: 'Confirmed Write Actions',
    heroGuarantee3: 'Free 2-day delivery on $35+',
    heroQuickTitle: 'Quick Commerce Actions',
    heroQuickLive: 'Live',
    heroQuick1: '"Find breathable overshirt under $30"',
    heroQuick2: '"Check express rates via ShipVex Peer"',
    heroQuick3: '"What is your 30-day return policy?"',
    heroFilterLabel: 'Filter:',
    allProductsTitle: 'All Products & Deals',
    liveDbBadge: 'Live Supabase DB',
    catalogCacheBadge: 'Catalog Cache',
    itemsOf: 'of',
    itemsLabel: 'items',
    maxPriceLabel: 'Max Price',
    allPrices: 'All Prices',
    under25: 'Under $25',
    under40: 'Under $40',
    under60: 'Under $60',
    sortFeatured: 'Featured / Best Match',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortRating: 'Highest Rated',
    nowPrice: 'Now',
    savePrice: 'Save',
    sizeLabel: 'Size:',
    addToCart: 'Add',
    signInToAdd: 'Sign In',
    inStock: 'In Stock',
    askConcierge: 'Inquire',
    noProductsFound: 'No matching products found',
    noProductsSub: 'Try clearing your search or selecting another department.',
    clearFilters: 'Clear All Filters',
    cartTitle: 'Shopping Cart & Order Desk',
    cartSubtitle: 'Verified ShipVex Carrier Dispatch',
    clear: 'Clear',
    signInToViewCart: 'Sign In to View Your Cart',
    browseOnlyNotice: 'Browse-Only Mode active. Sign in or create an account to add items, manage your cart, and place orders.',
    signInCreateAccount: 'Sign In / Create Account',
    emptyCartTitle: 'Your cart is empty',
    emptyCartSub: 'Browse departments or open the Shopping Concierge to locate items.',
    orderConfirmed: 'Order Confirmed!',
    orderIdLabel: 'Order ID:',
    viewInMyOrders: 'View in My Orders & Track Live',
    carrierHandoff: 'ShipVex Carrier Handoff',
    trackingNumberLabel: 'Tracking Number:',
    copied: 'Copied',
    copy: 'Copy',
    estimatedDeliverySla: 'Estimated Delivery SLA:',
    continueShopping: 'Close & Continue Shopping',
    shippingMethod: 'ShipVex Shipping Tier',
    destinationCity: 'Destination City',
    recipientName: 'Recipient Name',
    streetAddress: 'Street Address',
    phone: 'Phone Number',
    itemsSubtotal: 'Items Subtotal:',
    shippingLabel: 'ShipVex Shipping',
    freeLabel: 'FREE ($0.00)',
    totalAmount: 'Total Amount:',
    placeOrder: 'Place Order',
    dispatchingOrder: 'Dispatching to ShipVex...',
    signInToComplete: 'Sign In to Complete Order',
    slyDataFooter: 'Sly_Data Protected: Zero private credentials shared with peer',
    myOrdersTitle: 'My Orders & Live Tracking',
    myOrdersSubtitle: 'Direct Carrier Telemetry · ShipVex Network',
    seedSampleData: 'Seed Sample Data',
    seeding: 'Seeding...',
    tabAll: 'All',
    tabInTransit: 'In Transit',
    tabDelivered: 'Delivered',
    noOrdersTitle: 'No orders placed yet',
    noOrdersSub: 'Complete an order from your cart or load sample orders to view live carrier milestones.',
    refreshStatus: 'Refresh Status',
    refreshing: 'Syncing...',
    trackOnShipvex: 'Open in ShipVex',
    conciergeTitle: 'Aislexa Shopping Concierge',
    conciergeSubtitle: 'Commerce Operations & Carrier Coordination',
    conciergeWelcome: 'Welcome to Aislexa Order Desk',
    conciergeWelcomeSub: 'Search US inventory, add items to your cart, check ShipVex carrier rates, or track active shipments.',
    conciergePlaceholder: 'Ask about products, sizes, shipping rates, or order status...',
    signInRequired: 'Sign in required to use the Shopping Concierge.',
    syncWarningTitle: 'ShipVex Cloud Sync Warning',
    footerAboutTitle: 'Aislexa Smart Retail',
    footerAboutDesc: 'Enterprise US retail storefront with live ShipVex carrier coordination, compliant with Worldwide Agentic Web MVP Profile 0.3.',
    footerSupportTitle: 'CUSTOMER SERVICE',
    footerSupport1: 'Free 2-Day Shipping on $35+',
    footerSupport2: '30-Day Hassle-Free Returns',
    footerSupport3: '1-Year Quality Assurance Guarantee',
    footerSupport4: 'Open Shopping Concierge',
    footerArchTitle: 'AGENTIC ARCHITECTURE',
    footerArch1: 'In-Browser Multi-Agent Engine',
    footerArch2: 'CORS-Enabled Manifest Discovery',
    footerArch3: 'Human-In-The-Loop Write Guard',
    footerArch4: 'Deny-By-Default Sly_Data Sanitizer',
    footerPeerTitle: 'SHIPPING PARTNER PEER',
    footerPeerDesc: 'Connect external ShipVex Logistics peer network (shipvex-logistics-peer.onrender.com)',
    connectShipvex: 'Connect ShipVex Peer',
    langSwitchLabel: 'عربي',
    step1: 'Packed & Verified',
    step2: 'Carrier Pickup',
    step3: 'In Transit Hub',
    step4: 'Out for Delivery',
    step5: 'Delivered',
  },
  ar: {
    brandSub: 'التجارة الذكية والخدمات اللوجستية',
    departments: 'الأقسام',
    searchPlaceholder: 'ابحث عن المنتجات أو العلامات التجارية...',
    allDepartments: 'جميع الأقسام',
    clothing: 'الملابس والأزياء',
    footwear: 'الأحذية',
    electronics: 'الإلكترونيات',
    homeKitchen: 'المنزل والمطبخ',
    dailyDeals: 'العروض اليومية',
    reorder: 'إعادة الطلب',
    myItems: 'مشترياتي',
    hackathonSpec: 'العمليات',
    byokAudit: 'المفاتيح والتدقيق',
    myOrders: 'طلباتي',
    cart: 'السلة',
    signIn: 'تسجيل الدخول',
    account: 'حسابي',
    demoUser: 'تجريبي',
    signOut: 'تسجيل الخروج',
    conciergeBtn: 'مساعد التسوق',
    inspectorBtn: 'مراقب العمليات',
    heroBadge: 'متجر أيسليكسا الذكي · ربط مباشر مع الناقل (MVP 0.3)',
    heroTitle1: 'أسعار منخفضة يومياً',
    heroTitle2: 'مدعومة بالتنسيق التجاري واللوجستي الفوري.',
    heroSubtitle: 'تسوّق من المخزون الأمريكي المعتمد عبر الملابس والأحذية والإلكترونيات والمنزل—مع أسعار شحن فورية عبر ShipVex وتتبع مباشر.',
    heroGuarantee1: 'حماية تامة للمفاتيح',
    heroGuarantee2: 'تأكيد العمليات قبل التنفيذ',
    heroGuarantee3: 'توصيل مجاني خلال يومين للطلبات فوق $35',
    heroQuickTitle: 'إجراءات تسوق سريعة',
    heroQuickLive: 'مباشر',
    heroQuick1: '"ابحث عن قميص كتان بسعر أقل من $30"',
    heroQuick2: '"احسب أسعار الشحن السريع عبر ShipVex"',
    heroQuick3: '"ما هي سياسة الاسترجاع خلال 30 يوماً؟"',
    heroFilterLabel: 'تصفية:',
    allProductsTitle: 'جميع المنتجات والعروض',
    liveDbBadge: 'قاعدة بيانات مباشرة',
    catalogCacheBadge: 'نسخة الكتالوج',
    itemsOf: 'من أصل',
    itemsLabel: 'منتج',
    maxPriceLabel: 'أقصى سعر',
    allPrices: 'كل الأسعار',
    under25: 'أقل من $25',
    under40: 'أقل من $40',
    under60: 'أقل من $60',
    sortFeatured: 'المميزة / الأكثر تطابقاً',
    sortPriceAsc: 'السعر: من الأقل للأعلى',
    sortPriceDesc: 'السعر: من الأعلى للأقل',
    sortRating: 'الأعلى تقييماً',
    nowPrice: 'الآن',
    savePrice: 'وفّر',
    sizeLabel: 'المقاس:',
    addToCart: 'إضافة',
    signInToAdd: 'دخول للإضافة',
    inStock: 'متوفر',
    askConcierge: 'استفسار',
    noProductsFound: 'لم يتم العثور على منتجات مطابقة',
    noProductsSub: 'جرّب مسح البحث أو اختيار قسم آخر.',
    clearFilters: 'مسح جميع الفلاتر',
    cartTitle: 'سلة التسوق ومكتب الطلبات',
    cartSubtitle: 'إرسال موثق عبر شبكة ShipVex',
    clear: 'إفراغ',
    signInToViewCart: 'سجّل الدخول لعرض سلتك',
    browseOnlyNotice: 'أنت في وضع التصفح فقط. سجّل الدخول أو أنشئ حساباً لإضافة المنتجات وإتمام الطلبات.',
    signInCreateAccount: 'تسجيل الدخول / إنشاء حساب',
    emptyCartTitle: 'سلة التسوق فارغة',
    emptyCartSub: 'تصفح الأقسام أو افتح مساعد التسوق للبحث عن المنتجات.',
    orderConfirmed: 'تم تأكيد الطلب!',
    orderIdLabel: 'رقم الطلب:',
    viewInMyOrders: 'عرض في طلباتي والتتبع المباشر',
    carrierHandoff: 'تسليم الشحنة لشركة ShipVex',
    trackingNumberLabel: 'رقم التتبع:',
    copied: 'تم النسخ',
    copy: 'نسخ',
    estimatedDeliverySla: 'المدة المتوقعة للتوصيل:',
    continueShopping: 'إغلاق ومتابعة التسوق',
    shippingMethod: 'فئة الشحن عبر ShipVex',
    destinationCity: 'مدينة التوصيل',
    recipientName: 'اسم المستلم',
    streetAddress: 'عنوان الشارع',
    phone: 'رقم الهاتف',
    itemsSubtotal: 'المجموع الفرعي:',
    shippingLabel: 'شحن ShipVex',
    freeLabel: 'مجاني ($0.00)',
    totalAmount: 'الإجمالي النهائي:',
    placeOrder: 'تأكيد وإرسال الطلب',
    dispatchingOrder: 'جاري الإرسال إلى ShipVex...',
    signInToComplete: 'سجّل الدخول لإتمام الطلب',
    slyDataFooter: 'محمي عبر Sly_Data: لا يتم مشاركة أي بيانات أو مفاتيح خاصة',
    myOrdersTitle: 'طلباتي والتتبع المباشر',
    myOrdersSubtitle: 'بيانات الناقل المباشرة · شبكة ShipVex',
    seedSampleData: 'تحميل بيانات تجريبية',
    seeding: 'جاري التحميل...',
    tabAll: 'الكل',
    tabInTransit: 'قيد النقل',
    tabDelivered: 'تم التسليم',
    noOrdersTitle: 'لا توجد طلبات مسجلة بعد',
    noOrdersSub: 'أتمم طلباً من السلة أو قم بتحميل بيانات تجريبية لمتابعة مراحل الشحن.',
    refreshStatus: 'تحديث الحالة',
    refreshing: 'جاري التحديث...',
    trackOnShipvex: 'فتح في ShipVex',
    conciergeTitle: 'مكتب التسوق — أيسليكسا',
    conciergeSubtitle: 'عمليات التجارة وتنسيق الشحن',
    conciergeWelcome: 'مرحباً بك في مكتب طلبات أيسليكسا',
    conciergeWelcomeSub: 'ابحث في المخزون، أضف منتجات للسلة، احسب أسعار شحن ShipVex، أو تتبع شحناتك النشطة.',
    conciergePlaceholder: 'اسأل عن المنتجات، المقاسات، أسعار الشحن، أو حالة الطلب...',
    signInRequired: 'يرجى تسجيل الدخول لاستخدام مكتب التسوق.',
    syncWarningTitle: 'تنبيه مزامنة ShipVex السحابية',
    footerAboutTitle: 'متجر أيسليكسا الذكي',
    footerAboutDesc: 'متجر تجزئة أمريكي متكامل مع تنسيق شحن فوري عبر ShipVex، متوافق مع معايير MVP Profile 0.3.',
    footerSupportTitle: 'خدمة العملاء',
    footerSupport1: 'توصيل مجاني خلال يومين فوق $35',
    footerSupport2: 'استرجاع ميسّر خلال 30 يوماً',
    footerSupport3: 'ضمان جودة لمدة سنة كاملة',
    footerSupport4: 'فتح مكتب التسوق',
    footerArchTitle: 'البنية التقنية للوكلاء',
    footerArch1: 'محرك وكلاء متعدد داخل المتصفح',
    footerArch2: 'اكتشاف بيانات عبر CORS',
    footerArch3: 'حماية وتأكيد المستخدم للعمليات',
    footerArch4: 'حماية Sly_Data بالرفض الافتراضي',
    footerPeerTitle: 'شريك الشحن الخارجي',
    footerPeerDesc: 'اتصال مباشر بشبكة ShipVex اللوجستية السحابية',
    connectShipvex: 'فتح شبكة ShipVex',
    langSwitchLabel: 'EN',
    step1: 'تم التجهيز والتغليف',
    step2: 'استلام الناقل',
    step3: 'في مركز الفرز',
    step4: 'خرج للتوصيل',
    step5: 'تم التسليم',
  },
} as const;

export type TranslationKeys = typeof TRANSLATIONS.en;

interface LanguageContextValue {
  lang: AppLang;
  dir: 'ltr' | 'rtl';
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  t: TranslationKeys;
  pick: <T extends Record<string, any>>(row: T | null | undefined, field: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'ar' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = (next: AppLang) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'ar' : 'en'));
  const t = TRANSLATIONS[lang] as unknown as TranslationKeys;
  const pick = <T extends Record<string, any>>(row: T | null | undefined, field: string) =>
    pickLang(row, field, lang);

  return (
    <LanguageContext.Provider value={{ lang, dir: lang === 'ar' ? 'rtl' : 'ltr', setLang, toggleLang, t, pick }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
