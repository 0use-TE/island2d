export const catalog = {
  bed: ['双人床', 3, 3],
  sofa: ['沙发', 3, 1],
  table: ['茶几', 2, 1],
  chair: ['木椅', 1, 1],
  plant: ['绿植', 1, 1],
  lamp: ['落地灯', 1, 1],
  book: ['书架', 2, 1],
  wall: ['隔墙', 1, 1],
};
export const door = [6, 7];
export function preset() {
  return [
    ['bed', 1, 1],
    ['plant', 0, 0],
    ['lamp', 4, 1],
    ['wall', 5, 0],
    ['wall', 5, 1],
    ['wall', 5, 2],
    ['wall', 5, 3],
    ['book', 10, 0],
    ['plant', 12, 0],
    ['sofa', 8, 2],
    ['table', 8, 4],
    ['chair', 11, 4],
    ['lamp', 7, 2],
    ['plant', 1, 6],
  ].map(([k, x, y]) => ({ k, x, y, r: 0 }));
}
export function size({ k, r }) {
  let [, w, h] = catalog[k];
  return r % 2 ? [h, w] : [w, h];
}
export function hit(a, x, y) {
  let [w, h] = size(a);
  return x >= a.x && y >= a.y && x < a.x + w && y < a.y + h;
}
export function fits(list, a) {
  if (a.style !== undefined && ![0, 1, 2].includes(a.style)) return false;
  if (!Object.hasOwn(catalog, a.k) || ![a.x, a.y, a.r].every(Number.isInteger))
    return false;
  let [w, h] = size(a);
  return (
    a.x >= 0 &&
    a.y >= 0 &&
    a.x + w <= 13 &&
    a.y + h <= 8 &&
    !hit(a, ...door) &&
    !list.some((b) => {
      let [u, v] = size(b);
      return a.x < b.x + u && a.x + w > b.x && a.y < b.y + v && a.y + h > b.y;
    })
  );
}
export function valid(list) {
  return (
    Array.isArray(list) && list.every((a, i) => a && fits(list.slice(0, i), a))
  );
}
