// Reuse the same lenses across power states, including the case where
// emergency boarding permission survives a temporary loss of shore power.
const grid = [-12.88, 1.64, -48.95, -0.27, 0.12]
const ramp = [2, 1.64, -66.8, 0, 0.12]
const quay = [-13, 1.64, -45, -0.44, 0.15]
export const pierViews = {
  yard: [-51, 1.64, -12.7, -0.79, 0.12],
  stack: [-41.5, 1.64, -26.5, 0.12, 0.12],
  doors: [-45.85, 1.64, -29.67, 0.32, -0.04],
  order: [-39.84, 1.64, -55.45, -0.44, -0.21],
  quay,
  grid,
  ramp,
  winch: [-6.4, 1.64, -70.4, 0.52, -0.08],
  'quay-live': quay,
  'quay-trip': quay,
  'quay-restored': quay,
  'grid-live': grid,
  'grid-trip': grid,
  'grid-restored': grid,
  'ramp-live': ramp,
  'ramp-trip': ramp,
  'ramp-restored': ramp,
  'ramp-open': ramp,
  'ramp-backup': ramp,
  'ramp-return': ramp,
}
