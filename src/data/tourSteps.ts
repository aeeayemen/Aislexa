export interface TourStep {
  id: string;
  selector: string;
  placement?: 'bottom' | 'top' | 'left' | 'right';
  title: {
    en: string;
    ar: string;
  };
  description: {
    en: string;
    ar: string;
  };
}

export const AISLEXA_TOUR_STEPS: TourStep[] = [
  {
    id: 'hero-actions',
    selector: '[data-tour="hero-actions"]',
    placement: 'bottom',
    title: {
      en: 'Quick Commerce Actions',
      ar: 'إجراءات التسوق السريعة',
    },
    description: {
      en: 'Start with one-click retail tasks: filter verified US inventory, check live ShipVex shipping rates, or review store policies.',
      ar: 'ابدأ بمهام تسوق سريعة بضغطة واحدة: تصفية المخزون، حساب أسعار الشحن المباشرة عبر ShipVex، أو مراجعة سياسات المتجر.',
    },
  },
  {
    id: 'search-bar',
    selector: '[data-tour="search-bar"]',
    placement: 'bottom',
    title: {
      en: 'Bilingual Catalog Search',
      ar: 'البحث ثنائي اللغة في الكتالوج',
    },
    description: {
      en: 'Search products in English or Arabic by name, category, or SKU—results update live from the Supabase product database.',
      ar: 'ابحث عن المنتجات بالعربية أو الإنجليزية بالاسم أو القسم؛ تتحدث النتائج مباشرة من قاعدة بيانات المنتجات.',
    },
  },
  {
    id: 'concierge-trigger',
    selector: '[data-tour="concierge-trigger"]',
    placement: 'bottom',
    title: {
      en: 'Shopping Concierge',
      ar: 'مساعد التسوق الذكي',
    },
    description: {
      en: 'Open the Order Desk to filter products, add items to your cart with confirmation guards, and coordinate ShipVex shipping quotes.',
      ar: 'افتح مكتب التسوق لتصفية المنتجات، إضافتها للسلة بعد تأكيدك، وتنسيق عروض الشحن مع شبكة ShipVex.',
    },
  },
  {
    id: 'orders-tracking',
    selector: '[data-tour="orders-tracking"]',
    placement: 'bottom',
    title: {
      en: 'My Orders & Live Tracking',
      ar: 'طلباتي والتتبع المباشر',
    },
    description: {
      en: 'View placed orders and pull real-time carrier milestones and GPS checkpoints directly from ShipVex.',
      ar: 'استعرض طلباتك وتابع مراحل الشحن ونقاط التفتيش الحية مباشرة من قاعدة بيانات ShipVex.',
    },
  },
  {
    id: 'lang-account',
    selector: '[data-tour="lang-account"]',
    placement: 'bottom',
    title: {
      en: 'Language Switcher & Account',
      ar: 'تبديل اللغة وإدارة الحساب',
    },
    description: {
      en: 'Switch seamlessly between English (LTR) and Arabic (RTL) anytime, or sign in to unlock cart, checkout, and order tracking.',
      ar: 'بدّل بسلاسة بين العربية (RTL) والإنجليزية (LTR) في أي وقت، أو سجّل الدخول لإدارة السلة وإتمام الطلبات.',
    },
  },
];
