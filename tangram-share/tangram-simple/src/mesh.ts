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

  return { x: closestPoint[0], y: closestPoint[1] };
}


export function setPivot(polygon: Poly): Poly {
  const point = polygon[0][0];
  return polygon.map((ring) =>
    ring.map((p) => [p[0] - point[0], p[1] - point[1]])
  );
}


export function toClippingFormat(polygon: Polygon): Poly {
  return [polygon.map((v) => [v.point.x, v.point.y])];
}

export function findTranslation(snappingSegments: Segment[], current: Point) {
  return closestPoint(current, snappingSegments);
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

// Returns all possible offsets from current centroid that will snap each centroid to available centroids.
// In other words, returns possible offsets that will result in the piece snapping into the shape nicely.
// TODO: Currently the return type is a Segment, but is actually just a point in this implementation.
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

