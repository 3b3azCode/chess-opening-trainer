import type { puzzlesEn } from './puzzles.en'

type PuzzleMessages = typeof puzzlesEn

export const puzzlesAr: PuzzleMessages = {
  title: 'الألغاز',
  subtitle: 'مواقف من الافتتاح الإيطالي في مباريات حقيقية، من قاعدة ألغاز Lichess',
  difficultyLabel: 'الصعوبة',
  difficulty: {
    all: 'الكل',
    easy: 'سهل',
    medium: 'متوسط',
    hard: 'صعب',
  },
  themeLabel: 'الفكرة',
  themes: {
    all: 'كل الأفكار',
    mate: 'كش مات',
    fork: 'شوكة',
    pin: 'تثبيت',
    sacrifice: 'تضحية',
    discoveredAttack: 'هجوم مكشوف',
    kingsideAttack: 'هجوم على جناح الملك',
    attackingF2F7: 'هجوم على f2 / f7',
    deflection: 'إبعاد',
    attraction: 'جذب',
    trappedPiece: 'قطعة محاصرة',
  },
  rating: (value) => `التقييم ${value}`,
  status: {
    opponent: 'الخصم يلعب…',
    solving: (white) => `ابحث عن أفضل نقلة ${white ? 'للأبيض' : 'للأسود'}`,
    wrong: 'ليست هذه النقلة. حاول مرة أخرى',
    keepGoing: 'صحيح. تابع',
    solvedClean: 'تم الحل',
    solvedHelped: 'تم الحل بمساعدة',
    revealed: 'تم عرض الحل',
  },
  start: 'بداية اللغز',
  earlier: 'هذا موقف سابق. انتقل إلى آخر نقلة لتلعب',
  hint: 'تلميح',
  solution: 'اعرض الحل',
  next: 'اللغز التالي',
  opening: 'الافتتاح',
  onLichess: 'افتحه على Lichess',
  stats: (solved, attempted, total) => `${solved} محلول · ${attempted} تمت تجربته · ${total} في هذا الاختيار`,
  empty: 'لا يوجد لغز بهذا الاختيار. اختر صعوبة أو فكرة أخرى.',
  source: 'الألغاز من قاعدة ألغاز Lichess (CC0)',
}
