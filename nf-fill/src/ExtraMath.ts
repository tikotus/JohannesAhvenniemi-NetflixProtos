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
  let d = v1 - v0;
  if (d == 0.0) return v0;
  let result = (t - v0) / d;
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

export function multiply(
  mat1: PIXI.Matrix,
  mat2: PIXI.Matrix,
  target: PIXI.Matrix | undefined = undefined,
) {
  if (target == undefined) target = new PIXI.Matrix();
  target.appendFrom(mat1, mat2);
  return target;
}

export function currentTransform(
  node: PIXI.Container,
  target: PIXI.Matrix | undefined = undefined,
) {
  // console.log(node.localTransform)
  // NOTE: The point of this is that we can in theory do this without changing the position of the object: node.setFromMatrix(currentTransform(node))
  // TODO: I'm baffled that I can't just use node.worldTransform to achieve this. I might be missing some PixiJS function.
  // PIXI.updateRenderGroupTransforms(node.renderGroup.root.renderGroup)
  return multiply(
    calculateWorldTransform(node),
    node.parent.worldTransform.clone().invert(),
    target,
  );
}

/**
 * Immediately calculate the current world transform of a node.
 */
export function calculateWorldTransform(node: PIXI.Container) {
  node.updateLocalTransform()
  let matrix = node.localTransform.clone();
  while (node.parent) {
    node = node.parent
    node.updateLocalTransform()
    matrix = multiply(matrix, node.localTransform)
  }
  return matrix
}

