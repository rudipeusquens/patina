/** Kurze Meldung unten; mit Aktion bleibt sie länger stehen. */
let uhr = 0
export function melde(text: string, aktion?: { name: string; tun: () => void } | { name: string; href: string }) {
  const box = document.getElementById('meldung')!
  box.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }))
  if (aktion) {
    const a = 'href' in aktion ? Object.assign(document.createElement('a'), { href: aktion.href }) : Object.assign(document.createElement('button'), { type: 'button', onclick: () => { box.hidden = true; aktion.tun() } })
    a.textContent = aktion.name
    box.append(a)
  }
  box.hidden = false
  clearTimeout(uhr)
  uhr = window.setTimeout(() => (box.hidden = true), aktion ? 7000 : 3200)
}
