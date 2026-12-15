import type { puzzlesEn } from './puzzles.en'

type PuzzleMessages = typeof puzzlesEn

export const puzzlesAr: PuzzleMessages = {
  title: 'الألغاز',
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
  goal: {
    mate: (moves) => `كش مات في ${moves === 1 ? 'نقلة واحدة' : moves === 2 ? 'نقلتين' : `${moves} نقلات`}`,
    queen: 'اكسب الوزير',
    material: 'اكسب أفضلية مادية',
    best: 'ابحث عن أفضل نقلة',
  },
  toMove: (white, rating) => `الدور ${white ? 'للأبيض' : 'للأسود'} · التقييم ${rating}`,
  status: {
    opponent: 'الخصم يلعب…',
    yourMove: 'دورك',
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
  retry: 'أعد المحاولة',
  onLichess: 'افتحه على Lichess',
  stats: (solved, attempted, total) => `${solved} محلول · ${attempted} تمت تجربته · ${total} في هذا الاختيار`,
  empty: 'لا يوجد لغز بهذا الاختيار. اختر صعوبة أو فكرة أخرى.',
  source: 'الألغاز من قاعدة ألغاز Lichess (CC0)',
}
