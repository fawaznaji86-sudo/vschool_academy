// =========================================================================
// إعدادات الربط مع قاعدة بيانات Supabase (استبدل القيم بمفاتيح مشروعك)
// =========================================================================
const SUPABASE_URL = 'sb_publishable_jq8XwNw273J0eCw1ko36GQ_26TvW0sI';
const SUPABASE_KEY = 'https://awblyhbzwijtsqenallg.supabase.co/rest/v1/';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// المنطقة الزمنية الافتراضية للمنصة
const TIMEZONE = 'Asia/Aden';

// متغيرات الجلسة الحالية
let currentUser = null;
let currentLang = 'ar';
let examQuestionsList = [];
let aiViolationCount = 0;
let isProctoringActive = false;

// تسجيل عامل الخدمة (Service Worker) لتفعيل تثبيت التطبيق على الهواتف
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// =========================================================================
// 1. نظام التقويم المزدوج الحي (هجري + ميلادي + الوقت + العام الدراسي)
// =========================================================================
function getSystemDateTime() {
  const now = new Date();
  
  const hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
    timeZone: TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(now);

  const gregorian = new Intl.DateTimeFormat('ar-YE', {
    timeZone: TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(now);

  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(now);

  const year = now.getFullYear();
  const academicYear = `${year} - ${year + 1}`;

  return {
    hijri,
    gregorian,
    time,
    academicYear,
    fullStamp: `${hijri} | ${gregorian} (${time})`
  };
}

// تحديث الساعة والتقويم كل ثانية في أعلى جميع الصفحات
setInterval(() => {
  const dt = getSystemDateTime();
  const hijriEl = document.getElementById('hijriDateBox');
  const gregEl = document.getElementById('gregorianDateBox');
  const clockEl = document.getElementById('liveClockBox');
  
  if (hijriEl) hijriEl.textContent = `هجري: ${dt.hijri}`;
  if (gregEl) gregEl.textContent = `ميلادي: ${dt.gregorian}`;
  if (clockEl) clockEl.textContent = dt.time;

  const acadInput = document.getElementById('gradeAcadYear');
  if (acadInput && !acadInput.value) {
    acadInput.value = dt.academicYear;
  }
}, 1000);

// =========================================================================
// 2. نظام تغيير لغة المنصة بالكامل (عربي / إنجليزي)
// =========================================================================
const translations = {
  ar: {
    platformTitle: "أكاديمية فيرتشوال سكول | V-School",
    platformSub: "منصة تعليمية متكاملة (القسم العربي & القسم الإنجليزي)",
    navLogin: "الدخول والحالة",
    navAdmission: "تقديم موظف / تسجيل طالب",
    navLessons: "الدروس والواجبات",
    navExams: "الاختبارات الذكية",
    navAttGrades: "الحضور والدرجات",
    navLive: "الفصول والسبورة والبث المرئي",
    navSettings: "إعدادات المستخدم",
    navSuperadmin: "لوحة مدير المنصة",
    loginHeading: "تسجيل الدخول الموحد",
    lblUsername: "اسم المستخدم (الاسم الأول / الهاتف / واتساب):",
    lblPassword: "كلمة المرور:",
    btnLogin: "تسجيل الدخول",
    activeUsersHeading: "حالة المستخدمين المباشرة (نشط / غير نشط)"
  },
  en: {
    platformTitle: "Virtual School Academy | V-School",
    platformSub: "Integrated Educational Platform (Arabic & English Sections)",
    navLogin: "Login & Status",
    navAdmission: "Jobs & Student Admission",
    navLessons: "Lessons & Homework",
    navExams: "Smart Exams",
    navAttGrades: "Attendance & Grades",
    navLive: "Live Classes & Whiteboard",
    navSettings: "User Settings",
    navSuperadmin: "Superadmin Dashboard",
    loginHeading: "Unified Platform Login",
    lblUsername: "Username (First Name / Phone / WhatsApp):",
    lblPassword: "Password:",
    btnLogin: "Sign In",
    activeUsersHeading: "Live Users Status (Active / Inactive)"
  }
};

function toggleLanguage() {
  currentLang = currentLang === 'ar' ? 'en' : 'ar';
  const htmlEl = document.getElementById('mainHtml');
  htmlEl.lang = currentLang;
  htmlEl.dir = currentLang === 'ar' ? 'rtl' : 'ltr';

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (translations[currentLang][key]) {
      el.textContent = translations[currentLang][key];
    }
  });
}

// =========================================================================
// 3. التهيئة عند فتح المنصة والتعبئة التلقائية للروابط العشوائية
// =========================================================================
window.onload = () => {
  initWhiteboard();

  // قراءة الرابط العشوائي وإدخال اسم المستخدم وكلمة المرور المؤقتة آلياً
  const params = new URLSearchParams(window.location.search);
  const autoUser = params.get('u');
  const autoPass = params.get('p');

  if (autoUser && autoPass) {
    document.getElementById('loginUser').value = autoUser;
    document.getElementById('loginPass').value = autoPass;
  }

  // استرجاع الحفظ التلقائي للنماذج
  restoreAutoSave('emp_draft', document.getElementById('empAppForm'));
  restoreAutoSave('stu_draft', document.getElementById('stuRegForm'));
};

function switchTab(tabId, btn) {
  document.querySelectorAll('main > section').forEach(sec => sec.classList.add('hidden'));
  const target = document.getElementById(tabId);
  if (target) target.classList.remove('hidden');

  if (btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
}

// =========================================================================
// 4. تسجيل الدخول وإدارة الصلاحيات وكلمة مرور مدير المنصة
// =========================================================================
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUser').value.trim();
  const password = document.getElementById('loginPass').value;

  const { data, error } = await supabase
    .from('users_profiles')
    .select('*')
    .eq('username', username)
    .eq('password_hash', password)
    .single();

  if (error || !data) {
    alert('اسم المستخدم أو كلمة المرور غير صحيحة');
    return;
  }

  currentUser = data;
  const dt = getSystemDateTime();

  // تحديث حالة المستخدم إلى نشط وتوثيق الوقت والتاريخ
  await supabase.from('users_profiles').update({
    status: 'نشط',
    last_seen_timestamp: dt.fullStamp
  }).eq('id', data.id);

  // تعبئة اسم المعلم تلقائياً في كشف الدرجات
  const teacherInput = document.getElementById('gradeTeacherName');
  if (teacherInput) teacherInput.value = data.username;

  renderUserSpecificSettings(data);

  // التحقق من الإجبار على تغيير كلمة المرور المؤقتة عند أول دخول
  if (data.must_change_password) {
    switchTab('forceResetTpl');
    return;
  }

  // التوجيه حسب الصلاحية الممنوحة من مدير المنصة
  if (data.role === 'superadmin') {
    document.getElementById('superadminTabBtn').classList.remove('hidden');
    switchTab('superadminTpl', document.getElementById('superadminTabBtn'));
  } else {
    switchTab('userSettingsTpl');
  }
});

// عرض الإعدادات الخاصة بكل مستخدم حسب صلاحياته
function renderUserSpecificSettings(user) {
  const container = document.getElementById('dynamicUserSettings');
  if (!container) return;
  container.innerHTML = `
    <div style="background:#EFF6FF; padding:15px; border-radius:10px; line-height:1.8;">
      <p><strong>المستخدم:</strong> ${user.username}</p>
      <p><strong>الصلاحية الممنوحة:</strong> ${user.role}</p>
      <p><strong>الحالة:</strong> <span class="status-badge status-active">${user.status}</span></p>
      <p><strong>تاريخ ووقت التواجد:</strong> ${user.last_seen_timestamp}</p>
      <hr style="margin:10px 0;">
      <label style="display:block; margin-bottom:8px;"><input type="checkbox" checked> تفعيل الحفظ التلقائي لجميع البيانات</label>
      <label style="display:block; margin-bottom:8px;"><input type="checkbox" checked> توثيق العمليات بالتقويم الهجري والميلادي</label>
    </div>
  `;
}

// حفظ كلمة المرور الدائمة للمستخدم الجديد
document.getElementById('forceResetForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const p1 = document.getElementById('firstNewPass').value;
  const p2 = document.getElementById('firstConfirmPass').value;
  
  if (p1 !== p2) {
    alert('كلمات المرور غير متطابقة!');
    return;
  }

  const dt = getSystemDateTime();
  const { error } = await supabase.from('users_profiles').update({
    password_hash: p1,
    must_change_password: false,
    invite_token: null,
    last_seen_timestamp: dt.fullStamp
  }).eq('id', currentUser.id);

  if (!error) {
    alert(`تم حفظ كلمة المرور الدائمة بنجاح في: ${dt.fullStamp}`);
    switchTab('userSettingsTpl');
  }
});

// تغيير كلمة مرور مدير المنصة (Superadmin) حصراً من داخل لوحته
document.getElementById('superadminPassForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser || currentUser.role !== 'superadmin') {
    alert('غير مصرح لك! هذه الصلاحية لمدير المنصة فقط.');
    return;
  }

  const oldP = document.getElementById('saOldPass').value;
  const newP = document.getElementById('saNewPass').value;
  
  if (oldP !== currentUser.password_hash) {
    alert('كلمة المرور الحالية لمدير المنصة غير صحيحة!');
    return;
  }

  const dt = getSystemDateTime();
  const { error } = await supabase.from('users_profiles').update({
    password_hash: newP,
    last_seen_timestamp: `تغيير كلمة مرور المدير: ${dt.fullStamp}`
  }).eq('id', currentUser.id).eq('role', 'superadmin');

  if (!error) {
    currentUser.password_hash = newP;
    alert(`تم تحديث كلمة مرور مدير المنصة بنجاح!\nالتوقيت: ${dt.fullStamp}`);
    e.target.reset();
  }
});

// توليد رابط دخول عشوائي وصلاحيات من لوحة مدير المنصة
async function generateMagicInvite() {
  if (!currentUser || currentUser.role !== 'superadmin') {

