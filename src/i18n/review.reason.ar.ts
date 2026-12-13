/**
 * Arabic for the sentence that explains a reviewed move. The sentence is built in English by
 * review.classification.ts and stored inside saved reviews, so it is translated when shown:
 * reviews saved earlier are covered too. Every sentence it can build must match one rule here
 * (src/tests/review-reason.test.ts); an unknown one is shown as it is.
 */
const VERDICTS: Readonly<Record<string, string>> = {
  'is almost as good as the best move': 'هذه النقلة تكاد تساوي أفضل نقلة',
  'is a good move': 'هذه نقلة جيدة',
  'is an inaccuracy': 'هذه النقلة غير دقيقة',
  'is a mistake': 'هذه النقلة خطأ',
  'is a blunder': 'هذه النقلة خطأ فادح',
}

const RULES: readonly (readonly [RegExp, (...groups: string[]) => string])[] = [
  [/^There was not enough engine evidence to classify this move\.$/, () => 'لا توجد أدلة كافية من المحرك لتصنيف هذه النقلة.'],
  [/^The resulting position is a named position of the opening dataset\.$/, () => 'الوضع الناتج وضع مسمّى في قاعدة بيانات الافتتاحات.'],
  [
    /^A sound sacrifice: gives up about ([\d.]+) pawns of material and is (the|as good as the) engine’s first choice\.$/,
    (pawns, how) => `تضحية سليمة: تتنازل عن مادة تساوي نحو ${pawns} بيدق، وهي ${how === 'the' ? 'اختيار المحرك الأول' : 'بجودة اختيار المحرك الأول'}.`,
  ],
  [/^The only good move: the next best move loses (\d+%) of the expected result\.$/, (loss) => `النقلة الجيدة الوحيدة: النقلة التالية لها في الجودة تخسر ${loss} من النتيجة المتوقعة.`],
  [/^A forced mate was available and was not played\.$/, () => 'كان هناك كش مات إجباري ولم يُلعب.'],
  [/^A much faster forced mate was available\.$/, () => 'كان هناك كش مات أسرع بكثير.'],
  [/^A long forced mate was available, but this move is still completely winning\.$/, () => 'كان هناك كش مات إجباري طويل، لكن هذه النقلة ما زالت تكسب بوضوح.'],
  [/^Did not make use of the opponent’s mistake: gives back (\d+%) of the expected result\.$/, (loss) => `لم تستغل خطأ الخصم: تعيد إليه ${loss} من النتيجة المتوقعة.`],
  [/^This is the engine’s first choice\.$/, () => 'هذه اختيار المحرك الأول.'],
  [/^As good as the engine’s first choice\.$/, () => 'بجودة اختيار المحرك الأول.'],
  [
    /^This move (.+): it loses (\d+%) of the expected result compared with the best move\.$/,
    (verdict, loss) => `${VERDICTS[verdict ?? ''] ?? 'هذه النقلة ليست الأفضل'}: تخسر ${loss} من النتيجة المتوقعة مقارنةً بأفضل نقلة.`,
  ],
]

export function reviewReasonAr(reason: string): string {
  for (const [pattern, translate] of RULES) {
    const match = pattern.exec(reason)
    if (match !== null) return translate(...match.slice(1))
  }
  return reason
}
