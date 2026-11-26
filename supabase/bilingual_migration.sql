-- ==============================================================================
-- AISLEXA BILINGUAL (EN / AR) SCHEMA MIGRATION & BACKFILL
-- ==============================================================================

-- 1. Products: Add bilingual columns & backfill from existing columns
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS title_en TEXT,
  ADD COLUMN IF NOT EXISTS title_ar TEXT,
  ADD COLUMN IF NOT EXISTS description_en TEXT,
  ADD COLUMN IF NOT EXISTS description_ar TEXT,
  ADD COLUMN IF NOT EXISTS category_en TEXT,
  ADD COLUMN IF NOT EXISTS category_ar TEXT;

UPDATE public.products
SET
  title_en = COALESCE(title_en, name),
  description_en = COALESCE(description_en, description),
  category_en = COALESCE(category_en, category)
WHERE title_en IS NULL OR description_en IS NULL OR category_en IS NULL;

-- 2. Orders: Keep machine-readable status & IDs language-agnostic, add bilingual text columns
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS origin_en TEXT DEFAULT 'Aislexa Central Depot',
  ADD COLUMN IF NOT EXISTS origin_ar TEXT DEFAULT 'مستودع أيسليكسا المركزي',
  ADD COLUMN IF NOT EXISTS destination_en TEXT,
  ADD COLUMN IF NOT EXISTS destination_ar TEXT,
  ADD COLUMN IF NOT EXISTS status_note_en TEXT,
  ADD COLUMN IF NOT EXISTS status_note_ar TEXT;

UPDATE public.orders
SET
  destination_en = COALESCE(destination_en, delivery_city),
  destination_ar = COALESCE(destination_ar, CASE
    WHEN delivery_city ILIKE '%austin%' THEN 'أوستن، تكساس'
    WHEN delivery_city ILIKE '%san francisco%' THEN 'سان فرانسيسكو، كاليفورنيا'
    WHEN delivery_city ILIKE '%chicago%' THEN 'شيكاغو، إلينوي'
    WHEN delivery_city ILIKE '%khobar%' THEN 'نيويورك، نيويورك'
    ELSE delivery_city
  END)
WHERE destination_en IS NULL OR destination_ar IS NULL;

-- 3. Shipment Events: Bilingual checkpoints
ALTER TABLE public.shipment_events
  ADD COLUMN IF NOT EXISTS status_label_en TEXT,
  ADD COLUMN IF NOT EXISTS status_label_ar TEXT,
  ADD COLUMN IF NOT EXISTS location_en TEXT,
  ADD COLUMN IF NOT EXISTS location_ar TEXT,
  ADD COLUMN IF NOT EXISTS note_en TEXT,
  ADD COLUMN IF NOT EXISTS note_ar TEXT;

UPDATE public.shipment_events
SET
  status_label_en = COALESCE(status_label_en, status_label),
  location_en = COALESCE(location_en, location),
  note_en = COALESCE(note_en, note)
WHERE status_label_en IS NULL OR location_en IS NULL;

-- 4. Backfill Arabic catalog titles, categories & descriptions for all 12 products
UPDATE public.products SET
  title_ar = 'قميص جورج رجالي كتان بقصة مريحة',
  category_ar = 'الملابس والأزياء',
  description_ar = 'قميص عملي من مزيج الكتان والقطن بجيوب صدر مزدوجة وأزرار متينة، مثالي للارتداء اليومي الخفيف.'
WHERE id = 'overshirt-01';

UPDATE public.products SET
  title_ar = 'بنطلون تشينو رجالي مرن بقصة رياضية',
  category_ar = 'الملابس والأزياء',
  description_ar = 'بنطلون قطني مرن عالي الكثافة بخصر مريح وقصة عصرية مناسبة للعمل والحركة.'
WHERE id = 'chino-02';

UPDATE public.products SET
  title_ar = 'بليزر نسائي كلاسيكي مزدوج الصدر',
  category_ar = 'الملابس والأزياء',
  description_ar = 'بليزر أنيق بقصة مفصلة وياقة مدببة وأزرار كلاسيكية مع بطانة داخلية ناعمة.'
WHERE id = 'blazer-03';

UPDATE public.products SET
  title_ar = 'فستان ميدي قطني نسائي بطبقات أنيقة',
  category_ar = 'الملابس والأزياء',
  description_ar = 'فستان قطني مسامي بأكمام منفوشة وتصميم طبقات متدرجة مع حزام خصر قابل للإزالة.'
WHERE id = 'dress-04';

UPDATE public.products SET
  title_ar = 'كنزة رجالية محبوكة من مزيج صوف الميرينو',
  category_ar = 'الملابس والأزياء',
  description_ar = 'كنزة ناعمة بحياكة دقيقة توفر توازناً حرارياً مريحاً وإطلالة مرتبة.'
WHERE id = 'sweater-05';

UPDATE public.products SET
  title_ar = 'معطف ترنش نسائي مقاوم للماء بحزام خصر',
  category_ar = 'الملابس والأزياء',
  description_ar = 'معطف كلاسيكي مقاوم للماء بطبقة حماية خارجية وحزام خصر قابل للتعديل.'
WHERE id = 'trench-06';

UPDATE public.products SET
  title_ar = 'حذاء رياضي رجالي للمشي والجري ببطانة مريحة',
  category_ar = 'الأحذية',
  description_ar = 'حذاء شبكي مسامي بنعل داخلي من الفوم المرن لامتصاص الصدمات وثبات عالٍ.'
WHERE id = 'sneakers-07';

UPDATE public.products SET
  title_ar = 'حذاء تشيلسي جلدي رجالي مقاوم للماء',
  category_ar = 'الأحذية',
  description_ar = 'حذاء جلدي متين معالج ضد الماء بجوانب مطاطية ونعل خارجي مانع للانزلاق.'
WHERE id = 'boots-08';

UPDATE public.products SET
  title_ar = 'ساعة كرونوغراف أنالوج تعمل بالطاقة الشمسية',
  category_ar = 'الإلكترونيات',
  description_ar = 'ساعة كوارتز تعمل بالشحن الشمسي مع زجاج مقاوم للخدش ومقاومة للماء حتى 100 متر.'
WHERE id = 'watch-09';

UPDATE public.products SET
  title_ar = 'سماعات بلوتوث لاسلكية بعزل الضوضاء النشط',
  category_ar = 'الإلكترونيات',
  description_ar = 'سماعات لاسلكية بعزل ضوضاء هجين وصوت نقي مع علبة شحن توفر حتى 32 ساعة تشغيل.'
WHERE id = 'audio-10';

UPDATE public.products SET
  title_ar = 'بطانية تبريد حسية موزونة 15 رطل من المايكروفايبر',
  category_ar = 'المنزل والمطبخ',
  description_ar = 'بطانية موزونة بتوزيع متساوٍ وقماش مايكروفايبر بارد ومسامي لراحة النوم.'
WHERE id = 'blanket-11';

UPDATE public.products SET
  title_ar = 'طقم 4 أكواب سيراميك مصنوعة يدوياً',
  category_ar = 'المنزل والمطبخ',
  description_ar = 'طقم أكواب سيراميك بتصميم حرفي ومقبض مريح، آمن للاستخدام في المايكرويف وغسالة الأطباق.'
WHERE id = 'mug-12';
