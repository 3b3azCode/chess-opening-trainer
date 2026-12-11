import { useEffect } from 'react'
import { useI18n } from '@/i18n'

const APP_TITLE = 'Chess Opening Trainer'

function setMeta(selector: string, content: string): () => void {
  const element = document.head.querySelector<HTMLMetaElement>(selector)
  if (element === null) return () => {}
  const previous = element.content
  element.content = content
  return () => {
    element.content = previous
  }
}

/** Localised title, description and Open Graph text while the landing page is shown. */
export function useLandingMeta(): void {
  const { m } = useI18n()
  const { title, description } = m.landing.meta
  useEffect(() => {
    document.title = title
    const restore = [
      setMeta('meta[name="description"]', description),
      setMeta('meta[property="og:title"]', title),
      setMeta('meta[property="og:description"]', description),
    ]
    return () => {
      document.title = APP_TITLE
      restore.forEach((undo) => undo())
    }
  }, [title, description])
}
