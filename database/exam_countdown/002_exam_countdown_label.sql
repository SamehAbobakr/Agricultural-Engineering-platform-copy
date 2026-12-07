-- =====================================================================
-- العدّاد التنازلي: إضافة «النص العلوي» القابل للتغيير لكل موعد
--
-- أين يُنفَّذ؟  Supabase → SQL Editor → الصق الملف كاملًا → Run (آمن لإعادة التشغيل).
-- المتطلب السابق: 001_exam_countdown.sql
--
-- مثال: label = 'متبقٍّ على رمضان' و title = 'شهر رمضان المبارك'.
-- إذا تُرك label فارغًا يظهر النص الافتراضي «متبقٍّ على الامتحان».
-- =====================================================================
BEGIN;

ALTER TABLE public.exam_countdown
    ADD COLUMN IF NOT EXISTS label TEXT;

ALTER TABLE public.exam_countdown
    DROP CONSTRAINT IF EXISTS exam_countdown_label_len;
ALTER TABLE public.exam_countdown
    ADD CONSTRAINT exam_countdown_label_len
    CHECK (label IS NULL OR CHAR_LENGTH(BTRIM(label)) BETWEEN 1 AND 60);

COMMIT;
