/** Public landing page and its navigation. The shape is the contract for other locales. */
export const landingEn = {
  nav: {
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
    titleTop: 'Master the opening.',
    titleBottom: 'Control the game.',
    body: 'Build your opening repertoire, train your chess memory, play against Stockfish, and understand every move you make.',
    primary: 'Get started',
    secondary: 'Explore features',
  },
}

export type LandingMessages = typeof landingEn
