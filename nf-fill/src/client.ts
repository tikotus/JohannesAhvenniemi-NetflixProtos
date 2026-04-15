import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level, LevelConfig, Tool } from "./model";
import { lerp, unlerp } from "./ExtraMath";
import * as Hex from "./hex";

let cells: PIXI.Graphics[] = [];

const dotLayouts = [
  [[0, 0]],
  [
    [0.25, 0.25],
    [-0.25, -0.25],
  ],
  [
    [-0.3, -0.3],
    [0, 0],
    [0.3, 0.3],
  ],
  [
    [-0.25, -0.25],
    [-0.25, 0.25],
    [0.25, 0.25],
    [0.25, -0.25],
  ],
  [
    [-0.3, -0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [0.3, 0.3],
    [0, 0],
  ],
  [
    [-0.3, -0.3],
    [0.3, -0.3],
    [-0.3, 0.0],
    [0.3, 0.0],
    [-0.3, 0.3],
    [0.3, 0.3],
  ],
  [
    [-0.3, -0.3],
    [0.3, -0.3],
    [0.0, 0.0],
    [-0.3, 0.3],
    [0.3, 0.3],
    [-0.4, 0.0],
    [0.4, 0.0],
  ],
];

export function countFilledNeighbors(
  q: number,
  r: number,
  cellStates: [number, number, number][]
) {
  return cellStates.filter(
    (v) => Hex.distanceAxial(q, r, v[0], v[1]) <= 1 && v[2] == 1
  ).length;
}

export function countEmptyNeighbors(
  q: number,
  r: number,
  coords: [number, number][],
  cellStates: [number, number, number][]
) {
  const neighbors = cellStates.filter(
    (v) => Hex.distanceAxial(q, r, v[0], v[1]) <= 1
  );
  const emptyStates = neighbors.filter((v) => v[2] == 0).length;
  const cellsMissingState = 7 - neighbors.length;
  return emptyStates + cellsMissingState;
}

function countCrossedNeighbors(
  q: number,
  r: number,
  cellStates: [number, number, number]
) {
  return cellStates.filter(
    (v) => Hex.distanceAxial(q, r, v[0], v[1]) <= 1 && v[2] == 2
  ).length;
}

function createCell(
  q: number,
  r: number,
  pointy: boolean,
  level: Level
): PIXI.Container {
  function drawHexShape(graphics, pointy: boolean) {
    if (!pointy) throw new Error("Not implemented");
    return graphics
      .moveTo(0.0, 0.5)
      .lineTo(0.433, 0.25)
      .lineTo(0.433, -0.25)
      .lineTo(0, -0.5)
      .lineTo(-0.433, -0.25)
      .lineTo(-0.433, 0.25)
      .closePath();
  }

  const container = new PIXI.Container();
  const cellState = level.cellStates.find((v) => v[0] == q && v[1] == r);
  const isFilled = cellState && cellState[2] == 1;
  const isCrossed = cellState && cellState[2] == 2;
  const hex = new PIXI.Graphics();
  container.addChild(hex);

  if (isFilled) {
    drawHexShape(hex, pointy).fill({ color: 0xbbbbbb });
  } else if (isCrossed) {
    drawHexShape(hex, pointy).fill({ color: 0x222222 });
  } else {
    drawHexShape(hex, pointy).fill({ color: 0x555555 });
  }

  drawHexShape(hex, pointy).stroke({ color: 0xacacac, width: 0.05 });
  container.position = Hex.hexToPositionAxial(q, r, Hex.size);

  return container;
}

function createNumber(
  q: number,
  r: number,
  level: Level,
  num: number
): PIXI.Container {
  const container = new PIXI.Container();
  const filledNeighbors = countFilledNeighbors(q, r, level.cellStates);
  const dots = container.addChild(new PIXI.Graphics());
  dots.scale = 0.5;
  const dotLayout = dotLayouts[num- 1];
  for (let i = 0; i < num; ++i) {
    const [x, y] = dotLayout[i];

    if (filledNeighbors > num) {
      dots.circle(x, y, 0.1).fill({ color: 0xbb0000 });
    } else if (filledNeighbors == num) {
      dots.circle(x, y, 0.1).fill({ color: 0xdddddd });
    } else if (filledNeighbors > i) {
      dots.circle(x, y, 0.1).fill({ color: 0xdddddd });
    } else {
      dots
        .circle(x, y, 0.1)
        .fill({ color: 0x444444 })
        .stroke({ color: 0xdddddd, width: 0.05 });
    }
  }

  container.position = Hex.hexToPositionAxial(q, r, Hex.size);

  return container;
}

export function drawGrid(model: Model, parent: PIXI.Container) {
  const level = model.currentLevel;
  const config = level.config;
  const pointy = true; // Assuming true for now

  const root = parent.addChild(new PIXI.Container());

  for (let coord of level.config.cells) {
    root.addChild(createCell(coord[0], coord[1], pointy, model.currentLevel));
  }
  for (let number of level.config.numbers) {
    root.addChild(createNumber(number[0], number[1], model.currentLevel, number[2]));
  }

  const bounds = root.getLocalBounds();
  root.pivot = {
    x: (bounds.minX + bounds.maxX) / 2.0,
    y: (bounds.minY + bounds.maxY) / 2.0,
  };
  // root.pivot = {x:0.5, y:0.5};
  // root.x = -(root.width - 1) / 2.0;
  // root.y = -(root.height - 1) / 2.0;
  root.position = { x: 0, y: -1 };

  return root;
}

export function drawToolSelector(
  parent: PIXI.Container,
  model: Model,
  ct: CancellationToken
): PIXI.Container {
  const container = parent.addChild(new PIXI.Container());

  (async () => {
    while (true) {
      const toggle = container.addChild(new PIXI.Graphics());
      const isActive = model.currentLevel.tool == Tool.Fill;
      // Draw background rectangle
      toggle.translateTransform(-30, -15);
      toggle.roundRect(0, 0, 60, 30, 15).fill(0x444444);
      // Draw toggle circle
      toggle.circle(15, 15, 10).fill({ color: 0xcccccc });
      toggle.circle(45, 15, 10).fill({ color: 0x222222 });
      toggle
        .circle(isActive ? 15 : 45, 15, 12)
        .stroke({ color: 0xffffff, width: 1 });
      toggle.scale = 8;
      toggle.position = { x: 0, y: 600 };

      try {
        await Utils.pointerDown(toggle, ct);
      } catch (e) {
        // cancel tool selector
        return;
      }

      model.currentLevel.tool =
        model.currentLevel.tool == Tool.Fill ? Tool.Cross : Tool.Fill;
    }
  })();

  return container;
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
