import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level, LevelConfig, Tool } from "./model";
import { lerp, unlerp } from "./ExtraMath";

let cells: PIXI.Graphics[] = [];

type Coord = [number, number];
type RectSelection = [[number, number], [number, number]];

function isInRect(x: number, y: number, rect: RectSelection): boolean {
  const minX = Math.min(rect[0][0], rect[1][0]);
  const maxX = Math.max(rect[0][0], rect[1][0]);
  const minY = Math.min(rect[0][1], rect[1][1]);
  const maxY = Math.max(rect[0][1], rect[1][1]);
  return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

function createCell(
  x: number, 
  y: number, 
  level: Level, 
  previewSelection?: RectSelection
): PIXI.Container {
  const container = new PIXI.Container();
  const cell = new PIXI.Graphics();
  container.addChild(cell);

  const size = 1;
  const padding = 0.0;
  const isActive = (previewSelection && isInRect(x, y, previewSelection)) || level.areas.find(v => isInRect(x, y, v));

  if (isActive) {
    // cell.rect(-size/2 + padding, -size/2 + padding, size - padding*2, size - padding*2)
    //     .fill({ color: 0x888888 });
  } else {
    cell.rect(-size/2 + padding, -size/2 + padding, size - padding*2, size - padding*2)
        .fill({ color: 0x555555 });
    cell.rect(-size/2 + padding, -size/2 + padding, size - padding*2, size - padding*2)
        .stroke({ color: 0xacacac, width: 0.05 });
  }

  container.position = { x: x * size, y: y * size };
  return container;
}

function createNumber(
  x: number,
  y: number,
  num: number,
  level: Level,
  previewSelection?: RectSelection
): PIXI.Container {
  const container = new PIXI.Container();
  const isActive = (previewSelection && isInRect(x, y, previewSelection)) || level.areas.find(v => isInRect(x, y, v));

  const text = new PIXI.Text({
    text: num.toString(),
    style: {
      fontSize: 14,
      fontFamily: "Arial",
      fill: isActive ? 0x333333 : 0xbbbbbb,
      fontWeight: "bold",
    },
  });
  text.scale = 0.03;

  text.anchor.set(0.5);
  container.addChild(text);
  container.position = { x: x, y: y };

  return container;
}

function createArea(rect: RectSelection, minX: number, minY: number): PIXI.Container {
  const container = new PIXI.Container();
  const graphics = new PIXI.Graphics();
  container.addChild(graphics);

  // Calculate area dimensions
  const x1 = Math.min(rect[0][0], rect[1][0]) - minX;
  const x2 = Math.max(rect[0][0], rect[1][0]) - minX;
  const y1 = Math.min(rect[0][1], rect[1][1]) - minY;
  const y2 = Math.max(rect[0][1], rect[1][1]) - minY;
  const width = (x2 - x1 + 1 - 0.1);
  const height = (y2 - y1 + 1 - 0.1);

  // Draw rounded rectangle for the area
  graphics
    .scaleTransform(0.1)
    .roundRect((-0.5 + 0.05) * 10, (-0.5 + 0.05) * 10, width * 10, height * 10, 3) // HACK: Multiply by 10 for higher poly resolution
    .fill({ color: 0x888888 })
    .stroke({ color: 0xacacac, width: 0.0 });
  container.position = { x: x1, y: y1 };
  return container;
}

export function drawGrid(
  model: Model, 
  parent: PIXI.Container, 
  previewSelection?: RectSelection
) {
  const level = model.currentLevel;
  const root = parent.addChild(new PIXI.Container());

  // Find minimum x and y coordinates
  const minX = Math.min(...level.config.cells.map(coord => coord[0]));
  const minY = Math.min(...level.config.cells.map(coord => coord[1]));
  
  // Draw background cells
  for (let coord of level.config.cells) {
    root.addChild(createCell(
      coord[0] - minX, 
      coord[1] - minY, 
      model.currentLevel,
      previewSelection
    ));
  }

  // Draw existing areas
  for (let area of level.areas) {
    root.addChild(createArea(area, minX, minY));
  }

  // Draw preview area if exists
  if (previewSelection) {
    root.addChild(createArea(previewSelection, minX, minY));
  }

  // Draw numbers on top
  for (let number of level.config.numbers) {
    root.addChild(
      createNumber(
        number[0] - minX, 
        number[1] - minY, 
        number[2],
        model.currentLevel,
        previewSelection
      )
    );
  }


  return root;
}

export async function showLevelComplete(
  parent: PIXI.Container,
  ct: CancellationToken
) {
  const container = parent.addChild(new PIXI.Container());
  container.position = { x: 0, y: 600 };

  const levelComplete = container.addChild(new PIXI.Graphics());
  levelComplete.translateTransform(-200, -100);
  levelComplete
    .roundRect(0, 0, 400, 200, 20)
    .fill(0x444444)
    .stroke({ color: 0xffffff, width: 5 });
  {
    const text = container.addChild(
      new PIXI.Text({
        text: "Level Complete!",
        style: { fontSize: 42, fontFamily: "Comic Sans MS", fill: 0xffffff },
      })
    );
    text.anchor.set(0.5);
    text.position = { x: 0, y: -50 };
  }
  {
    const text = container.addChild(
      new PIXI.Text({
        text: "Next",
        style: { fontSize: 80, fontFamily: "Comic Sans MS", fill: 0xffffff },
      })
    );
    text.anchor.set(0.5);
    text.position = { x: 0, y: 20 };
  }
  await Utils.pointerDown(levelComplete, ct);
}

function eventToCoord(event: Utils.PointerEvent, container:PIXI.Container): Coord {
  return [
    Math.floor(event.localX + 0.5),
    Math.floor(event.localY + 0.5)
  ];
}

export async function selectRect(
  model: Model,
  grid: PIXI.Container,
  inpuptArea: PIXI.Container,
  ct: CancellationToken
): Promise<RectSelection> {
  const downEvent = await Utils.pointerDown(inpuptArea, ct);
  let currentCoord = eventToCoord(downEvent, inpuptArea);
  const startCoord = currentCoord;
  const cts = ct.link();
  const width = model.currentLevel.config.cells.reduce((acc, curr) => Math.max(acc, curr[0]), 0) + 1
  const height = model.currentLevel.config.cells.reduce((acc, curr) => Math.max(acc, curr[1]), 0) + 1
  
  const parent = grid.parent;
  // Initial draw with preview
  parent.removeChild(grid);
  grid = drawGrid(
    model, 
    parent, 
    [startCoord, currentCoord]
  );

  while (true) {
    const result = await Promise.race([
      (async (ct: CancellationToken) => {
        while (true) {
          const e = await Utils.pointerMove(inpuptArea, downEvent.pointerId, ct);
          const coord = eventToCoord(e, inpuptArea);
          if ((coord[0] !== currentCoord[0] || coord[1] !== currentCoord[1]) && coord[0] >= 0 && coord[0] < width && coord[1] >= 0 && coord[1] < height) {
            return coord;
          }
        }
      })(cts.token()),
      Utils.pointerUp(inpuptArea, downEvent.pointerId, cts.token()),
    ]);
    cts.cancel();
    
    parent.removeChild(grid);
    if ('pointerId' in result) {
      return [startCoord, currentCoord];
    } else {
      currentCoord = result;
      // Redraw with updated preview
      grid = drawGrid(
        model,
        parent, 
        [startCoord, currentCoord]
      );
    }
  }
}
