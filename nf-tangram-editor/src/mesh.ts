import * as PIXI from "pixi.js";
import * as CLIP from "polyclip-ts";

export type Point = { x: number; y: number };
export type Vertex = { point: Point; color: [number, number, number, number] };
export type Polygon = Vertex[];
export type Segment = [[number, number], [number, number]];
export type Pair = [number, number];
export type Ring = [number, number][];
export type Poly = Ring[];
export type MultiPoly = Poly[];

export function round(point: Point) {
  return {
    x: Math.round(point.x * 100000) / 100000,
    y: Math.round(point.y * 100000) / 100000,
  };
}

export function getCentroid(polygons: Polygon[]): Point {
  let totalCentroidX = 0;
  let totalCentroidY = 0;
  let totalPoints = 0;

  if (polygons.length === 0) {
    throw new Error("There must be at least one polygon");
  }

  for (const polygon of polygons) {
    let centroidX = 0;
    let centroidY = 0;
    const numPoints = polygon.length;

    if (numPoints === 0) {
      continue; // Skip empty polygons
    }

    for (const vertex of polygon) {
      centroidX += vertex.point.x;
      centroidY += vertex.point.y;
    }

    centroidX /= numPoints;
    centroidY /= numPoints;

    totalCentroidX += centroidX * numPoints;
    totalCentroidY += centroidY * numPoints;
    totalPoints += numPoints;
  }

  if (totalPoints === 0) {
    throw new Error("All polygons are empty");
  }

  return {
    x: totalCentroidX / totalPoints,
    y: totalCentroidY / totalPoints,
  };
}

// Calculate the distance between two points
function distance(p1: Point, p2: Point): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

// Check if a point is on a line segment (with some tolerance)
function isPointOnLineSegment(
  p: Point,
  v1: Point,
  v2: Point,
  epsilon: number
): boolean {
  const d1 = distance(p, v1);
  const d2 = distance(p, v2);
  const lineDist = distance(v1, v2);
  return Math.abs(d1 + d2 - lineDist) < epsilon;
}

// Check if two edges are the same (with some tolerance)
function areEdgesEqual(
  v1: Point,
  v2: Point,
  u1: Point,
  u2: Point,
  epsilon: number
): boolean {
  return (
    (distance(v1, u1) < epsilon && distance(v2, u2) < epsilon) ||
    (distance(v1, u2) < epsilon && distance(v2, u1) < epsilon)
  );
}

function addVerticesOnEdges(polygons: Polygon[], epsilon: number): Polygon[] {
  const polygonsCopy = polygons.map((poly) => [
    ...poly.map((vertex) => ({ ...vertex })),
  ]);

  for (let i = 0; i < polygonsCopy.length; i++) {
    const poly1 = polygonsCopy[i];
    for (let j = 0; j < poly1.length; j++) {
      const v = poly1[j];
      for (let k = 0; k < polygonsCopy.length; k++) {
        if (i === k) continue; // Skip the same polygon
        const poly2 = polygonsCopy[k];
        for (let l = 0; l < poly2.length; l++) {
          const v2 = poly2[l];
          const v2Next = poly2[(l + 1) % poly2.length];
          if (isPointOnLineSegment(v.point, v2.point, v2Next.point, epsilon)) {
            // Insert v into poly2's vertices if it's not already there
            if (!poly2.some((p) => distance(p.point, v.point) < epsilon)) {
              poly2.splice(l + 1, 0, v);
            }
          }
        }
      }
    }
  }

  return polygonsCopy;
}
export function mergePolygons(polygons: Poly[]) {
  return CLIP.union(polygons);
}
export function mergePolygons_(
  polygons: Polygon[],
  epsilon: number = 0.00001
): Polygon[] {
  const polygonsWithAddedVertices = addVerticesOnEdges(polygons, epsilon);
  const mergedPolygons: Polygon[] = [];

  while (polygonsWithAddedVertices.length > 0) {
    const poly = polygonsWithAddedVertices.shift()!;

    let merged = false;

    for (let i = 0; i < polygonsWithAddedVertices.length; i++) {
      const poly2 = polygonsWithAddedVertices[i];
      let sharedEdgeIndex1 = -1;
      let sharedEdgeIndex2 = -1;

      for (let j = 0; j < poly.length; j++) {
        const v1 = poly[j];
        const v2 = poly[(j + 1) % poly.length];

        for (let k = 0; k < poly2.length; k++) {
          const u1 = poly2[k];
          const u2 = poly2[(k + 1) % poly2.length];

          if (areEdgesEqual(v1.point, v2.point, u1.point, u2.point, epsilon)) {
            sharedEdgeIndex1 = j;
            sharedEdgeIndex2 = k;
            break;
          }
        }

        if (sharedEdgeIndex1 !== -1 && sharedEdgeIndex2 !== -1) {
          break;
        }
      }

      if (sharedEdgeIndex1 !== -1 && sharedEdgeIndex2 !== -1) {
        const mergedVertices: Polygon = [
          ...poly.slice(0, sharedEdgeIndex1 + 1),
          ...poly2.slice(sharedEdgeIndex2 + 1),
          ...poly2.slice(0, sharedEdgeIndex2),
          ...poly.slice(sharedEdgeIndex1 + 1),
        ];

        polygonsWithAddedVertices.splice(i, 1); // Remove the merged polygon
        polygonsWithAddedVertices.unshift(mergedVertices); // Add the new merged polygon at the beginning
        merged = true;
        break;
      }
    }

    if (!merged) {
      mergedPolygons.push(poly);
    }
  }

  return mergedPolygons;
}

/**
 * Snapping
 */

function distanceSquaredToOrigin(point: Point): number {
  return point.x * point.x + point.y * point.y;
}

// Helper function to find the closest point on an edge to the origin
function closestPointOnEdgeToOrigin(p1: Point, p2: Point): Point {
  let t =
    -((p2.x - p1.x) * p1.x + (p2.y - p1.y) * p1.y) /
    ((p2.x - p1.x) * (p2.x - p1.x) + (p2.y - p1.y) * (p2.y - p1.y));

  t = Math.max(0, Math.min(1, t));
  return {
    x: p1.x + t * (p2.x - p1.x),
    y: p1.y + t * (p2.y - p1.y),
  };
}

function closestPointToOrigin(polygon: Polygon): Point {
  let closestPoint: Point = polygon[0].point;
  let closestDist = distanceSquaredToOrigin(closestPoint);

  for (let i = 1; i < polygon.length; i++) {
    let dist = distanceSquaredToOrigin(polygon[i].point);
    if (dist < closestDist) {
      closestDist = dist;
      closestPoint = polygon[i].point;
    }
  }

  // Additionally, check distances from the origin to the edges of the polygon
  /*
    for (let i = 0; i < polygon.length; i++) {
        let nextIndex = (i + 1) % polygon.length;
        let edgeClosestPoint = closestPointOnEdgeToOrigin(polygon[i], polygon[nextIndex]);
        let dist = distanceSquaredToOrigin(edgeClosestPoint);
        if (dist < closestDist) {
            closestDist = dist;
            closestPoint = edgeClosestPoint;
        }
    }
        */

  return closestPoint;
}

function closestOfPoint(origin: Point, points: Pair[]) {
  if (points.length == 0) return null;

  let closestPoint: Pair = points[0];
  let closestDist = Math.hypot(
    closestPoint[0] - origin.x,
    closestPoint[1] - origin.y
  );

  for (let i = 1; i < points.length; i++) {
    let dist = Math.hypot(points[i][0] - origin.x, points[i][1] - origin.y);
    if (dist < closestDist) {
      closestDist = dist;
      closestPoint = points[i];
    }
  }

  return { x: closestPoint[0], y: closestPoint[1] };
}

function closestPoint(point: Point, segments: Segment[]) {
  // console.log(polygons);
  if (segments.length == 0) return null;
  let closestPoint: Pair = segments[0][0];
  let closestDist = Math.hypot(
    closestPoint[0] - point.x,
    closestPoint[1] - point.y
  );

  for (let segment of segments) {
    for (let i = 0; i < segment.length; ++i) {
      let dist = Math.hypot(segment[i][0] - point.x, segment[i][1] - point.y);
      if (dist < closestDist) {
        closestDist = dist;
        closestPoint = segment[i];
      }
    }
  }

  // Additionally, check distances from the origin to the edges of the polygon
  /*
      for (let i = 0; i < polygon.length; i++) {
          let nextIndex = (i + 1) % polygon.length;
          let edgeClosestPoint = closestPointOnEdgeToOrigin(polygon[i], polygon[nextIndex]);
          let dist = distanceSquaredToOrigin(edgeClosestPoint);
          if (dist < closestDist) {
              closestDist = dist;
              closestPoint = edgeClosestPoint;
          }
      }
          */

  return { x: closestPoint[0], y: closestPoint[1] };
}

/**
 * Reflects a polygon around the origin (0,0).
 */
function reflectPolygon(polygon: Polygon): Polygon {
  return polygon.map((v) => ({
    color: v.color,
    point: { x: -v.point.x, y: -v.point.y },
  }));
}

/**
 * Adds two points (vector addition).
 */
function addPoints(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

function crossProduct(p0: Pair, p1: Pair, p2: Pair): number {
  return (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
}

/**
 * Function to find the convex hull using Graham scan algorithm
 */
function convexHull(points: Pair[]): Pair[] {
  if (points.length < 3) return points;

  // Sort points lexicographically (by x, then by y)
  points.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));

  const lowerHull: Pair[] = [];
  for (let i = 0; i < points.length; i++) {
    while (
      lowerHull.length >= 2 &&
      crossProduct(
        lowerHull[lowerHull.length - 2],
        lowerHull[lowerHull.length - 1],
        points[i]
      ) <= 0
    ) {
      lowerHull.pop();
    }
    lowerHull.push(points[i]);
  }

  const upperHull: Pair[] = [];
  for (let i = points.length - 1; i >= 0; i--) {
    while (
      upperHull.length >= 2 &&
      crossProduct(
        upperHull[upperHull.length - 2],
        upperHull[upperHull.length - 1],
        points[i]
      ) <= 0
    ) {
      upperHull.pop();
    }
    upperHull.push(points[i]);
  }

  // Remove the last point of each half because it's repeated at the beginning of the other half
  lowerHull.pop();
  upperHull.pop();

  return lowerHull.concat(upperHull);
}

/**
 * Convert Pair[] to a convex Poly
 */
function toConvexPolygon(pairs: Pair[]): Poly {
  const hullPoints = convexHull(pairs);
  return [hullPoints];
}

/**
 * Computes the Minkowski sum of a line segment and a polygon.
 */
function minkowskiSum(segment: Ring, polygon: Ring): Poly {
  const [a, b] = segment;
  const points: Pair[] = [];

  polygon.forEach((p) => {
    points.push([a[0] - p[0], a[1] - p[1]]);
    points.push([b[0] - p[0], b[1] - p[1]]);
  });

  return toConvexPolygon(points);
}

function convex(poly: Poly) {}

function minkowskiSumOfSegments(
  ring: Ring,
  polygonB: Ring,
  debug: PIXI.Graphics
) {
  const segments = [];
  for (let i = 0; i < ring.length; ++i) {
    segments.push([ring[i], ring[(i + 1) % ring.length]]);
  }

  return segments.map((segment) => minkowskiSum(segment, polygonB));
}

function polygonUnion(polys: Poly[]) {
  let unionResult: MultiPoly = [];
  polys.forEach((poly) => {
    unionResult =
      unionResult.length === 0 ? [poly] : CLIP.union(unionResult, poly);
  });

  return unionResult[0];
}

/**
 * Function to subtract a polygon from another
 */
function subtractPolygon(polygonP: Poly, subtractPoly: Poly[]) {
  return CLIP.difference([polygonP], subtractPoly);
}

/**
 * Function to check if a point is inside a ring using the Ray-Casting algorithm
 * @param point - the point to check [x, y]
 * @param ring - the ring (array of [x, y] pairs) in which to check if the point lies
 * @returns boolean - true if the point is inside the ring, otherwise false
 */
function isPointInRing(point: Pair, ring: Ring): boolean {
  let x = point[0],
    y = point[1];
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0],
      yi = ring[i][1];
    const xj = ring[j][0],
      yj = ring[j][1];
    if (xi == point[0] && yi == point[1]) return true;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }

  return inside;
}

/**
 * Function to check if a point is inside a polygon (including holes)
 * @param point - the point to check [x, y]
 * @param polygon - the polygon (array of rings) in which to check if the point lies
 * @returns boolean - true if the point is inside the polygon, otherwise false
 */
function isPointInPolygon(point: Pair, polygon: Poly): boolean {
  if (!isPointInRing(point, polygon[0])) return false;
  // Check if the point is in any hole
  for (let i = 1; i < polygon.length; i++) {
    if (isPointInRing(point, polygon[i])) return false;
  }
  return true;
}

/**
 * Function to check if a point is inside a MultiPolygon
 * @param point - the point to check [x, y]
 * @param multiPolygon - the MultiPolygon (array of polygons) in which to check if the point lies
 * @returns boolean - true if the point is inside the MultiPolygon, otherwise false
 */
function isPointInMultiPolygon(point: Pair, multiPolygon: MultiPoly): boolean {
  for (let polygon of multiPolygon) {
    if (isPointInPolygon(point, polygon)) {
      return true;
    }
  }
  return false;
}

/**
 * Function to check if any edges intersect
 * @param p1 - start point of the first line [x, y]
 * @param p2 - end point of the first line [x, y]
 * @param q1 - start point of the second line [x, y]
 * @param q2 - end point of the second line [x, y]
 * @returns boolean - true if the lines intersect, otherwise false
 */
function doLinesIntersect(p1: Pair, p2: Pair, q1: Pair, q2: Pair): boolean {
  function orientation(p: Pair, q: Pair, r: Pair): number {
    let val = (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
    if (val === 0) return 0; // collinear
    return val > 0 ? 1 : 2; // clock or counterclock wise
  }

  let o1 = orientation(p1, p2, q1);
  let o2 = orientation(p1, p2, q2);
  let o3 = orientation(q1, q2, p1);
  let o4 = orientation(q1, q2, p2);
  if (o1 !== o2 && o3 !== o4) return true;

  return false;
}

/**
 * Function to check if two polygons intersect
 * @param polygonA - the first polygon
 * @param polygonB - the second polygon
 * @returns boolean - true if the polygons intersect, otherwise false
 */
function doPolygonsIntersect(polygonA: Poly, polygonB: Poly): boolean {
  for (let i = 0; i < polygonA[0].length; i++) {
    let a1 = polygonA[0][i];
    let a2 = polygonA[0][(i + 1) % polygonA[0].length];

    for (let j = 0; j < polygonB[0].length; j++) {
      let b1 = polygonB[0][j];
      let b2 = polygonB[0][(j + 1) % polygonB[0].length];

      if (doLinesIntersect(a1, a2, b1, b2)) return true;
    }
  }

  return false;
}

/**
 * Function to check if Polygon B is completely inside MultiPolygon A
 * @param multiPolygonA - the MultiPolygon A (the containing polygon)
 * @param polygonB - the Polygon B (the contained polygon)
 * @returns boolean - true if Polygon B is completely inside MultiPolygon A, otherwise false
 */
function isPolygonInsideMultiPolygon(
  multiPolygonA: MultiPoly,
  polygonB: Poly
): boolean {
  // Check if all vertices of Polygon B are inside MultiPolygon A
  for (let ring of polygonB) {
    for (let point of ring) {
      if (!isPointInMultiPolygon(point, multiPolygonA)) {
        return false;
      }
    }
  }

  // Check if there are no intersections between Polygon B and any Polygon in MultiPolygon A
  for (let polygonA of multiPolygonA) {
    if (doPolygonsIntersect(polygonA, polygonB)) {
      return false;
    }
  }

  return true;
}

function isContiguousSubsequence(block: Ring, shape: MultiPoly) {
  for (let poly of shape) {
    for (let ring of poly) {
      const ringLen = ring.length;
      const blockLen = block.length;

      // Double the sequence to handle circular wrapping
      const ringDoubled = ring.concat(ring);

      // Check for contiguous subsequence
      for (let i = 0; i < ringLen; i++) {
        if (
          ringDoubled.slice(i, i + blockLen).every((pair, index) => {
            return pair[0] === block[index][0] && pair[1] === block[index][1];
          })
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/*
function findPlacement(shape:MultiPoly, block:Poly, debug:PIXI.Graphics)
{
    const points: Pair[] = [];
    for (let polyA of shape) {
      for (let ringA of polyA) {
        for (let pointA of ringA) {
          for (let ringB of block) {
            for (let pointB of ringB) {
              points.push([pointA[0] - pointB[0], pointA[1] - pointB[1]]);
            }
          }
        }
      }
    }

    let point = points[0];
    {
      debug.circle(point[0], point[1], 0.1).fill(0xff00ff);
      const movedBlock: Poly = [
        block[0].map((p) => [p[0] + point[0], p[1] + point[1]]),
      ];
      for (let ring of movedBlock) {
        debug.moveTo(ring[0][0], ring[0][1]);
        for (let p of ring) {
          debug.lineTo(p[0], p[1]);
          // debug.circle(p[0], p[1], 0.1).fill(0xffff00);
        }
        debug.closePath();
        debug.stroke({ width: 0.1, color: 0xff00ff });
      }
      if (isContiguousSubsequence(movedBlock, shape)) {
        console.log("Is inside");
        debug.circle(point[0], point[1], 0.1).fill(0xff00ff);
        return point;
      }
    }
    return null;

    // Check if B is a contiguous subsequence of A
    for (let poly of shape)
    {
        if (isContiguousSubsequence(block, poly))
            return true;
    }
    return false;
}
*/

function findPlacement(shape: MultiPoly, block: Poly, debug: PIXI.Graphics) {
  // Calculate Minkowski difference
  const points: Pair[] = [];
  for (let polyA of shape) {
    for (let ringA of polyA) {
      for (let pointA of ringA) {
        for (let ringB of block) {
          for (let pointB of ringB) {
            points.push([pointA[0] - pointB[0], pointA[1] - pointB[1]]);
          }
        }
      }
    }
  }

  const validPoints = [];
  for (let point of points) {
    // debug.circle(point[0], point[1], 0.1).fill(0xff00ff);
    const movedBlock: Poly = [
      block[0].map((p) => [p[0] + point[0], p[1] + point[1]]),
    ];
    /*
    for (let ring of movedBlock) {
      debug.moveTo(ring[0][0], ring[0][1]);
      for (let p of ring) {
        debug.lineTo(p[0], p[1]);
        // debug.circle(p[0], p[1], 0.1).fill(0xffff00);
      }
      debug.closePath();
      debug.stroke({ width: 0.1, color: 0xff00ff });
    }
      */
    if (isPolygonInsideMultiPolygon(shape, movedBlock)) {
      // debug.circle(point[0], point[1], 0.1).fill(0xff00ff);
      validPoints.push(point);
    }
  }
  return validPoints;
}

export function setPivot(polygon: Poly): Poly {
  const point = polygon[0][0];
  return polygon.map((ring) =>
    ring.map((p) => [p[0] - point[0], p[1] - point[1]])
  );
}

function getSegmentIntersection(
  p1: Pair,
  p2: Pair,
  q1: Pair,
  q2: Pair
): Pair | null {
  const [x1, y1] = p1;
  const [x2, y2] = p2;
  const [x3, y3] = q1;
  const [x4, y4] = q2;

  const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
  if (denom === 0) return null; // Parallel or coincident

  const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
  const ub = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;

  if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
    const x = x1 + ua * (x2 - x1);
    const y = y1 + ua * (y2 - y1);
    return [x, y];
  }

  return null;
}

/**
 * Finds a point in polygons (MultiPoly) that is inside a shape (MultiPoly)
 * but not inside any of the polygons in the polygons MultiPoly, though it can be on the edge.
 * @param polygons The MultiPoly containing the polygons.
 * @param shape The MultiPoly representing the shape.
 * @returns A point (Pair) that satisfies the conditions, or null if none is found.
 */
function findCenterVerts(
  polygons: MultiPoly,
  shape: MultiPoly,
  debug: PIXI.Graphics
) {
  function findSegmentIntersections(polygons: MultiPoly): Pair[] {
    const intersections: Pair[] = [];

    for (const polygon of polygons) {
      for (const ring of polygon) {
        const len = ring.length;
        for (let i = 0; i < len; i++) {
          const p1 = ring[i];
          const p2 = ring[(i + 1) % len];

          for (const polygon2 of polygons) {
            for (const ring2 of polygon2) {
              const len2 = ring2.length;
              for (let j = 0; j < len2; j++) {
                const q1 = ring2[j];
                const q2 = ring2[(j + 1) % len2];

                const intersection = getSegmentIntersection(p1, p2, q1, q2);
                if (intersection) {
                  intersections.push(intersection);
                }
              }
            }
          }
        }
      }
    }

    return intersections;
  }

  // Internal helper function to check if a point is inside a polygon using the ray-casting algorithm
  function isPointInPolygon(
    point: Pair,
    polygon: Poly,
    includeEdge: boolean
  ): boolean {
    function isPointOnSegment(p: Pair, v1: Pair, v2: Pair) {
      const d1 = Math.hypot(p[0] - v1[0], p[1] - v1[1]);
      const d2 = Math.hypot(p[0] - v2[0], p[1] - v2[1]);
      const lineDist = Math.hypot(v1[0] - v2[0], v1[1] - v2[1]);
      const dist = Math.abs(d1 + d2 - lineDist);
      // console.log(dist)
      return dist < 0.001;
    }

    let [x, y] = point;
    let inside = false;

    for (let ring of polygon) {
      let len = ring.length;
      for (let i = 0, j = len - 1; i < len; j = i++) {
        let [xi, yi] = ring[i];
        let [xj, yj] = ring[j];
        if (isPointOnSegment(point, ring[i], ring[j])) {
          return includeEdge;
        }
        let intersect =
          yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }
    }

    return inside;
  }

  // Internal helper function to check if a point is inside a MultiPoly
  function isPointInMultiPolygon(
    point: Pair,
    multiPolygon: MultiPoly,
    allowEdge: boolean
  ) {
    for (let polygon of multiPolygon) {
      if (isPointInPolygon(point, polygon, allowEdge)) {
        return true;
      }
    }
    return false;
  }

  const results = [];
  const intersectionPoints = findSegmentIntersections(polygons);

  // Iterate through all points in the shape MultiPoly
  for (let polygon of polygons) {
    for (let ring of polygon) {
      for (let point of [...ring, ...intersectionPoints]) {
        // console.log(point);
        // debug.circle(point[0], point[1], 0.1).fill(0xffff00);
        if (isPointInMultiPolygon(point, shape, true)) {
          // Check if the point is inside the shape and not inside the polygons
          if (!isPointInMultiPolygon(point, polygons, false)) {
            // console.log(point);
            results.push(point);
          }
        }
      }
    }
  }

  // TODO: Go through all segments, and if two valid vertices lie on the segment, return the two vertices as a segment.

  // Return null if no suitable point is found
  return results;
}

export function toClippingFormat(polygon: Polygon): Poly {
  return [polygon.map((v) => [v.point.x, v.point.y])];
}

export function findTranslation(snappingSegments: Segment[], current: Point) {
  return closestPoint(current, snappingSegments);
}

export function getSegments(multiPolygon: MultiPoly): Segment[] {
  const segments: Segment[] = [];

  for (const polygon of multiPolygon) {
    for (const ring of polygon) {
      const ringLength = ring.length;
      for (let i = 0; i < ringLength; i++) {
        const start: Pair = ring[i];
        const end: Pair = ring[(i + 1) % ringLength];
        segments.push([start, end]);
      }
    }
  }

  return segments;
}

export function removeCentroids(
  from: [number, number, number][],
  remove: [number, number, number][]
) {
  const remaining = [];
  for (let centroid of from) {
    if (!containsCentroid(remove, centroid)) {
      remaining.push(centroid);
    }
  }
  return remaining;
}

export function containsCentroid(
  centroids: [number, number, number][],
  testCentroid: [number, number, number]
) {
  for (let centroid of centroids) {
    const dist = Math.hypot(
      centroid[0] - testCentroid[0],
      centroid[1] - testCentroid[1]
    );
    if (dist < 0.0001 && centroid[2] == testCentroid[2]) {
      return true;
    }
  }
  return false;
}

export function createGridSnappingPoints(
  centroid: Point,
  centroids: [number, number, number][],
  availableCentroids: [number, number, number][]
): Segment[] {
  const resultPoints: [number,number][] = [];
  const testCentroid = centroids[0];

  for (const snapCentroid of availableCentroids) {
    const dist = [
      snapCentroid[0] - testCentroid[0],
      snapCentroid[1] - testCentroid[1],
    ];

    let doesSnap = true;
    for (const offsettedCentroid of centroids.map((v): [number, number, number] => [
      v[0] + dist[0],
      v[1] + dist[1],
      v[2]
    ])) {
      if (!containsCentroid(availableCentroids, offsettedCentroid)) {
        doesSnap = false;
        break;
      }
    }

    if (doesSnap)
    {
      resultPoints.push([centroid.x + dist[0], centroid.y + dist[1]])
    }
  }

  return resultPoints.map(v => [v, v]);
}

export function createSnappingPoints(
  block: Poly,
  fullShape: MultiPoly,
  debug: PIXI.Graphics
): Segment[] {
  // console.log(fullShape)
  debug.clear();
  let colors = [
    0xff00ff, 0x0000ff, 0x00ffff, 0xff0000, 0x00ff00, 0xffffff, 0xffffff,
  ];

  // const polygon = setPivot(block);
  let result: Segment[] = [];
  for (let shape of fullShape) {
    let minkowskiSum: Poly[] = minkowskiSumOfSegments(
      shape[0],
      block[0],
      debug
    );
    /*
  for (let polygon of shape)
  {
    console.log(polygon)
    minkowskiSum = [...minkowskiSum, ...minkowskiSumOfSegments(polygon[0], block[0], debug)];
  }
    */
    const union = polygonUnion(minkowskiSum);
    const diff = CLIP.difference(shape, union);

    /*
    for (let ring of shape) {
      // console.log(ring)
      debug.moveTo(ring[0][0], ring[0][1]);
      for (let p of ring) {
        debug.lineTo(p[0], p[1]);
        // debug.circle(p[0], p[1], 0.1).fill(0xffff00);
      }
      debug.closePath();
      debug.stroke({ width: 0.05, color: colors[0], alignment: 1 });
    }
    colors.splice(0, 1);
    */

    /*
  for (let ring of union) {
    debug.moveTo(ring[0][0], ring[0][1]);
    for (let p of ring) {
      debug.lineTo(p[0], p[1]);
      // debug.circle(p[0], p[1], 0.1).fill(0xffff00);
    }
    debug.closePath();
    debug.stroke({ width: 0.1, color: 0xff00ff });
  }

  for (let poly of minkowskiSum) {
    for (let ring of poly) {
    debug.moveTo(ring[0][0], ring[0][1]);
    for (let p of ring) {
      debug.lineTo(p[0], p[1]);
      // debug.circle(p[0], p[1], 0.1).fill(0xffff00);
    }
    debug.closePath();
    debug.stroke({ width: 0.1, color: 0xff00ff });
  }}
    */

    const verts = findCenterVerts(minkowskiSum, [shape], debug);
    const centerSegments = verts.map((vert) => [vert, vert] as Segment);
    // Either it doesn't fit, or the placement options are single vertices and not an area. Check for single vertices.
    if (diff.length == 0) {
      result = [...result, ...centerSegments];
      // return centerSegments;
    } else {
      // console.log(diff)
      // for (let poly of union) {
      /*
    for (let poly of diff) {
      for (let ring of poly) {
        debug.moveTo(ring[0][0], ring[0][1]);
        for (let p of ring) {
          debug.lineTo(p[0], p[1]);
          // debug.circle(p[0], p[1], 0.1).fill(0xffff00);
        }
        debug.closePath();
        debug.stroke({ width: 0.1, color: 0xff00ff });
      }
    }
*/
      // }
      result = [...result, ...getSegments(diff), ...centerSegments];
      // return closestPoint(current, diff);
    }

    /*
    console.log(diff)
    console.log("Foo")
    if (diff) {
        debug.clear();
        for (let poly of diff) {
            for (let ring of poly)
            {
                for (let p of ring)
                {
                    debug.circle(p[0], p[1], 0.1).fill(0xffff00);
                }
            }
        }
        // drawPolygonShape(area, debug).fill(0xffff00)
    }
        
  // console.log(area)
  return null;
  */
  }
  return result;
}

export function translate(poly: Poly, pos: { x: number; y: number }): Poly {
  return poly.map((ring) =>
    ring.map((point) => [point[0] + pos.x, point[1] + pos.y])
  );
}
