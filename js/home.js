const FEATURED_LAB_URL = 'https://samehabobakr.github.io/agricultural-mechanization-lab/';

async function renderHome() {

    currentGrade = '';
    currentDept = '';
    currentTerm = '';

    // =========================================
    // عرض الصفحة أولاً
    // =========================================

    const html = `
        <div class="fade-in">

            <div class="stats-grid">

                <div class="stat-card">
                    <h3 id="subjectsCount">...</h3>
                    <p><i class="ic ic-library" aria-hidden="true"></i> إجمالي المواد المتاحة</p>
                </div>

                <div class="stat-card">
                    <h3 id="filesCount">...</h3>
                    <p><i class="ic ic-folder" aria-hidden="true"></i> إجمالي الملفات التعليمية</p>
                </div>

                <div class="stat-card">
                    <h3 id="professorsCount">...</h3>
                    <p><i class="ic ic-teacher" aria-hidden="true"></i> أعضاء هيئة التدريس</p>
                </div>

            </div>
            


</div>


            <!-- العدّاد التنازلي للامتحانات (يُملأ من جدول exam_countdown، ويبقى مخفيًا إن لم يوجد امتحان قادم) -->
            <div id="examCountdown" class="exam-countdown-list" hidden></div>

            <h2 class="section-title">
                اختر القسم التعليمي
            </h2>

            <div class="grid-container">

                <!-- الهندسة الزراعية -->
                <div class="card"
                    onclick="selectProgram('الهندسة الزراعية')">

                    <div class="card-header-icon">
                        <i class="ic ic-cog" aria-hidden="true"></i>
                    </div>

                    <h3>
                        الهندسة الزراعية
                    </h3>

                    <p class="card-info">
                        المقررات الدراسية الخاصة بكلية الهندسة الزراعية.
                    </p>

                    <div class="card-footer">
                        <span>الدخول للبرنامج</span>
                        <span><i class="ic ic-arrow" aria-hidden="true"></i></span>
                    </div>

                </div>


                <!-- اللاندسكيب -->
                <div class="card"
                    onclick="selectProgram('اللاندسكيب والمسطحات الخضراء')">

                    <div class="card-header-icon">
                        <i class="ic ic-leaf" aria-hidden="true"></i>
                    </div>

                    <h3>
                        برنامج اللاندسكيب والمسطحات الخضراء
                    </h3>

                    <p class="card-info">
                        المقررات والمحتوى التعليمي الخاص ببرنامج اللاندسكيب والمسطحات الخضراء.
                    </p>

                    <div class="card-footer">
                        <span>الدخول للبرنامج</span>
                        <span><i class="ic ic-arrow" aria-hidden="true"></i></span>
                    </div>

                </div>


                <!-- المصادر الإضافية -->
                        <div class="card"
                            onclick="selectProgram('مصادر إضافية')">

                            <div class="card-header-icon">
                                <i class="ic ic-globe" aria-hidden="true"></i>
                            </div>

                            <h3>
                                مصادر إضافية
                            </h3>

                            <p class="card-info">
                                مصادر وكتب ومواقع ومحتوى تعليمي إضافي.
                            </p>

                            <div class="card-footer">
                                <span>عرض المصادر</span>
                                <span><i class="ic ic-arrow" aria-hidden="true"></i></span>
                            </div>

                        </div>
                        <!-- المزيد -->
        <div
            class="card"
            onclick="selectProgram('المزيد')"
        >
            <div class="card-header-icon">
                <i class="ic ic-plus" aria-hidden="true"></i>
            </div>

            <h3>المزيد</h3>

            <p class="card-info">
                أخبار وأوائل وإعلانات
            </p>

            <div class="card-footer">
                <span style="color:var(--primary-color)">
                    <i class="ic ic-news" aria-hidden="true"></i> محتوى إضافي
                </span>

                <span style="
                    font-weight:bold;
                    color:var(--secondary-color)
                ">
                    [دخول]
                </span>
            </div>

            </div>
        </div>

            <!-- كارت مميز: معمل الميكنة الزراعية -->
            <section class="featured-lab" aria-labelledby="featuredLabTitle">
                <div class="featured-lab-glow" aria-hidden="true"></div>

                <div class="featured-lab-icon" aria-hidden="true">
                    <i class="ic ic-wrench"></i>
                </div>

                <div class="featured-lab-body">
                    <span class="featured-lab-badge">
                        <i class="ic ic-star" aria-hidden="true"></i> مورد مميز
                    </span>

                    <h3 id="featuredLabTitle">معمل الميكنة الزراعية</h3>

                    <p class="featured-lab-desc">
                        معمل افتراضي تفاعلي لمقررات الميكنة الزراعية، يشرح الآلات والمعدات الزراعية
                        ومبادئ تشغيلها وحساباتها بشكل مبسّط وعملي يساعدك على الفهم والمذاكرة.
                    </p>
                </div>

                <div class="featured-lab-actions">
                    <a class="featured-btn featured-btn-primary"
                       href="${FEATURED_LAB_URL}"
                       target="_blank" rel="noopener noreferrer">
                        <i class="ic ic-external" aria-hidden="true"></i>
                        <span>فتح الرابط</span>
                    </a>

                    <button type="button" class="featured-btn featured-btn-ghost" id="featuredCopyBtn">
                        <i class="ic ic-copy" aria-hidden="true"></i>
                        <span>نسخ الرابط</span>
                    </button>
                </div>
            </section>
    `;



    document.getElementById('contentArea').innerHTML = html;

    initFeaturedLabCopy();
    loadExamCountdown();

 
    // =========================================
    // جلب الإحصائيات من Supabase
    // =========================================

    try {

        // عدد المواد
        const {
            count: subjectsCount,
            error: subjectsError
        } = await supabaseClient
            .from('subjects')
            .select('*', {
                count: 'exact',
                head: true
            });


        if (subjectsError) {
            throw subjectsError;
        }


        // عدد الملفات التعليمية
        const {
            count: filesCount,
            error: filesError
        } = await supabaseClient
            .from('material_files')
            .select('*', {
                count: 'exact',
                head: true
            });


        if (filesError) {
            throw filesError;
        }


        // جلب أسماء أعضاء هيئة التدريس
        const {
            data: professors,
            error: professorsError
        } = await supabaseClient
            .from('subjects')
            .select('professor');


        if (professorsError) {
            throw professorsError;
        }


        // حذف القيم الفارغة والتكرارات
        const uniqueProfessors = new Set(
            professors
                .map(item => item.professor)
                .filter(name => name && name.trim() !== '')
        );


        // وضع الأرقام في الصفحة
            animateCounter(
                'subjectsCount',
                subjectsCount || 0
            );

            animateCounter(
                'filesCount',
                filesCount || 0
            );

            animateCounter(
                'professorsCount',
                uniqueProfessors.size
            );

    } catch (error) {

        console.error(
            'خطأ في جلب إحصائيات المنصة:',
            error
        );


        document.getElementById('subjectsCount').textContent = '—';

        document.getElementById('filesCount').textContent = '—';

        document.getElementById('professorsCount').textContent = '—';

    }

}
function animateCounter(elementId, target, duration = 1000) {

    const element = document.getElementById(elementId);

    if (!element) return;

    let start = 0;

    const startTime = performance.now();

    function updateCounter(currentTime) {

        const elapsed = currentTime - startTime;

        const progress = Math.min(elapsed / duration, 1);

        const currentValue = Math.floor(
            progress * target
        );

        element.textContent = currentValue;

        if (progress < 1) {

            requestAnimationFrame(updateCounter);

        } else {

            element.textContent = target;

        }

    }

    requestAnimationFrame(updateCounter);

}


/* نسخ رابط معمل الميكنة الزراعية */
function initFeaturedLabCopy() {

    const btn = document.getElementById('featuredCopyBtn');
    if (!btn) return;

    const label = btn.querySelector('span');
    const icon = btn.querySelector('i');
    let timer = null;

    function legacyCopy(text) {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(area);
        return ok;
    }

    function show(text, ok) {
        label.textContent = text;
        icon.className = 'ic ' + (ok ? 'ic-check' : 'ic-copy');
        btn.classList.toggle('is-done', ok);
        clearTimeout(timer);
        timer = setTimeout(function () {
            label.textContent = 'نسخ الرابط';
            icon.className = 'ic ic-copy';
            btn.classList.remove('is-done');
        }, 2000);
    }

    btn.addEventListener('click', function () {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(FEATURED_LAB_URL).then(
                function () { show('تم نسخ الرابط', true); },
                function () {
                    if (legacyCopy(FEATURED_LAB_URL)) show('تم نسخ الرابط', true);
                    else show('تعذر النسخ، انسخه يدويًا', false);
                }
            );
        } else if (legacyCopy(FEATURED_LAB_URL)) {
            show('تم نسخ الرابط', true);
        } else {
            show('تعذر النسخ، انسخه يدويًا', false);
        }
    });
}


/* =========================================
   العدّاد التنازلي للامتحانات
========================================= */

/** أقصى عدد كروت تظهر في الصفحة الرئيسية */
const EXAM_COUNTDOWN_MAX = 2;

/** تاريخ اليوم بتوقيت الجهاز بصيغة YYYY-MM-DD */
function examLocalDateString(d) {
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

/** عدد الأيام المتبقية (تقويم محلي، فلا يتأثر بالساعة أو التوقيت الصيفي) */
function examDaysLeft(dateStr, now) {
    const parts = String(dateStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    const exam = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((exam - today) / 86400000);
}

/** يبني كارت واحد؛ نصوص قاعدة البيانات تُوضع بـ textContent (لا HTML) */
function buildExamCountdownCard(exam, now) {

    const days = examDaysLeft(exam.exam_date, now);
    if (days === null || days < 0) return null;

    const parts = exam.exam_date.split('-').map(Number);
    const dateLabel = new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('ar-EG', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    // النص العلوي: من حقل label إن وُجد (مثل «متبقٍّ على رمضان»)، وإلا النص الافتراضي للامتحان
    const customLabel = exam.label && String(exam.label).trim();

    let big, unit, line;
    if (days === 0) {
        big = 'اليوم'; unit = ''; line = customLabel || 'موعد الامتحان اليوم، بالتوفيق للجميع';
    } else if (days === 1) {
        big = 'غدًا'; unit = ''; line = customLabel || 'الامتحان غدًا، راجع وجهّز نفسك';
    } else {
        big = days.toLocaleString('ar-EG'); unit = 'يوم'; line = customLabel || 'متبقٍّ على الامتحان';
    }

    const card = document.createElement('div');
    card.className = 'exam-countdown' + (days <= 7 ? ' is-soon' : '');
    card.innerHTML = `
        <div class="exam-countdown-icon" aria-hidden="true"><i class="ic ic-calendar"></i></div>
        <div class="exam-countdown-info">
            <span class="exam-countdown-line"></span>
            <strong class="exam-countdown-title"></strong>
            <span class="exam-countdown-date"></span>
        </div>
        <div class="exam-countdown-days" role="timer">
            <b></b><small></small>
        </div>
    `;

    card.querySelector('.exam-countdown-line').textContent = line;
    card.querySelector('.exam-countdown-title').textContent = exam.title;
    card.querySelector('.exam-countdown-date').textContent = dateLabel;
    card.querySelector('.exam-countdown-days b').textContent = big;
    card.querySelector('.exam-countdown-days small').textContent = unit;

    return card;
}

/** يعرض أقرب موعدين قادمين تحت بعض */
function renderExamCountdown(exams, now) {

    const box = document.getElementById('examCountdown');
    if (!box || !exams || !exams.length) return;

    const today = now || new Date();
    const cards = exams
        .map(function (exam) { return buildExamCountdownCard(exam, today); })
        .filter(Boolean);

    if (!cards.length) return;

    box.replaceChildren.apply(box, cards);
    box.hidden = false;
}

async function loadExamCountdown() {

    try {

        const today = examLocalDateString(new Date());

        const query = function (columns) {
            return supabaseClient
                .from('exam_countdown')
                .select(columns)
                .eq('is_active', true)
                .gte('exam_date', today)
                .order('exam_date', { ascending: true })
                .limit(EXAM_COUNTDOWN_MAX);
        };

        let { data, error } = await query('title, label, exam_date');

        // لو عمود label لم يُضَف بعد (لم يُشغَّل 002) نرجع للاستعلام القديم بدل إخفاء الكارت
        if (error) ({ data, error } = await query('title, exam_date'));

        if (error) throw error;

        if (data && data.length) renderExamCountdown(data);

    } catch (error) {

        // الجدول غير موجود بعد أو لا يوجد اتصال: نخفي الكارت بصمت دون التأثير على الصفحة
        console.warn('تعذر تحميل العدّاد التنازلي للامتحانات:', error);

    }

}
