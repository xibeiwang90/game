// Shared solid dimensions of the house models, in local width, height, depth.
// Plant crowns remain wider than their pots so the bird can pass the leaves.
export const furnitureSize = {
  flowers: [1.88, 3, 1.88],
  console: [8.9, 8.14, 1.86],
  blocks: [4.1, 4.54, 4.1],
  smallPalm: [1.78, 4.91, 1.78],
  sofa: [11.5, 4.4, 4.4],
  chair: [5, 4.4, 4.4],
  lamp: [2, 6.4, 2],
  palm: [2.4, 7, 2.4],
  table: [5.6, 2.7, 3],
  shelf: [9.8, 8, 1.9],
  bear: [4.8, 5.9, 3.9],
  bed: [11.1, 7.2, 12.8],
  nightstand: [3.1, 6.7, 3.3],
  stove: [16.3, 9.9, 4.4],
  fridge: [5, 9, 4.6],
  dinner: [9, 5.5, 10],
  desk: [8.8, 7.6, 4.1],
  piano: [10, 7.3, 4],
  engine: [10.4, 7.1, 4.8],
  tower: [8.6, 11.4, 6],
  house: [6.8, 7.4, 6.8],
  rocket: [5, 11, 5],
  globe: [7, 8.7, 7],
  clock: [5.5, 11, 4.1],
  pot: [3.7, 8, 3.7],
  lemonTree: [4.3, 9.7, 4.3],
  cupcake: [4.9, 6.1, 4.9],
  cookie: [5.1, 5.1, 2],
  easel: [6.2, 7.9, 2.9],
  drum: [5, 4.3, 5],
  presents: [4.1, 4.5, 4.1],
  stall: [10.4, 7.2, 5.5],
  train: [10.4, 7.5, 4.8],
}

export function furnitureBody(type, y, scale = 1) {
  return {
    y,
    h: furnitureSize[type][1] * scale,
    impact: type === 'tower' || type === 'house' || type === 'stall' ? 'building' : 'furniture',
  }
}
