/* =========================================
   الصفحة الرئيسية الجديدة (Landing) — سلوك الواجهة
   - الاتصال الوحيد بقاعدة البيانات: قراءة الأسئلة الشائعة (جدول faqs، النشطة فقط، قراءة فقط).
     يمرّ عبر PlatformAuth.getClient() ولا يُنشئ عميلًا جديدًا. الحماية الحقيقية RLS.
   - لا يغيّر كتالوج المقررات (js/ui.js و js/navigation.js كما هما).
   - الرئيسية = index.html ، المقررات = index.html#courses (نفس الكتالوج بنفس عمله).
   - نص السؤال والإجابة يُعرضان كنص (textContent) دون HTML؛ الروابط [النص](https://...) فقط وبـ http/https.
========================================= */
(function () {
    'use strict';

    var root = document.documentElement;
    var landing = document.getElementById('landing');
    if (!landing) return;

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    var revealIO = null;
    var watchIO = null;
    var started = false;

    /* ---------- التبديل بين الرئيسية والمقررات ---------- */
    function isCourses() { return location.hash === '#courses'; }

    function syncHeaderActive() {
        var key = isCourses() ? 'courses' : 'home';
        var links = document.querySelectorAll('.main-nav .nav-link');

        Array.prototype.forEach.call(links, function (link) {
            var on = link.getAttribute('data-nav') === key;
            if (link.classList.contains('active') !== on) link.classList.toggle('active', on);
            if (on) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
    }

    function applyView(scroll) {
        root.classList.toggle('is-landing', !isCourses());
        syncHeaderActive();
        if (scroll) window.scrollTo(0, 0);
        if (!isCourses()) startEffects();
    }

    window.addEventListener('hashchange', function () { applyView(true); });

    /* ui.js يعيد تحديد الرابط النشط عند DOMContentLoaded؛ نعيد ضبطه بعده */
    document.addEventListener('DOMContentLoaded', syncHeaderActive);
    /* applyView(false) تُستدعى في آخر الملف بعد تعريف كل المتغيرات */

    /* ---------- Scroll Reveal + إيقاف الحركة خارج الشاشة ---------- */

    function countUp(el) {
        var target = parseInt(el.getAttribute('data-count'), 10);
        if (!target || reduce) return;

        var start = null;
        var dur = 1200;

        function tick(t) {
            if (start === null) start = t;
            var p = Math.min((t - start) / dur, 1);
            var eased = 1 - Math.pow(1 - p, 3);
            el.textContent = Math.round(target * eased).toLocaleString('ar-EG');
            if (p < 1) requestAnimationFrame(tick);
        }

        el.textContent = (0).toLocaleString('ar-EG');
        requestAnimationFrame(tick);
    }

    function startEffects() {
        if (started) return;
        started = true;

        loadFaq(false);   /* تُجلب الأسئلة فقط عندما تُعرض الرئيسية (لا عند فتح #courses) */

        var items = landing.querySelectorAll('[data-reveal]');

        if (!('IntersectionObserver' in window) || reduce) {
            Array.prototype.forEach.call(items, function (el) { el.classList.add('in'); });
            return;
        }

        revealIO = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('in');

                var counters = entry.target.querySelectorAll('[data-count]');
                Array.prototype.forEach.call(counters, countUp);

                revealIO.unobserve(entry.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

        Array.prototype.forEach.call(items, function (el) { revealIO.observe(el); });

        /* الأقسام خارج الشاشة: نوقف حركاتها (توفير للمعالج والبطارية) */
        watchIO = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                entry.target.classList.toggle('lp-off', !entry.isIntersecting);
            });
        }, { rootMargin: '120px 0px' });

        Array.prototype.forEach.call(landing.querySelectorAll('[data-lp-watch]'), function (el) { watchIO.observe(el); });
    }

    /* ---------- إضاءة تتبع المؤشر على البطاقات ---------- */
    if (fine && !reduce) {
        var rafId = 0;
        var lastEvent = null;

        landing.addEventListener('pointermove', function (e) {
            var card = e.target.closest && e.target.closest('[data-spot]');
            if (!card) return;

            lastEvent = { card: card, x: e.clientX, y: e.clientY };
            if (rafId) return;

            rafId = requestAnimationFrame(function () {
                rafId = 0;
                var r = lastEvent.card.getBoundingClientRect();
                lastEvent.card.style.setProperty('--mx', (lastEvent.x - r.left) + 'px');
                lastEvent.card.style.setProperty('--my', (lastEvent.y - r.top) + 'px');
            });
        }, { passive: true });
    }

    /* ---------- الأسئلة الشائعة (من جدول faqs في Supabase) ---------- */
    var FAQ_CFG = {
        table: 'faqs',
        columns: 'id,question,answer,sort_order',   /* أعمدة صريحة، لا select('*') */
        limit: 50,
        timeoutMs: 10000,
        maxQuestion: 300,                            /* نفس قيود CHECK في SQL */
        maxAnswer: 3000
    };

    var faqLayout = document.getElementById('lpFaqLayout');
    var faq = document.getElementById('lpFaq');
    var panel = document.getElementById('lpFaqPanel');
    var panelQ = document.getElementById('lpFaqPanelQ');
    var panelA = document.getElementById('lpFaqPanelA');
    var faqLive = document.getElementById('lpFaqLive');
    var stateIco = document.getElementById('lpFaqStateIco');
    var stateTitle = document.getElementById('lpFaqStateTitle');
    var stateText = document.getElementById('lpFaqStateText');
    var retryBtn = document.getElementById('lpFaqRetry');
    var wide = window.matchMedia ? window.matchMedia('(min-width: 981px)') : { matches: true };

    var faqRequested = false;
    var faqLoadId = 0;

    function clearNode(node) {
        while (node.firstChild) node.removeChild(node.firstChild);
    }

    function make(tag, cls, text) {
        var el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text != null) el.textContent = text;
        return el;
    }

    function announce(text) {
        if (faqLive) faqLive.textContent = text;
    }

    function setFaqState(state) {
        faqLayout.setAttribute('data-state', state);
        faq.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    }

    /* عناصر جديدة بعد بدء المراقب: تدخل في الـ reveal (وإلا تُلتقط عند بدء التأثيرات) */
    function revealNew(nodes) {
        if (!started) return;
        Array.prototype.forEach.call(nodes, function (el) {
            if (revealIO) revealIO.observe(el);
            else el.classList.add('in');
        });
    }

    /* ---------- جلب + تنظيف البيانات ---------- */
    function fetchFaqs() {
        var client = null;
        try {
            if (!window.SUPABASE_CONFIG_ERROR && window.PlatformAuth && typeof PlatformAuth.getClient === 'function') {
                client = PlatformAuth.getClient();
            }
        } catch (e) { client = null; }

        if (!client) {
            return Promise.resolve({ data: null, error: new Error(window.SUPABASE_CONFIG_ERROR || 'Supabase client unavailable') });
        }

        var request;
        try {
            request = client.from(FAQ_CFG.table)
                .select(FAQ_CFG.columns)
                .eq('is_active', true)
                .order('sort_order', { ascending: true })
                .order('created_at', { ascending: true })
                .limit(FAQ_CFG.limit);
        } catch (e) {
            return Promise.resolve({ data: null, error: e });
        }

        var timer;
        var timeout = new Promise(function (resolve) {
            timer = setTimeout(function () { resolve({ data: null, error: new Error('timeout') }); }, FAQ_CFG.timeoutMs);
        });

        var query = Promise.resolve(request).then(
            function (res) { return { data: res && res.data, error: res && res.error }; },
            function (err) { return { data: null, error: err }; }
        );

        return Promise.race([query, timeout]).then(function (res) {
            clearTimeout(timer);
            return res;
        });
    }

    function cleanRows(data) {
        if (!Array.isArray(data)) return [];

        return data.map(function (row) {
            if (!row || typeof row !== 'object') return null;
            var q = typeof row.question === 'string' ? row.question.replace(/\s+/g, ' ').trim() : '';
            var a = typeof row.answer === 'string' ? row.answer.replace(/\r\n?/g, '\n').trim() : '';
            if (!q || !a) return null;
            return { question: q.slice(0, FAQ_CFG.maxQuestion), answer: a.slice(0, FAQ_CFG.maxAnswer) };
        }).filter(Boolean);
    }

    /* ---------- العرض ---------- */

    /* [النص](https://...) → رابط، بشرط http/https؛ وإلا يبقى النص فقط. لا HTML أبدًا. */
    var LINK_RE = /\[([^\[\]\n]{1,200})\]\(([^)\s]{1,2000})\)/g;

    function safeHttpUrl(raw) {
        try {
            var u = new URL(raw);
            return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
        } catch (e) {
            return '';
        }
    }

    function renderAnswer(p, text) {
        var last = 0;
        var m;
        LINK_RE.lastIndex = 0;

        while ((m = LINK_RE.exec(text)) !== null) {
            if (m.index > last) p.appendChild(document.createTextNode(text.slice(last, m.index)));

            var href = safeHttpUrl(m[2]);
            if (href) {
                var a = make('a', '', m[1]);
                a.href = href;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                p.appendChild(a);
            } else {
                p.appendChild(document.createTextNode(m[1]));
            }
            last = m.index + m[0].length;
        }

        if (last < text.length) p.appendChild(document.createTextNode(text.slice(last)));
    }

    function buildItem(row, index) {
        var seq = index + 1;                       /* المعرّفات كما كانت: lpFq1، lpFa1 ... */
        var n = seq < 10 ? '0' + seq : String(seq); /* الرقم المعروض: 01، 02 ... */

        var item = make('div', 'lp-faq-item');
        item.setAttribute('data-reveal', '');
        item.setAttribute('data-spot', '');
        item.style.setProperty('--d', (Math.min(index, 8) * 0.06).toFixed(2) + 's');

        var h3 = document.createElement('h3');
        var btn = make('button', 'lp-faq-q');
        btn.type = 'button';
        btn.id = 'lpFq' + seq;
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'lpFa' + seq);
        btn.appendChild(make('span', 'lp-faq-num', n));
        btn.appendChild(make('span', 'lp-faq-text', row.question));
        var arrow = make('span', 'lp-faq-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        btn.appendChild(arrow);
        h3.appendChild(btn);

        var region = make('div', 'lp-faq-a');
        region.id = 'lpFa' + seq;
        region.setAttribute('role', 'region');
        region.setAttribute('aria-labelledby', 'lpFq' + seq);
        var inner = document.createElement('div');
        var p = document.createElement('p');
        renderAnswer(p, row.answer);
        inner.appendChild(p);
        region.appendChild(inner);

        item.appendChild(h3);
        item.appendChild(region);
        return item;
    }

    function fillPanel(item, animate) {
        if (!panel || !item) return;

        panelQ.textContent = item.querySelector('.lp-faq-text').textContent;
        clearNode(panelA);
        var src = item.querySelector('.lp-faq-a p');
        for (var c = src.firstChild; c; c = c.nextSibling) panelA.appendChild(c.cloneNode(true));
        panel.querySelector('.lp-faq-panel-num').textContent = item.querySelector('.lp-faq-num').textContent;

        if (animate && !reduce) {
            panel.classList.remove('swap');
            void panel.offsetWidth;
            panel.classList.add('swap');
        }
    }

    function setOpen(item, open) {
        item.classList.toggle('open', open);
        item.querySelector('.lp-faq-q').setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function faqItems() {
        return Array.prototype.slice.call(faq.querySelectorAll('.lp-faq-item'));
    }

    /* الكمبيوتر: أول سؤال مفتوح افتراضيًا (الإجابة في اللوحة) */
    function ensureOpenOnWide() {
        if (!wide.matches) return;
        var items = faqItems();
        if (!items.length || items.some(function (it) { return it.classList.contains('open'); })) return;
        setOpen(items[0], true);
        fillPanel(items[0], false);
    }

    function showLoading() {
        clearNode(faq);
        for (var i = 0; i < 4; i++) {
            var sk = make('div', 'lp-faq-sk');
            sk.setAttribute('aria-hidden', 'true');
            faq.appendChild(sk);
        }
        clearNode(panelQ);
        clearNode(panelA);
        setFaqState('loading');
        announce('جارٍ تحميل الأسئلة الشائعة');
    }

    function showReady(rows) {
        clearNode(faq);
        var frag = document.createDocumentFragment();
        rows.forEach(function (row, i) { frag.appendChild(buildItem(row, i)); });
        faq.appendChild(frag);

        setFaqState('ready');
        ensureOpenOnWide();
        revealNew(faq.querySelectorAll('[data-reveal]'));
        announce('تم تحميل ' + rows.length + (rows.length === 1 ? ' سؤال شائع' : ' من الأسئلة الشائعة'));
    }

    function showMessage(state, ico, title, text, canRetry) {
        clearNode(faq);
        stateIco.textContent = ico;
        stateTitle.textContent = title;
        stateText.textContent = text;
        retryBtn.hidden = !canRetry;
        setFaqState(state);
        announce(title);
    }

    function showError(error) {
        var code = error && (error.code || error.message);
        console.error('[landing:faq]', error);
        if (code === '42P01' || code === 'PGRST205') {
            console.warn('[landing:faq] جدول faqs غير موجود بعد: نفّذ database/faqs/001_faqs.sql على مشروع Supabase المناسب.');
        }
        showMessage('error', '!', 'تعذّر تحميل الأسئلة الآن',
            'تأكد من اتصالك بالإنترنت ثم أعد المحاولة، أو تواصل معنا مباشرة وسنساعدك.', true);
    }

    function showEmpty() {
        showMessage('empty', '؟', 'لا توجد أسئلة شائعة حاليًا',
            'لم تُنشر أسئلة بعد. إن كان عندك سؤال فتواصل معنا مباشرة وسنرد عليك.', false);
    }

    function loadFaq(fromRetry) {
        if (!faqLayout || !faq || !panel) return;
        if (!fromRetry && faqRequested) return;
        faqRequested = true;

        var id = ++faqLoadId;
        showLoading();

        fetchFaqs().then(function (res) {
            if (id !== faqLoadId) return;   /* طلب أحدث بدأ، تجاهل هذا */

            if (res.error) {
                showError(res.error);
                if (fromRetry) retryBtn.focus();
                return;
            }

            var rows = cleanRows(res.data);
            if (!rows.length) {
                showEmpty();
                if (fromRetry) {
                    stateTitle.setAttribute('tabindex', '-1');
                    stateTitle.focus();
                }
                return;
            }

            showReady(rows);
            if (fromRetry) {
                var first = faq.querySelector('.lp-faq-q');
                if (first) first.focus();
            }
        });
    }

    if (faq) {
        faq.addEventListener('click', function (e) {
            var btn = e.target.closest && e.target.closest('.lp-faq-q');
            if (!btn || !faq.contains(btn)) return;

            var item = btn.closest('.lp-faq-item');
            var isOpen = item.classList.contains('open');

            /* الكمبيوتر: السؤال المحدد يبقى مفتوحًا دائمًا (تبديل لا إغلاق) */
            var willOpen = wide.matches ? true : !isOpen;

            faqItems().forEach(function (other) { if (other !== item) setOpen(other, false); });
            setOpen(item, willOpen);

            if (wide.matches && !isOpen) fillPanel(item, true);
        });
    }

    if (retryBtn) retryBtn.addEventListener('click', function () { loadFaq(true); });

    /* عند التحويل من شاشة ضيقة إلى عريضة يلزم سؤال مفتوح لتظهر اللوحة */
    if (wide.addEventListener) wide.addEventListener('change', ensureOpenOnWide);
    else if (wide.addListener) wide.addListener(ensureOpenOnWide);

    /* التشغيل الأولي (آخر الملف بعد تعريف كل شيء) */
    applyView(false);
})();
