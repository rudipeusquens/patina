type V3 = [number, number, number]
/** Das eine Licht: Tageslicht durch ein Fenster. form = halbe Breite und Höhe der Leuchte, Abstand, Stärke ihrer Spiegelung */
export const TAGESLICHT: { key: V3; himmel: V3; boden: V3; fuell: V3; wand: V3; form: [number, number, number, number]; fenster: number } = {
  key: [0.74, 0.76, 0.78], himmel: [0.52, 0.57, 0.63], boden: [0.17, 0.17, 0.17], fuell: [0.95, 1.05, 1.15], wand: [0.70, 0.745, 0.775], form: [0.3, 0.4, 0.95, 2.3], fenster: 0.9,
}
/** Ruhelage des Lichts; damit sind auch die Standbilder gerendert. */
export const RUHE = { kugel: [-0.42, 0.5], raum: [-0.45, 0.5] } as const satisfies Record<string, readonly [number, number]>
