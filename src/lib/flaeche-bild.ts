import type { Form } from '../material/daten'
declare const __BILDSTAND__: string
/** ?v= ändert sich nur, wenn die Bilder neu erzeugt wurden: So darf der Browser sie dauerhaft behalten */
export const standbild = (id: string, f: Form) => `${import.meta.env.BASE_URL}bilder/${id}-${f === 'kugel' ? 'kugel' : 'vase'}.webp?v=${__BILDSTAND__}`
