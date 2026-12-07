import type { playEn } from './play.en'

type PlayMessages = typeof playEn

/** Arabic catalog for Play vs Computer. */
export const playAr: PlayMessages = {
  title: 'العب ضد الحاسوب',
  subtitle: 'العب مباراة كاملة ضد Stockfish، ثم راجعها نقلة بنقلة.',
  setup: {
    colorLabel: 'العب بـ',
    white: 'الأبيض',
    black: 'الأسود',
    random: 'عشوائي',
    levelLabel: 'قوة الخصم',
    levels: {
      beginner: { name: 'مبتدئ', description: 'ينظر نقلة واحدة للأمام وكثيرًا ما يلعب نقلة ضعيفة.' },
      casual: { name: 'عادي', description: 'يرى التكتيكات البسيطة لكنه يخطئ كثيرًا.' },
      club: { name: 'لاعب نادٍ', description: 'متماسك مع زلّة من حين لآخر.' },
      strong: { name: 'قوي', description: 'يعاقب معظم الأخطاء ونادرًا ما يرتكب خطأً فادحًا.' },
      maximum: { name: 'الأقصى', description: 'Stockfish بكامل قوته يفكر لبضع ثوانٍ.' },
    },
    levelNote:
      'التصنيفات المسبوقة بـ ≈ أهداف صعوبة تقريبية وليست Elo مُقاسًا. مستويا لاعب النادي والقوي يستخدمان حدّ Elo المُعايَر الخاص بـ Stockfish. المدرّب يعمل دائمًا بكامل القوة.',
    rating: {
      approximate: (min, max) => `≈ ${min}–${max}`,
      approximateTitle: 'هدف صعوبة تقريبي، وليس تصنيف Elo مُقاسًا',
      calibrated: (elo) => `${elo} Elo`,
      calibratedTitle: 'حدّ القوة المُعايَر في Stockfish (UCI_Elo)',
      full: 'كامل القوة',
      fullTitle: 'Stockfish بلا قيود',
    },
    coachLabel: 'المدرّب',
    coachDescription: 'يعرض شريط التقييم ويقيّم كل نقلة تلعبها ويمكنه إظهار أفضل نقلة.',
    start: 'ابدأ المباراة',
  },
  game: {
    you: 'أنت',
    computer: (level) => `الحاسوب · ${level}`,
    yourMove: 'دورك',
    thinking: 'الحاسوب يفكّر…',
    moves: 'النقلات',
    takeBack: 'تراجع',
    takeBackTitle: 'تراجع عن آخر نقلة لك',
    resign: 'استسلم',
    resignAsk: 'هل تريد الاستسلام؟',
    resignYes: 'نعم، استسلم',
    resignNo: 'أكمل اللعب',
    flip: 'اقلب الرقعة',
    notLive: 'أنت تعرض وضعًا سابقًا.',
    backToGame: 'العودة إلى المباراة',
    engineProblem: (message) => `تعذّر على الحاسوب اللعب: ${message}`,
    retry: 'حاول مرة أخرى',
    coachTitle: 'المدرّب',
  },
  over: {
    win: 'فزت',
    loss: 'خسرت',
    draw: 'تعادل',
    detail: { checkmate: 'بكش مات', resign: 'استسلمت', draw: 'انتهت المباراة بالتعادل' },
    review: 'راجع هذه المباراة',
    newGame: 'مباراة جديدة',
    rematch: 'العب مجددًا',
  },
}
