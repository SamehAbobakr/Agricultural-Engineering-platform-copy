-- =====================================================================
-- صفحة «الفرص والتدريب»: جدول opportunities + RLS
--
-- أين يُنفَّذ؟  Supabase → SQL Editor → الصق الملف كاملًا → Run
-- (آمن لإعادة التشغيل، لا يحذف بيانات موجودة).
-- المتطلب السابق: database/admin/001_admin_setup.sql (يوفّر الدالة public.is_admin()).
--
-- كيف يعمل؟
--   * المسؤول يضيف الفرصة من لوحة الإدارة ← «الفرص والتدريب».
--   * الصفحة العامة تعرض الفرص المنشورة فقط؛ الفرصة تُخفى من القائمة الرئيسية
--     بعد مرور آخر موعد للتقديم (تظل ظاهرة لمن يفعّل «إظهار الفرص المنتهية»).
--   * القراءة العامة للمنشور فقط (is_published)، والكتابة للمسؤول فقط (is_admin()).
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.opportunities (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title         TEXT        NOT NULL,
    organization  TEXT        NOT NULL,
    kind          TEXT        NOT NULL,
    description   TEXT,
    deadline      DATE        NOT NULL,
    apply_url     TEXT        NOT NULL,
    source_url    TEXT,
    is_published  BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT opportunities_title_len  CHECK (CHAR_LENGTH(BTRIM(title)) BETWEEN 1 AND 150),
    CONSTRAINT opportunities_org_len    CHECK (CHAR_LENGTH(BTRIM(organization)) BETWEEN 1 AND 100),
    CONSTRAINT opportunities_kind_valid CHECK (kind IN ('تدريب', 'منحة', 'مسابقة', 'وظيفة', 'ورشة')),
    CONSTRAINT opportunities_desc_len   CHECK (description IS NULL OR CHAR_LENGTH(description) <= 600),
    CONSTRAINT opportunities_apply_url  CHECK (apply_url ~* '^https?://' AND CHAR_LENGTH(apply_url) <= 2000),
    CONSTRAINT opportunities_source_url CHECK (source_url IS NULL OR (source_url ~* '^https?://' AND CHAR_LENGTH(source_url) <= 2000))
);

COMMENT ON TABLE public.opportunities IS
    'الفرص والتدريب والمنح والمسابقات والوظائف. القراءة العامة للمنشور فقط، والكتابة للمسؤول (is_admin()).';

CREATE INDEX IF NOT EXISTS opportunities_published_deadline_idx
    ON public.opportunities (deadline) WHERE is_published;

CREATE OR REPLACE FUNCTION public.opportunities_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS opportunities_touch ON public.opportunities;
CREATE TRIGGER opportunities_touch
    BEFORE UPDATE ON public.opportunities
    FOR EACH ROW EXECUTE FUNCTION public.opportunities_touch();

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "opportunities_public_read" ON public.opportunities;
CREATE POLICY "opportunities_public_read"
    ON public.opportunities FOR SELECT TO anon, authenticated
    USING (is_published);

DROP POLICY IF EXISTS "admin_all" ON public.opportunities;
CREATE POLICY "admin_all"
    ON public.opportunities FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

REVOKE ALL ON TABLE public.opportunities FROM anon, authenticated;
GRANT SELECT ON TABLE public.opportunities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.opportunities TO authenticated;

COMMIT;

-- للتحقق بعد التشغيل (اختياري):
--   SELECT policyname, roles, cmd FROM pg_policies WHERE tablename = 'opportunities';
