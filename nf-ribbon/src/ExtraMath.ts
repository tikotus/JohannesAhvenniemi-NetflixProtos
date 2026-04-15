import * as PIXI from "pixi.js";

export function lerp(
  v0: number,
  v1: number,
  t: number,
  clamp: boolean = true,
): number {
  if (clamp) {
    t = Math.max(0, Math.min(1, t));
  }
  return v0 + (v1 - v0) * t;
}

export function unlerp(
  v0: number,
  v1: number,
  t: number,
  clamp: boolean = true,
): number {
  let result = (t - v0) / (v1 - v0);
  if (clamp) {
    result = Math.max(0, Math.min(1, result));
  }
  return result;
}

export function lerp2d(
  point0: PIXI.PointData,
  point1: PIXI.PointData,
  t: number,
  clamp: boolean = true,
): PIXI.PointData {
  if (clamp) {
    t = Math.max(0, Math.min(1, t));
  }
  const x = lerp(point0.x, point1.x, t, false); // We handle clamping initially, no need to clamp again
  const y = lerp(point0.y, point1.y, t, false);

  return { x, y };
}

// NOTE: This can cause skewing when matrices are rotated and scaled
export function lerpMatrix(
  mat1: PIXI.Matrix,
  mat2: PIXI.Matrix,
  t: number,
  target: PIXI.Matrix | undefined = undefined,
): PIXI.Matrix {
  if (target == undefined) target = new PIXI.Matrix();

  target.a = lerp(mat1.a, mat2.a, t);
  target.b = lerp(mat1.b, mat2.b, t);
  target.c = lerp(mat1.c, mat2.c, t);
  target.d = lerp(mat1.d, mat2.d, t);
  target.tx = lerp(mat1.tx, mat2.tx, t);
  target.ty = lerp(mat1.ty, mat2.ty, t);

  return target;
}

