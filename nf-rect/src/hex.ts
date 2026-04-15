export const size = 0.5;

// NOTE: Takes double format coords
export function hexToPosition(x: number, y: number, size) {
  var x = ((size * Math.sqrt(3)) / 2) * x;
  var y = ((size * 3) / 2) * y;
  return { x, y };
}

export function hexToPositionAxial(q: number, r: number, size) {
  var double = axialToDouble(q, r);
  return hexToPosition(double.x, double.y, size);
}

export function axialToDouble(q: number, r: number) {
  var col = 2 * q + r;
  var row = r;
  return { x: col, y: row };
}

export function doubleToAxial(q: number, r: number) {
  var col = 2 * q + r;
  var row = r;
  return { x: col, y: row };
}

export function cubeRound(_q: number, _r: number, _s: number) {
  let q = Math.round(_q);
  let r = Math.round(_r);
  let s = Math.round(_s);

  const q_diff = Math.abs(q - _q);
  const r_diff = Math.abs(r - _r);
  const s_diff = Math.abs(s - _s);

  if (q_diff > r_diff && q_diff > s_diff) q = -r - s;
  else if (r_diff > s_diff) r = -q - s;
  else s = -q - r;

  return { q, r };
}

export function positionToCoord(x: number, y: number, pointy: boolean) {
  if (pointy) {
    let q = ((Math.sqrt(3) / 3) * x - (1 / 3) * y) / size;
    let r = ((2 / 3) * y) / size;
    const axialCoord = cubeRound(q, r, -q - r);
    return axialCoord;
  } else {
    throw new Error("Not implemented");
  }
}

// Calculate bounding box
export function gridSize(coords: [number, number][], pointy: boolean) {
  let xMinGlobal: number | undefined = undefined;
  let yMinGlobal: number | undefined = undefined;
  let xMaxGlobal: number | undefined = undefined;
  let yMaxGlobal: number | undefined = undefined;
  for (let coord of coords) {
    if (pointy) {
      let xMin = coord[0] - Math.sqrt(3) * size;
      let yMin = coord[1] - 2 * size;
      let xMax = coord[0] + Math.sqrt(3) * size;
      let yMax = coord[1] + 2 * size;
      if (xMinGlobal == undefined || xMin < xMinGlobal) xMinGlobal = xMin;
      if (yMinGlobal == undefined || yMin < yMinGlobal) yMinGlobal = yMin;
      if (xMaxGlobal == undefined || xMax > xMaxGlobal) xMaxGlobal = xMax;
      if (yMaxGlobal == undefined || yMax > yMaxGlobal) yMaxGlobal = yMax;
    } else {
      throw new Error("Not implemented");
    }
  }
}

export function distanceAxial(qa, ra, qb, rb) {
  return (
    (Math.abs(qa - qb) + Math.abs(qa + ra - qb - rb) + Math.abs(ra - rb)) / 2
  );
}
