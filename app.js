// =========================================================================
// إعدادات الربط السريع (التحميل في الخلفية لفتح المنصة في أجزاء من الثانية)
// =========================================================================
const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_KEY = 'sb_publishable_jq8XwNw273J0eCw1ko36GQ_26TvW0sI';
let supabase = null;

// تحميل مكتبة قاعدة البيانات في الخلفية بعد فتح الواجهة فوراً
function loadDatabaseInBackground() {
  return new Promise((resolve) => {
    if (supabase) return resolve(supabase);
    if (window.supabase) {
      supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      return resolve(supabase);
    }
    const script = document.createElement('script');
    script.src = 'https://jsdelivr.net';
    script.async = true;
    script.onload = () => {
      supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      resolve(supabase);
    };
    document.head.appendChild(script);
  });
}

// بدء التحميل الصامت بعد ظهور الصفحة بـ 500 ملي ثانية
setTimeout(loadDatabaseInBackground, 500);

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
  return {
    hijri,
    gregorian,
    time,
    academicYear: `${year} - ${year + 1}`,
    fullStamp: `${hijri} | ${gregorian} (${time})`
  };
}

setInterval(() => {
  const dt = getSystemDateTime();
  const h = document.getElementById('hijriDateBox');
  const g = document.getElementById('gregorianDateBox');
  const c = document.getElementById('liveClockBox');
  if (h) h.textContent = `هجري: ${dt.hijri}`;
  if (g) g.textContent = `ميلادي: ${dt.gregorian}`;
  if (c) c.textContent = dt.time;

  const acad = document.getElementById('gradeAcadYear');
  if (acad && !acad.value) acad.value = dt.academicYear;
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
    navAdmission: "Jobs & Admission",
    navLessons: "Lessons & Homework",
    navExams: "Smart Exams",
    navAttGrades: "Attendance & Grades",
    navLive: "Live Classes & Board",
    navSettings: "User Settings",
    navSuperadmin: "Superadmin Panel",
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
// 3. التهيئة عند فتح المنصة والتنقل بين التبويبات والتحكم بشريط الإعلان
// =========================================================================
window.onload = () => {
  initWhiteboard();

  const params = new URLSearchParams(window.location.search);
  if (params.get('u') && params.get('p')) {
    document.getElementById('loginUser').value = params.get('u');
    document.getElementById('loginPass').value = params.get('p');
  }

  restoreAutoSave('emp_draft', document.getElementById('empAppForm'));
  restoreAutoSave('stu_draft', document.getElementById('stuRegForm'));
};

function switchTab(tabId, btn) {
  document.querySelectorAll('main > section').forEach(sec => sec.classList.add('hidden'));
  const target = document.getElementById(tabId);
  if (target) target.classList.remove('hidden');

  // إظهار شريط الإعلان في واجهة المنصة الرئيسية فقط وإخفاؤه في البقية
  const ticker = document.getElementById('topTickerBar');
  if (ticker) {
    ticker.style.display = (tabId === 'loginTpl') ? 'block' : 'none';
  }

  if (btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
}

// =========================================================================
// 4. دوال الرفع السحابي الفعلي لجميع أنواع الملفات وإشعارات الواتساب
// =========================================================================
async function uploadFilesToSupabase(fileInputElement, folderName = 'general') {
  if (!fileInputElement || !fileInputElement.files || fileInputElement.files.length === 0) {
    return [];
  }

  await loadDatabaseInBackground();
  const uploadedUrls = [];
  for (let i = 0; i < fileInputElement.files.length; i++) {
    const file = fileInputElement.files[i];
    const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '')}`;
    const filePath = `${folderName}/${cleanName}`;

    const { error } = await supabase.storage
      .from('vschool_files')
      .upload(filePath, file);

    if (!error) {
      const { data: urlData } = supabase.storage
        .from('vschool_files')
        .getPublicUrl(filePath);
      uploadedUrls.push(urlData.publicUrl);
    } else {
      console.error('خطأ في رفع الملف:', error.message);
    }
  }
  return uploadedUrls;
}

function sendWhatsAppMessage(phoneNumber, messageText) {
  let cleanPhone = phoneNumber.replace(/\D/g, '');
  if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
  if (!cleanPhone.startsWith('967') && cleanPhone.length === 9) {
    cleanPhone = '967' + cleanPhone;
  }

  const encodedMsg = encodeURIComponent(messageText);
  const waUrl = `https://wa.me{cleanPhone}?text=${encodedMsg}`;
  window.open(waUrl, '_blank');
}

// =========================================================================
// 5. تسجيل الدخول وإدارة الصلاحيات وكلمة مرور مدير المنصة
// =========================================================================
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await loadDatabaseInBackground();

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

  await supabase.from('users_profiles').update({
    status: 'نشط',
    last_seen_timestamp: dt.fullStamp
  }).eq('id', data.id);

  const teacherInput = document.getElementById('gradeTeacherName');
  if (teacherInput) teacherInput.value = data.username;

  document.getElementById('dynamicUserSettings').innerHTML = `
    <div style="background:#EFF6FF; padding:15px; border-radius:10px; line-height:1.8;">
      <p><strong>المستخدم:</strong> ${data.username}</p>
      <p><strong>الصلاحية الممنوحة:</strong> ${data.role}</p>
      <p><strong>الحالة:</strong> <span class="status-badge status-active">نشط</span></p>
      <p><strong>تاريخ ووقت التواجد:</strong> ${dt.fullStamp}</p>
    </div>
  `;

  if (data.must_change_password) {
    switchTab('forceResetTpl');
    return;
  }

  if (data.role === 'superadmin') {
    document.getElementById('superadminTabBtn').classList.remove('hidden');
    switchTab('superadminTpl', document.getElementById('superadminTabBtn'));
  } else {
    switchTab('userSettingsTpl');
  }
});

document.getElementById('forceResetForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  await loadDatabaseInBackground();

  const p1 = document.getElementById('firstNewPass').value;
  const p2 = document.getElementById('firstConfirmPass').value;
  if (p1 !== p2) return alert('كلمات المرور غير متطابقة');

  const dt = getSystemDateTime();
