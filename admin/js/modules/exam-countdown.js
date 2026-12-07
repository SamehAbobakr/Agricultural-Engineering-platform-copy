/**
 * exam-countdown.js — إدارة العدّاد التنازلي للامتحانات (جدول exam_countdown)
 *
 * الصفحة الرئيسية تعرض أقرب امتحان قادم (نشط) فقط؛ لا حاجة لحذف الامتحانات القديمة، فتختفي تلقائيًا بعد تاريخها.
 * الإعداد: database/exam_countdown/001_exam_countdown.sql
 * الحماية الحقيقية: RLS (admin_all) وليس إخفاء الأزرار.
 */
(function () {
    'use strict';

    var html = window.AdminDom.html;

    window.AdminCrud.define('exam-countdown', {
        table: 'exam_countdown',
        title: 'العدّاد التنازلي للامتحانات', singular: 'امتحان',
        hint: 'يعرض الموقع للطلاب أقرب موعدين قادمين (من النشطة) تحت بعض، ويختفي الكارت تلقائيًا إذا لم يوجد موعد قادم. بعد مرور التاريخ يختفي وحده ويظهر الذي يليه، ولا حاجة لحذفه. النص العلوي اختياري (مثل «متبقٍّ على رمضان»)، وإن تُرك فارغًا يظهر «متبقٍّ على الامتحان».',
        order: { column: 'exam_date', ascending: true },
        searchColumns: ['title'],
        columns: [
            { key: 'title', label: 'الامتحان', max: 60 },
            { key: 'label', label: 'النص العلوي', max: 40, render: function (r) { return r.label || '—'; } },
            { key: 'exam_date', label: 'التاريخ', render: function (r) { return html`<span dir="ltr">${r.exam_date || '—'}</span>`; } },
            {
                key: 'is_active', label: 'الحالة',
                render: function (r) {
                    return r.is_active
                        ? html`<span class="adm-badge adm-badge--ok">نشط</span>`
                        : html`<span class="adm-badge">غير نشط</span>`;
                }
            }
        ],
        fields: [
            { key: 'title', label: 'اسم الامتحان', type: 'text', required: true, maxLength: 100, full: true, placeholder: 'مثال: شهر رمضان المبارك' },
            { key: 'label', label: 'النص العلوي (اختياري)', type: 'text', maxLength: 60, full: true, placeholder: 'مثال: متبقٍّ على رمضان' },
            { key: 'exam_date', label: 'التاريخ', type: 'date', required: true },
            { key: 'is_active', label: 'الحالة', type: 'checkbox', checkLabel: 'نشط — يظهر في العدّاد' }
        ],
        defaults: { is_active: true },
        rowLabel: function (r) { return r.title; }
    });
})();
