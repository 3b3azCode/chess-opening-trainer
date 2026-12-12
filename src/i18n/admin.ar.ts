import type { AdminMessages } from './admin.en'

const counted = (n: number, one: string, two: string, few: string, many: string): string =>
  n === 1 ? one : n === 2 ? two : `${n} ${n >= 3 && n <= 10 ? few : many}`
const people = (n: number): string => counted(n, 'حساب واحد', 'حسابان', 'حسابات', 'حسابًا')
const days = (n: number): string => counted(n, 'يوم واحد', 'يومان', 'أيام', 'يومًا')

export const adminAr: AdminMessages = {
  title: 'لوحة الإدارة',
  subtitle: 'الحسابات والاستخدام اليومي للموقع.',
  nav: 'الإدارة',
  refresh: 'تحديث',
  loading: 'جارٍ تحميل الأرقام…',
  failed: 'تعذّر تحميل الأرقام.',
  retry: 'حاول مجددًا',
  tiles: {
    users: 'الحسابات',
    usersDetail: (confirmed) => `منها ${confirmed} ببريد مؤكَّد`,
    fresh: 'جدد هذا الأسبوع',
    freshDetail: (today, month) => `${today} اليوم، ${month} خلال 30 يومًا`,
    activeToday: 'نشطون اليوم',
    activeTodayDetail: (visitors) => `فتح الموقع: ${visitors}`,
    activeWeek: 'نشطون هذا الأسبوع',
    activeWeekDetail: (month) => `${month} خلال 30 يومًا`,
  },
  activeNote: 'النشط هو من قام بفعل واحد على الأقل: مشاهدة افتتاح أو تدريب أو مباراة أو تحليل.',
  chart: {
    subtitle: (n) => `آخر ${days(n)}`,
    range: 'الفترة',
    rangeDays: days,
    metric: 'الرقم المعروض',
    date: 'التاريخ',
  },
  metrics: {
    active: 'حسابات نشطة',
    visitors: 'حسابات زارت الموقع',
    signups: 'حسابات جديدة',
    visits: 'زيارات',
    openings: 'افتتاحات شوهدت',
    trainings: 'جلسات تدريب',
    games: 'مباريات لُعبت',
    analyses: 'تحليلات',
  },
  totals: 'منذ البداية',
  users: {
    title: 'الحسابات',
    found: people,
    search: 'ابحث بالبريد أو الاسم',
    sort: 'الترتيب',
    sorts: { recent: 'آخر استخدام', newest: 'الأحدث', email: 'البريد' },
    email: 'البريد',
    joined: 'تاريخ التسجيل',
    lastDay: 'آخر استخدام',
    activeDays: 'أيام النشاط',
    never: 'لم يبدأ بعد',
    unconfirmed: 'غير مؤكَّد',
    none: 'لا يوجد حساب مطابق.',
    previous: 'السابق',
    next: 'التالي',
    page: (from, to, all) => `${from}–${to} من ${all}`,
  },
}
