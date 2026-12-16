import type { ContentCatalog } from '@/openings/content-keys'

const SOURCE_CHECK = 'للتحقق من الأسماء وترتيب النقلات والحقائق التاريخية. لم يُنسخ أي نص.'

export const openingAr: ContentCatalog = {
  'opening.name': 'دفاع كارو-كان',
  'opening.description':
    'رد متين على 1.e4. يحضّر الأسود ...d5 بالنقلة ...c6، ويتحدى مركز الأبيض فورًا، ويطوّر الفيل الأبيض قبل أن يغلق الوضع بـ...e6. يعلّمك بنى البيادق السليمة والتطوير الهادئ واختيار اللحظة المناسبة لكسر البيادق.',
  'opening.objectives.0': 'تحدَّ مركز الأبيض فورًا بـ...c6 و...d5',
  'opening.objectives.1': 'طوّر فيل c8 قبل أن تلعب ...e6',
  'opening.objectives.2': 'اعرف كيف ترد على 3.Nc3 أو 3.Nd2 وعلى 3.e5 و3.exd5',
  'opening.objectives.3': 'اختر كسر البيادق المناسب للبنية: ...c5 في معظم الخطوط',
  'opening.strategicIdeas.0': 'الاحتفاظ ببيدق في المركز بعد التبادل على d5',
  'opening.strategicIdeas.1': 'في الخطوط الكلاسيكية يُبادَل الفيل ويحصل الأسود على وضع متين بلا نقاط ضعف',
  'opening.strategicIdeas.2': 'في متغير التقدّم تهاجم ...c5 قاعدة سلسلة بيادق الأبيض',
  'category.fundamentals.name': 'الأساسيات',
  'category.fundamentals.description': 'كيف ينشأ دفاع كارو-كان ولماذا يلعب الأسود ...c6 و...d5.',
  'category.classical.name': 'الخطوط الكلاسيكية',
  'category.classical.description': 'يأخذ الأسود على e4 ويطوّر الفيل إلى f5 أمام 3.Nc3 أو 3.Nd2.',
  'category.advance.name': 'متغير التقدّم',
  'category.advance.description': 'يدفع الأبيض 3.e5 ويحارب الأسود سلسلة البيادق بـ...c5.',
  'category.exchange.name': 'خطوط التبادل',
  'category.exchange.description': 'يأخذ الأبيض على d5: متغير التبادل الهادئ وهجوم بانوف بـ4.c4.',
  'source.lichess-chess-openings.usage': 'أسماء الافتتاحات ورموز ECO (الإصدار 48a8c0e733facfdc9a3723fe882e51ec28014074).',
  'source.lichess-masters.usage': 'اختيار نقلات كل خط: أكثر نقلات الأساتذة لعبًا في كل وضع. لا تُعرض أي إحصائيات.',
  'source.wikipedia-caro-kann.usage': SOURCE_CHECK,
  'source.stockfish-19.usage': 'فحص الأوضاع في نهاية الخطوط بالمحرك، والنتائج مسجلة في engine-checks.json.',
}

/** Motif tags of the Caro-Kann notes (keys: motif.<English tag>). */
export const motifsAr: ContentCatalog = {
  'motif.Preparing a central break': 'تحضير كسر في المركز',
  'motif.Counterattacking the center': 'هجوم مضاد على المركز',
  'motif.Transposition': 'انتقال',
  'motif.Developing with tempo': 'تطوير مع كسب وقت',
  'motif.Trapping a piece': 'حبس قطعة',
  'motif.Prophylaxis': 'وقاية',
  'motif.Exchanging pieces': 'تبادل القطع',
  'motif.Open file for the rook': 'عمود مفتوح للرخ',
  'motif.Developing the c8-bishop early': 'تطوير فيل c8 مبكرًا',
  'motif.Attacking the base of the pawn chain': 'مهاجمة قاعدة سلسلة البيادق',
  'motif.Recapturing toward the center': 'الاستعادة نحو المركز',
  'motif.Pin': 'تثبيت',
  'motif.Blockade': 'حصار',
  'motif.Activity for material': 'النشاط مقابل المادة',
  'motif.Outpost': 'مربع متقدم',
  'motif.Counterattack': 'هجوم مضاد',
}

/** Strategic themes of the variations (keys: theme.<English theme>), used by level-1 training hints. */
export const themesAr: ContentCatalog = {
  'theme.Challenging e4 with ...d5': 'تحدّي e4 بـ...d5',
  'theme.Keeping a pawn in the center': 'الاحتفاظ ببيدق في المركز',
  'theme.Developing the c8-bishop before ...e6': 'تطوير فيل c8 قبل ...e6',
  'theme.Giving the bishop an escape square with ...h6': 'منح الفيل مربع هروب بـ...h6',
  'theme.Trading the light-squared bishops': 'تبادل الفيلين الأبيضين',
  'theme.Solid development and castling': 'تطوير متين ثم التبييت',
  'theme.Attacking the base of the pawn chain with ...c5': 'مهاجمة قاعدة سلسلة البيادق بـ...c5',
  'theme.Pressure on d4 and e5': 'الضغط على d4 وe5',
  'theme.Recapturing toward the center with ...cxd5': 'الاستعادة نحو المركز بـ...cxd5',
  'theme.Trading the dark-squared bishops': 'تبادل الفيلين الأسودين',
  'theme.A queenside minority attack with ...b5-b4': 'هجوم الأقلية على جناح الوزير بـ...b5-b4',
  'theme.Blockading the isolated pawn on d5': 'حصار البيدق المعزول على d5',
  'theme.Pressure on d4': 'الضغط على d4',
  'theme.Trading pieces against an isolated pawn': 'تبادل القطع أمام البيدق المعزول',
  'theme.Answering a wing attack in the center': 'الرد على هجوم الجناح في المركز',
  'theme.Activity for a pawn': 'النشاط مقابل بيدق',
  'theme.Stopping the h-pawn with ...h5': 'إيقاف بيدق h بـ...h5',
  'theme.The f5 square for a knight': 'المربع f5 للحصان',
  'theme.Answering a threat with a threat': 'الرد على التهديد بتهديد',
  'theme.Using the dark squares weakened by g4 and f3': 'استغلال المربعات السوداء التي أضعفتها g4 وf3',
}
