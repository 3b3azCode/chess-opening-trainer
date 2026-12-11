/** Public landing page and its navigation. The shape is the contract for other locales. */
export const landingEn = {
  nav: {
    skip: 'Skip to content',
    label: 'Main',
    home: 'Opening Trainer home',
    features: 'Features',
    howItWorks: 'How it works',
    signIn: 'Sign in',
    getStarted: 'Get started',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
  },
  controls: {
    language: 'Language',
    otherLanguage: 'العربية',
    theme: 'Theme',
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
  },
  gate: {
    loading: 'Loading your account',
  },
  hero: {
    eyebrow: 'Opening repertoire · Training · Analysis',
    titleTop: 'Master the opening.',
    titleBottom: 'Control the game.',
    body: 'Build your opening repertoire, train your chess memory, play against Stockfish, and understand every move you make.',
    primary: 'Get started',
    secondary: 'Explore features',
    facts: {
      engine: 'Full-strength Stockfish, right in your browser',
      memory: 'Spaced repetition for every position you train',
      languages: 'In English and Arabic',
    },
    demo: {
      tag: 'Demo',
      boardLabel: 'Demonstration board playing the Giuoco Piano line of the Italian Game',
      line: 'Italian Game · Giuoco Piano',
      book: 'Repertoire move',
      start: 'Starting position',
      next: 'Next',
      notes: [
        'White and Black at the start. Watch the main line of the Giuoco Piano unfold.',
        'Claims the centre and opens lines for the queen and the light-squared bishop.',
        'Black stakes an equal claim to the centre.',
        'Develops with tempo: the knight attacks e5.',
        'Defends e5 while developing a piece.',
        'The Italian bishop eyes f7, the square only the king defends.',
        'Black mirrors the bishop: the Giuoco Piano, the "quiet game".',
        'Prepares d4 to build a broad pawn centre.',
        'Counterattacks e4 before White can play d4 in comfort.',
        'White strikes in the centre at once.',
      ],
    },
  },
}

export type LandingMessages = typeof landingEn
