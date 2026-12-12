import type { SettingsMessages } from './settings.en'

export const settingsAr: SettingsMessages = {
  title: 'الإعدادات',
  subtitle: 'كل تغيير يُطبَّق فورًا ويُحفظ تلقائيًا.',
  savedAccount: 'هذه الإعدادات تنتقل مع حسابك إلى أجهزتك الأخرى.',
  savedDevice: 'هذه الإعدادات محفوظة في هذا المتصفح.',
  preview: {
    title: 'معاينة مباشرة',
    hint: 'هذه رقعة حقيقية: حرّك القطع، أو اسحب بالزر الأيمن للرسم.',
    reset: 'إعادة ضبط المعاينة',
  },
  appearance: {
    title: 'المظهر',
    theme: 'السمة',
    dark: 'داكن',
    light: 'فاتح',
    language: 'اللغة',
    backdrop: 'القطع الطائرة في الرئيسية',
    backdropHint: 'الخلفية ثلاثية الأبعاد المتحركة في الصفحة الرئيسية.',
  },
  board: {
    title: 'الرقعة والقطع',
    colors: 'ألوان الرقعة',
    themes: { green: 'أخضر', brown: 'بني', blue: 'أزرق', gray: 'رمادي' },
    pieces: 'شكل القطع',
    pieceSets: { cburnett: 'كلاسيكي', modern: 'حديث' },
    coordinates: 'الإحداثيات',
    coordinatesHint: 'الحروف والأرقام على حافة الرقعة.',
    legalMoves: 'نقاط النقلات القانونية',
    legalMovesHint: 'إظهار المربعات التي يمكن للقطعة المختارة الانتقال إليها.',
  },
  arrows: {
    title: 'الأسهم والدوائر',
    hint: 'انقر بالزر الأيمن على مربع لرسم دائرة، واسحب بالزر الأيمن لرسم سهم.',
    colors: {
      green: { name: 'أخضر', use: 'الزر الأيمن' },
      red: { name: 'أحمر', use: 'Shift + الزر الأيمن' },
      orange: { name: 'برتقالي', use: 'Ctrl + الزر الأيمن' },
      blue: { name: 'أزرق', use: 'Alt + الزر الأيمن، وأسهم Stockfish' },
    },
    opacity: 'درجة الوضوح',
    arrowWidth: 'سُمك السهم',
    circleWidth: 'سُمك الدائرة',
    reset: 'إعادة ضبط الأسهم والدوائر',
  },
  sound: {
    title: 'الصوت',
    pieces: 'أصوات القطع',
    piecesHint: 'النقلات والأسر والكش والتبييت.',
  },
}
