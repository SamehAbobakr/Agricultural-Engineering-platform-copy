/**
 * opportunities.js — إدارة «الفرص والتدريب» (جدول opportunities)
 *
 * الصفحة العامة تعرض المنشور فقط وتخفي الفرصة بعد آخر موعد تلقائيًا؛ لا حاجة لحذفها.
 * الإعداد: database/opportunities/001_opportunities.sql
 * الحماية الحقيقية: RLS (admin_all) وليس إخفاء الأزرار.
 */
(function () {
    'use strict';

    var html = window.AdminDom.html;
    var KINDS = ['تدريب', 'منحة', 'مسابقة', 'وظيفة', 'ورشة'];

    function todayStr() {
        var d = new Date();
        var p = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    window.AdminCrud.define('opportunities', {
        table: 'opportunities',
        title: 'الفرص والتدريب', singular: 'فرصة',
        hint: 'أضف الفرصة مع رابط التقديم الرسمي ورابط المصدر. تظهر في صفحة «الفرص والتدريب» وتختفي من القائمة الرئيسية تلقائيًا بعد آخر موعد (وتبقى هنا بعلامة «منتهية»). راجع صحة الإعلان قبل النشر.',
        order: { column: 'deadline', ascending: true },
        searchColumns: ['title', 'organization'],
        filters: [ { key: 'kind', label: 'النوع', options: KINDS } ],
        columns: [
            { key: 'title', label: 'الفرصة', max: 50 },
            { key: 'kind', label: 'النوع' },
            { key: 'organization', label: 'الجهة', max: 30 },
            { key: 'deadline', label: 'آخر موعد', render: function (r) { return html`<span dir="ltr">${r.deadline || '—'}</span>`; } },
            {
                key: 'is_published', label: 'الحالة',
                render: function (r) {
                    if (r.deadline && r.deadline < todayStr()) return html`<span class="adm-badge">منتهية</span>`;
                    return r.is_published
                        ? html`<span class="adm-badge adm-badge--ok">منشورة</span>`
                        : html`<span class="adm-badge">مسودة</span>`;
                }
            }
        ],
        fields: [
            { key: 'title', label: 'عنوان الفرصة', type: 'text', required: true, maxLength: 150, full: true, placeholder: 'مثال: تدريب صيفي في نظم الري الحديث' },
            { key: 'kind', label: 'النوع', type: 'select', required: true, options: KINDS.map(function (k) { return [k, k]; }) },
            { key: 'organization', label: 'الجهة المعلنة', type: 'text', required: true, maxLength: 100 },
            { key: 'deadline', label: 'آخر موعد للتقديم', type: 'date', required: true },
            { key: 'apply_url', label: 'رابط التقديم', type: 'url', required: true, maxLength: 2000, full: true, placeholder: 'https://' },
            { key: 'source_url', label: 'رابط المصدر (إعلان الجهة)', type: 'url', maxLength: 2000, full: true, placeholder: 'https://' },
            { key: 'description', label: 'وصف مختصر', type: 'textarea', maxLength: 600, rows: 4, full: true },
            { key: 'is_published', label: 'الحالة', type: 'checkbox', checkLabel: 'منشورة — تظهر للطلاب' }
        ],
        defaults: { is_published: true },
        rowLabel: function (r) { return r.title; }
    });
})();
