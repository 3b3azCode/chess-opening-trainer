/** Where a signed-out visitor goes for an app URL: the login form, remembering the target. */
export function loginRedirect(pathname: string, search: string, hash: string): string {
  return `/login?next=${encodeURIComponent(pathname + search + hash)}`
}
