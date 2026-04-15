import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level, LevelConfig } from "./model";
import { lerp, unlerp } from "./ExtraMath";

function coordToPosition(x: number, y: number, pointy: boolean) {
  return pointy
    ? [x * 1 + y * -0.5, (y * Math.sqrt(3)) / 2]
    : [(x * Math.sqrt(3)) / 2, y * 1 + x * 0.5];
}

function positionToCoord(x: number, y: number, pointy: boolean) {
  return pointy
    ? [x * 1 + y * 0.57735, y * 1.1547]
    : [x * 1.1547, y * 1 + x * -0.57735];
}

export function pointToCoord(
  px: number,
  py: number,
  pointy: boolean
): [number, number, string] {
  let [x, y] = positionToCoord(px, py, pointy);
  // Move to origin
  if (pointy) y += 1;
  // else y = 1.5; // Math.sqrt(3) / 2;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let orientation: string;
  if (pointy) {
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    orientation = dy > dx ? "U" : "D";
  } else {
    const dx0 = Math.abs(x - (cx + 1));
    const dy0 = Math.abs(y - (cy + 1));
    const dx1 = Math.abs(x - cx);
    const dy1 = Math.abs(y - cy);
    orientation = Math.hypot(dx0, dy0) < Math.hypot(dx1, dy1) ? "U" : "D";
  }

  return [cx, cy, orientation];
}

export function coordToIndex(
  coord: [number, number, string],
  config: LevelConfig
) {
  return coord[0] * 2 + coord[1] * config.width * 2 + (coord[2] == "U" ? 0 : 1);
}

function paintTriangle(graphic: PIXI.Graphics, tri: number[][]) {
  graphic
    .moveTo(tri[0][0], tri[0][1])
    .lineTo(tri[1][0], tri[1][1])
    .lineTo(tri[2][0], tri[2][1])
    .closePath();
  return graphic;
}

function coordToVertices(
  x: number,
  y: number,
  orientation: string,
  pointy: boolean
): [number, number][] {
  const [C_x, C_y] = coordToPosition(x, y, pointy);
  const h = Math.sqrt(3) / 2; // Height of the equilateral triangle
  let vertices: [number, number][] = [];

  if (pointy) {
    if (orientation === "D") {
      vertices = [
        [C_x + 1, C_y], // Bottom vertex
        [C_x + 0.5, C_y - h], // Top left vertex
        [C_x + 1.5, C_y - h], // Top right vertex
      ];
    } else if (orientation === "U") {
      vertices = [
        [C_x + 1 / 2, C_y - h], // Top vertex
        [C_x, C_y], // Bottom left vertex
        [C_x + 1, C_y], // Bottom right vertex
      ];
    } else {
      throw new Error("Orientation must be 'U' or 'D'");
    }
  } else {
    // orientation = "D"
    if (orientation === "D") {
      vertices = [
        [C_x, C_y],
        [C_x, C_y + 1],
        [C_x + h, C_y + 0.5],
      ];
    } else if (orientation === "U") {
      vertices = [
        [C_x, C_y + 1],
        [C_x + h, C_y + 1.5], // Bottom left vertex
        [C_x + h, C_y + 0.5], // Bottom right vertex
      ];
    } else {
      throw new Error("Orientation must be 'U' or 'D'");
    }
  }

  return vertices;
}

function paintCell(
  cell: [number, number, number],
  x: number,
  y: number,
  dir: string,
  rotation: number,
  pointy: boolean
) {
  const tri = coordToVertices(x, y, dir, pointy);
  let center: [number, number] = tri.reduce((acc, curr) => [
    acc[0] + curr[0],
    acc[1] + curr[1],
  ]);
  center = [center[0] / 3.0, center[1] / 3.0];

  for (let i = 0; i < 3; ++i)
  {
    tri[i][0] -= center[0]
    tri[i][1] -= center[1]
  }

  const graphic:PIXI.Graphics = new PIXI.Graphics();
  paintTriangle(graphic, tri)
    .fill({ color: 0xff99ff })
    .stroke({
      color: Utils.adjustHsv(0xff99ff, 1.0, 1.0, 0.8),
      width: 0.02,
      join: "round",
      alignment: 0.5,
    });

  // console.log(center)
  let angle = (dir == "U" ? Math.PI * 2 * (1 / 4) : Math.PI * 2 * (3 / 4)); // Down or up or down
  // angle += (Math.PI * 2) / 3 * rotation;
  
  for (let num of cell) {
    let offset = (num - 1) * 0.05;
    for (let i = 0; i < num; ++i) {
      graphic
        .resetTransform()
        .translateTransform(0.0, lerp(-offset, offset, unlerp(0, num - 1, i)))
        .rotateTransform(angle)
        // .translateTransform(center[0], center[1])
        .moveTo(0, 0)
        // .moveTo(0.1, 0)
        .lineTo(0.28, 0.0)
        .stroke({
          color: Utils.adjustHsv(0xff99ff, 1.0, 1.0, 0.8),
          width: 0.05,
          join: "round",
          alignment: 0.5,
          cap: "round"
        });
    }
    angle += (Math.PI * 2) / 3; // Advance one third if a full circle
  }

  graphic.resetTransform();
  graphic.rotation = (Math.PI * 2) / 3 * rotation;
  graphic.position.set(center[0], center[1])
  return graphic;
}

let cells:PIXI.Graphics[] = []

export function drawGrid(
  model: Model,
  parent: PIXI.Container,
  ct: CancellationToken
) {
  const level = model.currentLevel;
  const config = level.config;
  const w = config.width;
  const h = config.height;
  const pointy = config.pointy;
  cells = [];

  const root = parent.addChild(new PIXI.Container());
  for (let y = 0; y < h; ++y) {
    for (let x = 0; x < w; ++x) { 
      for (let dir of ["U", "D"]) {
        const index = coordToIndex([x, y, dir], config);
        // console.log(index);
        const cell = config.grid[index];
        // console.log(cell);
        const cellGraphic = paintCell(cell, x, y, dir, level.rotations[index], pointy);
        root.addChild(cellGraphic);
        cells.push(cellGraphic);
      }
    }
  }

  return root;
}


export function rotateTile(i: number, rotation:number)
{
  let cellGraphic = cells[i]
  let from = cellGraphic.rotation;
  let to = (Math.PI * 2) / 3 * rotation;
  Tween.atween(0.25, t => cellGraphic.scale = lerp(1.0, lerp(0.0, 1.0, t), t))
  // Tween.atween(0.10, t => cellGraphic.scale = lerp(0.5, 1.0, t))
  Tween.atween(0.20, t => cellGraphic.rotation = lerp(from, to, t))
}