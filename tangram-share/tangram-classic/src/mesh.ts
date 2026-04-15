import * as PIXI from "pixi.js";
import * as CLIP from "polyclip-ts";

export type Point = { x: number; y: number };
export type Polygon = Point[];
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

    for (const point of polygon) {
      centroidX += point.x;
      centroidY += point.y;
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

export function mergePolygons(polygons: Poly[]) {
  return CLIP.union(polygons);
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
function findValidVertices(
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
  return [polygon.map((point) => [point.x, point.y])];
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

/*
The implementation for finding possible snapping points is based on the answer using Minkowski difference here:
https://stackoverflow.com/questions/43915076/fitting-a-convex-polygon-into-another-polygon

"Center snapping":
The implementation only snaps to edge vertices. It does not allow snapping to an arbitrary position within the shape.
This is not only an implementation issue but also a design question. The possible snapping points depend on other pieces
and their rotations, there is no "grid" to snap to. If center snapping is wanted, this results in multi-ring shapes that are
currently not working (but could be easy to support).

Edge snapping:
Like center snapping, edge segment snapping is also questionable. It could be argued that the piece should be "snapped" to the
closest possible point inside the level shape. It would result in the pieces sliding along the edges while they are not
yet completely inside the shape. That can be implemented with relative ease based on the current implementation.

Precision issues:
Some critical issues are still arising from precision issues. 
1) Sometimes CLIP fails to calculate a difference. This happens rarely, but when it happens, snapping won't work.
It is caused by floating point precision causing weird shapes CLIP can't handle. Using an integer based clipping library would fix these.
I would look into some WebAssembly implementations, as JavaScript doesn't have integers.
2) For an illustration of the following issue, check https://adartis.fi/share/misc/IMG_485B7220DD50-1.jpeg in combination with the SO answer mentioned above.
Minkowski difference is often just a segment, or single vertices, and not an area. The CLIP library only returns areas
and will "drop out" segments and vertices that would be valid placements. Due to this, findCenterVerts is used to find "no area" segments and vertices.
This is done by looking for vertices in the minkowski sum union that are inside the level shape but are not inside the minkowski sum union (so only edge vertices).
The algorithm for doing this is the most complex and hard to understand part of the whole algorithm. I don't have an explanation for it at the moment.
If only there was an alternative to CLIP that would also return "no area" vertices, it wouldn't be needed.
*/
export function createSnappingPoints(
  block: Poly,
  fullShape: MultiPoly,
  debug: PIXI.Graphics
): Segment[] {
  debug.clear();

  let result: Segment[] = [];
  
  // Full shape can consist of multiple islands
  for (let shape of fullShape) {
    let minkowskiSum: Poly[] = minkowskiSumOfSegments(
      shape[0], // Assume single ring level shape (no hole inside). TODO: This assumption is not great. See "center snapping".
      block[0], // Assume single ring block (no hole inside)
      debug
    );

    const union = polygonUnion(minkowskiSum); // "gray area" as in the SO answer
    const diff = CLIP.difference(shape, union); // "subtract the union from P" as in the SO answer

    const verts = findValidVertices(minkowskiSum, [shape], debug);
    const centerSegments = verts.map((vert) => [vert, vert] as Segment);
    // Either it doesn't fit, or the placement options are single vertices and not an area. Check for single vertices.
    if (diff.length == 0) {
      result = [...result, ...centerSegments];
    } else {
      result = [...result, ...getSegments(diff), ...centerSegments];
    }
  }
  return result;
}

export function translate(poly: Poly, pos: { x: number; y: number }): Poly {
  return poly.map((ring) =>
    ring.map((point) => [point[0] + pos.x, point[1] + pos.y])
  );
}
