/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL (Phase 7.5). Empty: guest mode. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase PUBLISHABLE (anon) key only. Secret keys are refused at runtime. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
