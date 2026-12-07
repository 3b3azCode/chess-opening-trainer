/**
 * Brings `child` into view inside `container` by changing ONLY `container.scrollTop`.
 *
 * `Element.scrollIntoView` also scrolls every scrollable ancestor (the page included), which on
 * mobile pulled the page from the board down to the move list on every navigation step.
 * Does nothing when the container does not scroll (its content fits).
 */
export function scrollIntoContainer(container: HTMLElement, child: HTMLElement, margin = 4): void {
  if (container.scrollHeight <= container.clientHeight) return
  const box = container.getBoundingClientRect()
  const item = child.getBoundingClientRect()
  const top = item.top - box.top + container.scrollTop - margin
  const bottom = item.bottom - box.top + container.scrollTop + margin
  if (top < container.scrollTop) container.scrollTop = Math.max(0, top)
  else if (bottom > container.scrollTop + container.clientHeight) container.scrollTop = bottom - container.clientHeight
}
