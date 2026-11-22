-- =====================================================================
-- الأسئلة الشائعة: جدول faqs + RLS + صلاحيات + نقل الأسئلة الحالية   (v3)
--
-- أين يُنفَّذ؟  Supabase → SQL Editor → الصق الملف كاملًا → Run.
--   * نفّذه على Staging أولًا ثم Production.
-- المتطلب السابق: database/admin/001_admin_setup.sql (يوفّر الدالة public.is_admin()).
--
-- إعادة التشغيل (idempotent):
--   * الأسئلة الأربعة تُدرج مرة واحدة فقط: في اللحظة التي يُنشأ فيها الجدول لأول مرة.
--   * إن كان الجدول موجودًا فلا يُدرج السكربت أي صف أبدًا، حتى لو كان الجدول فارغًا
--     (أي أن حذف الأدمن لكل الأسئلة أو بعضها لا يتراجع عنه إعادة التشغيل).
--   * بقية الأوامر (فهرس، trigger، سياسات، صلاحيات) تُعاد كتابتها بنفس القيم دون أثر جانبي.
--
-- الأمان (طبقتان):
--   (1) GRANT: تُسحب كل الصلاحيات أولًا من PUBLIC ومن anon وauthenticated، ثم:
--       الزائر SELECT فقط. المسجّل SELECT/INSERT/UPDATE/DELETE (لا TRUNCATE ولا REFERENCES ولا TRIGGER).
--   (2) RLS مفعّل، وبلا أي سياسة كتابة سوى admin_all المشروطة بـ public.is_admin():
--         INSERT  ← يلزمه WITH CHECK: السياسة الوحيدة المنطبقة admin_all → غير الأدمن يُرفض.
--         UPDATE  ← يلزمه USING و WITH CHECK: admin_all فقط            → غير الأدمن لا يرى صفًا للتحديث.
--         DELETE  ← يلزمه USING: admin_all فقط                          → غير الأدمن لا يحذف شيئًا.
--         SELECT  ← faqs_public_read (is_active) أو admin_all (الأدمن يرى الكل).
--       faqs_public_read مقصورة على FOR SELECT، فلا تفتح أي كتابة.
--   ملاحظة: مالك الجدول (postgres / SQL Editor) و service_role يتجاوزان RLS بطبيعة Supabase؛
--           هذا هو المسار الإداري الوحيد خارج is_admin() ولا يصل إليه المتصفح.
--
-- نص السؤال والإجابة نص عادي (لا HTML). الواجهة تعرضه بـ textContent، والروابط داخل الإجابة
-- بصيغة [النص](https://...) تُحوَّل إلى <a> بعد التحقق من http/https.
-- لا يمسّ هذا الملف أي جدول أو سياسة أو دالة موجودة.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1) الجدول + الإدراج الأولي (داخل كتلة واحدة: يعمل فقط إذا لم يكن الجدول موجودًا)
-- ---------------------------------------------------------------------
DO $faqs_create$
BEGIN
    IF to_regclass('public.faqs') IS NULL THEN

        CREATE TABLE public.faqs (
            id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
            question    TEXT        NOT NULL,
            answer      TEXT        NOT NULL,
            sort_order  INTEGER     NOT NULL DEFAULT 0,
            is_active   BOOLEAN     NOT NULL DEFAULT TRUE,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

            CONSTRAINT faqs_question_len CHECK (CHAR_LENGTH(BTRIM(question)) BETWEEN 1 AND 300),
            CONSTRAINT faqs_answer_len   CHECK (CHAR_LENGTH(BTRIM(answer))   BETWEEN 1 AND 3000)
        );

        -- نقل الأسئلة الحالية كما هي في الصفحة (نفس النصوص ونفس الترتيب).
        -- sort_order بفواصل (10, 20, ...) ليسهل إدراج سؤال بين سؤالين لاحقًا.
        -- الرابط في السؤال الرابع بصيغة [واتساب](https://...) والنص المعروض يبقى «واتساب».
        INSERT INTO public.faqs (question, answer, sort_order, is_active) VALUES
            ('هل المنصة مجانية؟',
             'نعم، المنصة مجانية لمقررات ومحاضرات وملفات كلية الهندسة الزراعية، وتهدف إلى جعل المحتوى الدراسي في متناول كل الطلاب.',
             10, TRUE),
            ('ماذا أجد داخل المنصة؟',
             'مقررات وملفات مرتبة حسب الفرقة والقسم والترم، وغرف ومهام تعليمية بنقاط، ولوحة للطالب، وأعضاء هيئة التدريس، ومجتمع للطلاب والخريجين، ومشاريع التخرج، وأدوات مساعدة.',
             20, TRUE),
            ('هل أحتاج إلى تسجيل الدخول؟',
             'تصفّح الغرف والمهام متاح للجميع. يلزم تسجيل الدخول فقط لحفظ تقدّمك وجمع النقاط ومتابعتها لاحقًا من لوحة الطالب.',
             30, TRUE),
            ('كيف أتواصل معكم أو أقترح إضافة؟',
             'يمكنك مراسلتنا مباشرة عبر [واتساب](https://wa.me/201551743249)، أو من زر الدعم داخل المنصة.',
             40, TRUE);

    END IF;
END
$faqs_create$;

COMMENT ON TABLE public.faqs IS
    'الأسئلة الشائعة في الصفحة الرئيسية. القراءة العامة للنشط فقط، والكتابة للمسؤول (is_admin()).';

-- فهرس لاستعلام الواجهة: WHERE is_active ORDER BY sort_order
CREATE INDEX IF NOT EXISTS faqs_active_order_idx ON public.faqs (is_active, sort_order);

-- ---------------------------------------------------------------------
-- 2) تحديث updated_at تلقائيًا (دالة خاصة بهذا الجدول، لا تلمس دوال الجداول الأخرى)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.faqs_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS faqs_set_updated_at ON public.faqs;
CREATE TRIGGER faqs_set_updated_at
    BEFORE UPDATE ON public.faqs
    FOR EACH ROW EXECUTE FUNCTION public.faqs_set_updated_at();

-- ---------------------------------------------------------------------
-- 3) RLS: قراءة عامة للنشط فقط، وكل شيء آخر للمسؤول
-- ---------------------------------------------------------------------
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "faqs_public_read" ON public.faqs;
CREATE POLICY "faqs_public_read"
    ON public.faqs FOR SELECT TO anon, authenticated
    USING (is_active);

DROP POLICY IF EXISTS "admin_all" ON public.faqs;
CREATE POLICY "admin_all"
    ON public.faqs FOR ALL TO authenticated
    USING ((SELECT public.is_admin()))
    WITH CHECK ((SELECT public.is_admin()));

-- ---------------------------------------------------------------------
-- 4) الصلاحيات (طبقة ثانية فوق RLS)
-- ---------------------------------------------------------------------
REVOKE ALL ON TABLE public.faqs FROM PUBLIC;
REVOKE ALL ON TABLE public.faqs FROM anon, authenticated;
GRANT SELECT ON TABLE public.faqs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.faqs TO authenticated;

COMMIT;

-- =====================================================================
-- للتحقق بعد التشغيل (اختياري)
-- =====================================================================
--   SELECT policyname, roles, cmd, qual, with_check FROM pg_policies WHERE tablename = 'faqs';
--     → faqs_public_read {anon,authenticated} SELECT  qual = is_active
--     → admin_all        {authenticated}      ALL     qual/with_check = (SELECT is_admin())
--   SELECT rowsecurity FROM pg_tables WHERE tablename = 'faqs';             → true
--   SELECT grantee, privilege_type FROM information_schema.role_table_grants
--    WHERE table_name = 'faqs' AND grantee IN ('anon','authenticated') ORDER BY 1, 2;
--     → anon: SELECT   |   authenticated: DELETE, INSERT, SELECT, UPDATE
--   SELECT relacl FROM pg_class WHERE oid = 'public.faqs'::regclass;
--     → لا يوجد مدخل يبدأ بعلامة "=" مباشرة (المدخل بلا اسم مستلم يعني صلاحية PUBLIC)؛ المتوقع: anon=r/... و authenticated=arwd/... وservice_role وpostgres
--   SELECT sort_order, question FROM public.faqs ORDER BY sort_order;       → 4 صفوف (أول تشغيل)
--
-- اختبار الأدوار (كل كتلة داخل معاملة تُلغى؛ لا تترك أثرًا). ضع بدل UUID_* معرّفات حقيقية.
--
--  (أ) زائر (anon): يرى النشط فقط، ولا يكتب:
--   BEGIN; SET LOCAL ROLE anon;
--     SELECT count(*) FROM public.faqs;                                     -- عدد النشطة فقط
--     INSERT INTO public.faqs (question, answer) VALUES ('x','y');          -- ERROR: permission denied
--   ROLLBACK;
--
--  (ب) مسجّل غير أدمن: يرى النشط فقط، وكل كتابة تفشل:
--   BEGIN; SET LOCAL ROLE authenticated;
--     SELECT set_config('request.jwt.claims', '{"sub":"UUID_NON_ADMIN","role":"authenticated"}', true);
--     SELECT count(*) FROM public.faqs;                                     -- النشطة فقط
--     INSERT INTO public.faqs (question, answer) VALUES ('x','y');          -- ERROR: violates row-level security
--     UPDATE public.faqs SET answer = 'x';                                  -- UPDATE 0
--     DELETE FROM public.faqs;                                              -- DELETE 0
--   ROLLBACK;
--
--  (ج) أدمن (بريده في admin_emails ومؤكَّد): يرى الكل ويكتب:
--   BEGIN; SET LOCAL ROLE authenticated;
--     SELECT set_config('request.jwt.claims', '{"sub":"UUID_ADMIN","role":"authenticated"}', true);
--     UPDATE public.faqs SET is_active = FALSE WHERE sort_order = 40;       -- UPDATE 1
--     SELECT count(*) FROM public.faqs;                                     -- الكل بما فيها المخفي
--   ROLLBACK;
--
--  (د) إعادة التشغيل: احذف سؤالًا ثم شغّل الملف مرة ثانية؛ يجب ألا يعود، ولا يزيد العدد.
--
-- =====================================================================
-- للتراجع الكامل (لا يُشغَّل إلا عند الحاجة؛ يحذف الجدول وبياناته):
-- =====================================================================
--   DROP TABLE IF EXISTS public.faqs;
--   DROP FUNCTION IF EXISTS public.faqs_set_updated_at();
