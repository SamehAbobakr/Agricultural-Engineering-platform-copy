/**
 * opportunities.js — صفحة «الفرص والتدريب»
 *
 * تقرأ من جدول opportunities (المنشور فقط بحكم RLS)، وتحسب الأيام المتبقية بتقويم الجهاز المحلي.
 * الفرصة تُخفى من القائمة بعد آخر موعد، ويمكن إظهارها بخانة «إظهار الفرص المنتهية».
 * كل النصوص القادمة من قاعدة البيانات تُعرض بـ textContent، والروابط لا تُقبل إلا بصيغة http/https.
 */
(function () {
    'use strict';

    var KINDS = ['الكل', 'تدريب', 'منحة', 'مسابقة', 'وظيفة', 'ورشة'];
    var EXPIRED_HISTORY_DAYS = 90;

    var state = { items: [], type: 'الكل', view: 'cards', query: '', expired: false, loaded: false, failed: false };
    var out = document.getElementById('oppOut');

    function pad(n) { return String(n).padStart(2, '0'); }
    function localDateString(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

    function daysLeft(dateStr) {
        var p = String(dateStr).split('-').map(Number);
        if (p.length !== 3 || p.some(isNaN)) return null;
        var now = new Date();
        return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    }

    function dateLabel(dateStr) {
        var p = dateStr.split('-').map(Number);
        return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
    }

    function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : null; }

    function leftInfo(d) {
        if (d < 0) return { text: 'انتهت', cls: 'off' };
        if (d === 0) return { text: 'آخر يوم اليوم', cls: 'soon' };
        if (d === 1) return { text: 'غدًا آخر يوم', cls: 'soon' };
        if (d === 2) return { text: 'باقي يومان', cls: 'soon' };
        if (d <= 3) return { text: 'باقي ' + d.toLocaleString('ar-EG') + ' أيام', cls: 'soon' };
        if (d <= 10) return { text: 'باقي ' + d.toLocaleString('ar-EG') + ' أيام', cls: 'mid' };
        if (d <= 14) return { text: 'باقي ' + d.toLocaleString('ar-EG') + ' يومًا', cls: 'mid' };
        return { text: 'باقي ' + d.toLocaleString('ar-EG') + ' يومًا', cls: 'ok' };
    }

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    }

    function link(cls, text, url) {
        var a = el('a', cls, text);
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        return a;
    }

    function visible() {
        var q = state.query.toLowerCase();
        return state.items.filter(function (x) {
            if (x.days === null) return false;
            if (x.days < 0 && !state.expired) return false;
            if (state.type !== 'الكل' && x.kind !== state.type) return false;
            if (q && (x.title + ' ' + x.organization).toLowerCase().indexOf(q) === -1) return false;
            return true;
        }).sort(function (a, b) {
            var ea = a.days < 0, eb = b.days < 0;
            if (ea !== eb) return ea ? 1 : -1;
            return ea ? b.days - a.days : a.days - b.days;
        });
    }

    function applyControl(x) {
        var url = safeUrl(x.apply_url);
        if (x.days < 0 || !url) return el('span', 'opp-closed', 'التقديم مغلق');
        var a = link('opp-apply', 'قدّم الآن', url);
        var ic = el('i', 'ic ic-external');
        ic.setAttribute('aria-hidden', 'true');
        a.appendChild(ic);
        return a;
    }

    function card(x) {
        var c = el('article', 'opp-card' + (x.days < 0 ? ' is-expired' : ''));
        var top = el('div', 'opp-card-top');
        top.appendChild(el('span', 'opp-kind', x.kind));
        var l = leftInfo(x.days);
        top.appendChild(el('span', 'opp-left ' + l.cls, l.text));
        c.appendChild(top);
        c.appendChild(el('h2', '', x.title));
        c.appendChild(el('p', 'opp-org', x.organization));
        if (x.description) c.appendChild(el('p', 'opp-desc', x.description));
        c.appendChild(el('span', 'opp-date', 'آخر موعد للتقديم: ' + dateLabel(x.deadline)));
        var actions = el('div', 'opp-actions');
        actions.appendChild(applyControl(x));
        var src = safeUrl(x.source_url);
        if (src) actions.appendChild(link('opp-src', 'مصدر الإعلان', src));
        c.appendChild(actions);
        return c;
    }

    function table(list) {
        var wrap = el('div', 'opp-table-wrap');
        var t = el('table', 'opp-table');
        var head = el('thead');
        var hr = el('tr');
        ['الفرصة', 'النوع', 'آخر موعد', 'المتبقي', ''].forEach(function (h) { hr.appendChild(el('th', '', h)); });
        head.appendChild(hr);
        t.appendChild(head);
        var body = el('tbody');
        list.forEach(function (x) {
            var tr = el('tr', x.days < 0 ? 'is-expired' : '');
            var td1 = el('td');
            td1.appendChild(el('div', 't-title', x.title));
            td1.appendChild(el('div', 't-org', x.organization));
            tr.appendChild(td1);
            tr.appendChild(el('td', '', x.kind));
            tr.appendChild(el('td', '', dateLabel(x.deadline)));
            var l = leftInfo(x.days);
            var td4 = el('td');
            td4.appendChild(el('span', 'opp-left ' + l.cls, l.text));
            tr.appendChild(td4);
            var td5 = el('td');
            td5.appendChild(applyControl(x));
            tr.appendChild(td5);
            body.appendChild(tr);
        });
        t.appendChild(body);
        wrap.appendChild(t);
        return wrap;
    }

    function stateBox(title, text) {
        var b = el('div', 'opp-state');
        b.appendChild(el('strong', '', title));
        b.appendChild(document.createTextNode(text));
        return b;
    }

    function drawChips() {
        var box = document.getElementById('oppChips');
        box.textContent = '';
        KINDS.forEach(function (k) {
            var b = el('button', 'opp-chip' + (k === state.type ? ' is-active' : ''), k);
            b.type = 'button';
            b.setAttribute('aria-pressed', k === state.type ? 'true' : 'false');
            b.addEventListener('click', function () { state.type = k; draw(); });
            box.appendChild(b);
        });
    }

    function draw() {
        drawChips();
        ['Cards', 'Table'].forEach(function (n) {
            var b = document.getElementById('view' + n);
            var on = (n === 'Cards') === (state.view === 'cards');
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });

        out.textContent = '';
        if (!state.loaded) { out.appendChild(stateBox('جارٍ تحميل الفرص…', '')); return; }
        if (state.failed) { out.appendChild(stateBox('تعذر تحميل الفرص', 'تأكد من الاتصال بالإنترنت ثم أعد تحميل الصفحة.')); return; }

        var list = visible();
        if (!list.length) {
            var none = state.items.length
                ? stateBox('لا توجد فرص مطابقة', 'جرّب نوعًا آخر أو امسح كلمة البحث.')
                : stateBox('لا توجد فرص متاحة الآن', 'سنضيف الفرص الجديدة هنا فور الإعلان عنها.');
            out.appendChild(none);
            return;
        }
        if (state.view === 'table') { out.appendChild(table(list)); return; }
        var grid = el('div', 'opp-grid');
        list.forEach(function (x) { grid.appendChild(card(x)); });
        out.appendChild(grid);
    }

    async function load() {
        try {
            var client = window.PlatformAuth.getClient();
            var from = new Date();
            from.setDate(from.getDate() - EXPIRED_HISTORY_DAYS);

            var res = await client.from('opportunities')
                .select('id, title, organization, kind, description, deadline, apply_url, source_url')
                .gte('deadline', localDateString(from))
                .order('deadline', { ascending: true })
                .limit(300);

            if (res.error) throw res.error;
            state.items = (res.data || []).map(function (x) { x.days = daysLeft(x.deadline); return x; });
        } catch (e) {
            console.warn('تعذر تحميل الفرص:', e);
            state.failed = true;
        }
        state.loaded = true;
        draw();
    }

    document.getElementById('oppSearch').addEventListener('input', function (e) { state.query = e.target.value.trim(); draw(); });
    document.getElementById('viewCards').addEventListener('click', function () { state.view = 'cards'; draw(); });
    document.getElementById('viewTable').addEventListener('click', function () { state.view = 'table'; draw(); });
    document.getElementById('oppShowExpired').addEventListener('change', function (e) { state.expired = e.target.checked; draw(); });

    draw();
    load();
})();
