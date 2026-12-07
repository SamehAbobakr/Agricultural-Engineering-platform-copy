-- =====================================================================
-- العدّاد التنازلي للامتحانات: جدول exam_countdown + RLS
--
-- أين يُنفَّذ؟  Supabase → SQL Editor → الصق الملف كاملًا → Run (آمن لإعادة التشغيل، لا يحذف بيانات).
-- المتطلب السابق: database/admin/001_admin_setup.sql (يوفّر الدالة public.is_admin()).
--
-- كيف يعمل؟
--   * المسؤول يضيف امتحانًا (العنوان + التاريخ) من لوحة الإدارة ← «العدّاد التنازلي للامتحانات».
--   * الصفحة الرئيسية تعرض أقرب امتحان قادم (نشط وتاريخه اليوم أو بعده) فقط.
--   * إذا لم يوجد امتحان قادم لا يظهر الكارت إطلاقًا.
--   * القراءة العامة للصفوف النشطة فقط، والكتابة للمسؤول (is_admin()).
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.exam_countdown (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title       TEXT        NOT NULL,
    exam_date   DATE        NOT NULL,
    is_active   BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT exam_countdown_title_len CHECK (CHAR_LENGTH(BTRIM(title)) BETWEEN 1 AND 100)
);

COMMENT ON TABLE public.exam_countdown IS
    'مواعيد الامتحانات للعدّاد التنازلي في الصفحة الرئيسية. القراءة العامة للنشط فقط، والكتابة للمسؤول (is_admin()).';

-- استعلام الصفحة الرئيسية: نشط + أقرب تاريخ قادم
CREATE INDEX IF NOT EXISTS exam_countdown_active_date_idx
    ON public.exam_countdown (exam_date) WHERE is_active;

CREATE OR REPLACE FUNCTION public.exam_countdown_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS exam_countdown_touch ON public.exam_countdown;
CREATE TRIGGER exam_countdown_touch
    BEFORE UPDATE ON public.exam_countdown
    FOR EACH ROW EXECUTE FUNCTION public.exam_countdown_touch();

ALTER TABLE public.exam_countdown ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exam_countdown_public_read" ON public.exam_countdown;
CREATE POLICY "exam_countdown_public_read"
    ON public.exam_countdown FOR SELECT TO anon, authenticated
    USING (is_active);

DROP POLICY IF EXISTS "admin_all" ON public.exam_countdown;
CREATE POLICY "admin_all"
    ON public.exam_countdown FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

REVOKE ALL ON TABLE public.exam_countdown FROM anon, authenticated;
GRANT SELECT ON TABLE public.exam_countdown TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.exam_countdown TO authenticated;

COMMIT;

-- للتحقق بعد التشغيل (اختياري):
--   SELECT policyname, roles, cmd FROM pg_policies WHERE tablename = 'exam_countdown';
-- لإضافة امتحان تجريبي من هنا بدل لوحة الإدارة:
--   INSERT INTO public.exam_countdown (title, exam_date) VALUES ('امتحانات نهاية الفصل', CURRENT_DATE + 30);
