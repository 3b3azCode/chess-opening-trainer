/** App pages a signed-out visitor can use: game review and the free analysis board. */
export const PUBLIC_APP_PATHS: readonly string[] = ['/analysis', '/analysis/free']

export function isPublicAppPath(pathname: string): boolean {
  return PUBLIC_APP_PATHS.includes(pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname)
}

/** Where a signed-out visitor goes for an app URL: the login form, remembering the target. */
export function loginRedirect(pathname: string, search: string, hash: string): string {
  return `/login?next=${encodeURIComponent(pathname + search + hash)}`
}
