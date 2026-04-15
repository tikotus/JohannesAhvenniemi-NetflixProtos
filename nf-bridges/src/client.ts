import * as PIXI from "pixi.js";
import { Model } from "./model";
import * as Utils from "./utils";
import { CancellationToken } from "./utils";

export function positionToCoord(x: number, y: number) {
  return { x: Math.floor(x + 0.5), y: Math.floor(y + 0.5) };
}

export type Bridge = { from: number; to: number; visual: PIXI.Container };
export type Island = { index: number; dots: PIXI.Graphics };
export type Coord = { x: number; y: number };

const layouts = [
  [[0, 0]],
  [
    [0.25, 0.25],
    [-0.25, -0.25],
  ],
  [
    [0, 0],
    [-0.3, -0.3],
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
    [-0.3, 0.3],
    [0.3, 0.3],
    [-0.3, 0.0],
    [0.3, 0.0],
    [-0.3, -0.3],
    [0.3, -0.3],
  ],
  [
    [-0.3, 0.3],
    [0.3, 0.3],
    [-0.4, 0.0],
    [0.4, 0.0],
    [-0.3, -0.3],
    [0.3, -0.3],
    [0.0, 0.0],
  ]
];

function drawDots(dots: PIXI.Graphics, count: number, filled: number) {
  const layout = layouts[count - 1];
  dots.clear();
  dots.removeChildren();
  for (let i = 0; i < count; ++i) {
    dots
      .resetTransform()
      .rotateTransform(3.141 / 4)
      .translateTransform(layout[i][0], layout[i][1])
      .roundRect(-0.1, -0.1, 0.2, 0.2, 0.01)
      .fill(filled > count ? 0xff7799 : i < filled ? 0xd0f0cf : 0x63c760);
  }
}


function drawButtonDots(dots: PIXI.Graphics, count: number, filled: number) {
  const layout = layouts[count - 1];
  filled = Math.min(filled, count)
  dots.clear();
  for (let i = 0; i < count; ++i) {
    dots
      .resetTransform()
      .rotateTransform(3.141 / 4)
      // .scaleTransform(0.7)
      .translateTransform(layout[i][0], layout[i][1])
      // .scaleTransform(1.2)
      .roundRect(-0.13, -0.13, 0.26, 0.26, 0.01)
      .fill(0xd0f0cf)
      .roundRect(-0.08, -0.08, 0.22, 0.22, 0.01)
      .fill(0x63c760)
      .roundRect(-0.1, -0.1, 0.2, 0.2, 0.01)
      .fill(filled > count ? 0xff7799 : i < filled ? 0xdcb399 : 0x82aaac)
      
  }

  for (let i = 0; i + 1 < filled; i += 2)
  {
    dots
      .resetTransform()
      .moveTo(layout[i][0], layout[i][1])
      .lineTo(layout[i + 1][0], layout[i + 1][1])
      .stroke({ color: 0xcb8a6b, width: 0.2 })
      .lineTo(layout[i][0], layout[i][1])
      .stroke({ color: 0xdcb399, width: 0.15 })
  }
  /*
      .moveTo(from.x - 0.03, from.y - 0.03)
    .lineTo(to.x - 0.03, to.y - 0.03)
    .stroke({ color: 0xedddc8, width: 0.1 })
    .moveTo(from.x + 0.03, from.y + 0.03)
    .lineTo(to.x + 0.03, to.y + 0.03)
    .stroke({ color: 0xcb8a6b, width: 0.1 })
    .moveTo(from.x, from.y)
    .lineTo(to.x, to.y)
    .stroke({ color: 0xdcb399, width: 0.1 });
*/
}

function drawLaserDot(dotContainer: PIXI.Graphics, active: boolean) {
  dotContainer.clear();
  dotContainer
    .resetTransform()
    .rotateTransform(3.141 / 4)
    .translateTransform(0.4, 0)
    .roundRect(-0.1, -0.1, 0.2, 0.2, 0.01)
    .fill(active ? 0xd0f0cf : 0x63c760);
}

function createIsland(
  x: number,
  y: number,
  count: number,
  parent: PIXI.Container
) {
  const container = new PIXI.Container();

  const result = new PIXI.Graphics()
    .roundRect(-0.53, -0.53, 1.03, 1.03, 0.1)
    .fill(0xd0f0cf)
    .roundRect(-0.47, -0.47, 1, 1, 0.1)
    .fill(0x63c760)
    .roundRect(-0.5, -0.5, 1, 1, 0.1)
    // .stroke({ color: 0x63c760, width: 0.1 })
    .fill(0x9edd9c);
  container.addChild(result);

  const dots = container.addChild(new PIXI.Graphics());
  drawDots(dots, count, 0);
  dots.scale.set(0.8);

  container.scale.set(0.9);
  const proxyContainer = new PIXI.Container();
  proxyContainer.position.set(x, y);
  proxyContainer.addChild(container);
  parent.addChild(proxyContainer);

  return { dots };
}

function createButtonIsland(
  x: number,
  y: number,
  count: number,
  parent: PIXI.Container
) {
  const container = new PIXI.Container();

  const result = new PIXI.Graphics()
    .circle(0.03,0.03, 2.8)
    .fill(0xd0f0cf)
    .circle(-0.08, -0.08, 2.8)
    .fill(0x63c760)
    .circle(0, 0, 2.75)
    .fill(0x9edd9c)
    .circle(-0.05, -0.05, 2.3)
    .fill(0x9ad89b)
    .stroke({width:0.1, color:0x73d770});
  container.addChild(result);
  result.scale.set(0.25)

  const dots = container.addChild(new PIXI.Graphics());
  drawButtonDots(dots, count, 0);
  dots.scale.set(0.8);

  container.scale.set(0.9);
  const proxyContainer = new PIXI.Container();
  proxyContainer.position.set(x, y);
  proxyContainer.addChild(container);
  parent.addChild(proxyContainer);

  return { dots };
}

function createLaserIsland(
  x: number,
  y: number,
  isActive: boolean,
  parent: PIXI.Container
) {
  const container = new PIXI.Container();

  const result = new PIXI.Graphics()
    .roundRect(-0.53, -0.53, 1.03, 1.03, 0.1)
    .fill(0xd0f0cf)
    .roundRect(-0.47, -0.47, 1, 1, 0.1)
    .fill(0x63c760)
    .roundRect(-0.5, -0.5, 1, 1, 0.1)
    // .stroke({ color: 0x63c760, width: 0.1 })
    .fill(0x9edd9c);
  container.addChild(result);

  const dotContainer = container.addChild(new PIXI.Graphics());
  drawLaserDot(dotContainer, isActive);
  dotContainer.scale.set(0.8);

  container.scale.set(0.9);
  const proxyContainer = new PIXI.Container();
  proxyContainer.position.set(x, y);
  proxyContainer.addChild(container);
  parent.addChild(proxyContainer);

  return { dots: dotContainer };
}

export function drawGrid(model: Model, container: PIXI.Container) {
  const result = [];
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const count = grid[x + y * width];
      if (count > 0) {
        result.push({
          ...createIsland(x, y, count, container),
          index: x + y * width,
        });
      }
    }
  }

  return result;
}

export function drawButtonGrid(model: Model, container: PIXI.Container) {
  const result = [];
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const count = grid[x + y * width];
      if (count > 0) {
        result.push({
          ...createButtonIsland(x, y, count, container),
          index: x + y * width,
        });
      }
    }
  }

  return result;
}

export function drawLaserGrid(
  model: Model,
  activeIndices: number[],
  rotations: number[],
  container: PIXI.Container
) {
  container.removeChildren();
  const result = [];
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const count = grid[x + y * width];
      if (count > 0) {
        const index = x + y * width;
        const island = createLaserIsland(
          x,
          y,
          activeIndices.indexOf(index) != -1,
          container
        );
        island.dots.rotation = (3.141 / 2) * rotations[index];
        result.push({
          ...island,
          index: x + y * width,
        });
      }
    }
  }

  return result;
}

function countConnectedBridges(index: number, bridges: Bridge[]) {
  let result = 0;
  for (let bridge of bridges) {
    if (bridge.from == index || bridge.to == index) ++result;
  }
  return result;
}

export function drawBackgroundLines(
  model: Model,
  bridges: Bridge[],
  root: PIXI.Container
) {
  const container = root.addChild(new PIXI.Container());
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const startIndex = x + y * width;
      const count = grid[x + y * width];
      if (count > 0) {
        for (let direction of [
          { x: 1, y: 0 },
          { x: 0, y: 1 },
        ]) {
          let blockedByBridge = false;
          let stepCoord = { x: x, y: y };
          while (true) {
            stepCoord = {
              x: stepCoord.x + direction.x,
              y: stepCoord.y + direction.y,
            };

            // Outside bounds
            if (
              stepCoord.x >= width ||
              stepCoord.x < 0 ||
              stepCoord.y >= height ||
              stepCoord.y < 0
            ) {
              break;
            }

            if (
              findBridges(
                stepCoord.x + stepCoord.y * width,
                bridges,
                width
              ).find((v) => v.from != startIndex && v.to != startIndex)
            ) {
              blockedByBridge = true;
            }

            // Found island
            let stepIndex = stepCoord.x + stepCoord.y * width;
            if (grid[stepIndex] > 0) {
              let blockedByCapacity =
                countConnectedBridges(startIndex, bridges) >=
                  grid[startIndex] ||
                countConnectedBridges(stepIndex, bridges) >= grid[stepIndex];
              let blocked = blockedByBridge || blockedByCapacity;
              const color = blocked ? 0xb0d1da : 0xa0c1ca;
              const lines = container
                .addChild(new PIXI.Graphics())
                .moveTo(x - direction.y * 0.1, y - direction.x * 0.1)
                .lineTo(
                  stepCoord.x - direction.y * 0.1,
                  stepCoord.y - direction.x * 0.1
                )
                .stroke({ color: color, width: 0.1 })
                .moveTo(x + direction.y * 0.1, y + direction.x * 0.1)
                .lineTo(
                  stepCoord.x + direction.y * 0.1,
                  stepCoord.y + direction.x * 0.1
                )
                .stroke({ color: color, width: 0.1 });
              lines.zIndex = blocked ? -1 : 0;
              break;
            }
          }
        }
      }
    }
  }
}

function drawBridge(
  from: { x: number; y: number },
  to: { x: number; y: number },
  highlight = false
) {
  const bridge = new PIXI.Graphics();
  if (highlight)
    bridge
      .moveTo(from.x, from.y)
      .lineTo(to.x, to.y)
      .stroke({ color: 0xffffff, width: 0.25 });

  bridge
    .moveTo(from.x - 0.03, from.y - 0.03)
    .lineTo(to.x - 0.03, to.y - 0.03)
    .stroke({ color: 0xedddc8, width: 0.1 })
    .moveTo(from.x + 0.03, from.y + 0.03)
    .lineTo(to.x + 0.03, to.y + 0.03)
    .stroke({ color: 0xcb8a6b, width: 0.1 })
    .moveTo(from.x, from.y)
    .lineTo(to.x, to.y)
    .stroke({ color: 0xdcb399, width: 0.1 });
  return bridge;
}

function findBridges(index: number, bridges: Bridge[], width: number) {
  const result: Bridge[] = [];
  const coordP = { x: index % width, y: Math.floor(index / width) };
  for (let bridge of bridges) {
    const coordA = {
      x: bridge.from % width,
      y: Math.floor(bridge.from / width),
    };
    const coordB = { x: bridge.to % width, y: Math.floor(bridge.to / width) };
    if (
      coordP.x >= Math.min(coordA.x, coordB.x) &&
      coordP.x <= Math.max(coordA.x, coordB.x) &&
      coordP.y >= Math.min(coordA.y, coordB.y) &&
      coordP.y <= Math.max(coordA.y, coordB.y) &&
      (coordP.x != coordA.x || coordP.y != coordA.y) &&
      (coordP.x != coordB.x || coordP.y != coordB.y)
    ) {
      /*
      const distAB = { x: coordB.x - coordA.x, y: coordB.y - coordA.y };
      const distAP = { x: coordP.x - coordA.x, y: coordP.y - coordA.y };
      const cross = distAB.x * distAP.y - distAB.y * distAP.x;
      console.log(distAB.x + " " + distAP.y + " " + distAB.y + " " + distAP.x);
      console.log("Cross " + cross);
      */
      // if (Math.abs(cross) < 0.0001)
      {
        // == 0 could work, but who knows without integers.
        result.push(bridge);
      }
    }
  }
  return result;
}

function countBridgesToIsland(
  islandIndex: number,
  bridges: Bridge[],
  width: number
) {
  let result = 0;
  for (let bridge of bridges) {
    if (bridge.from == islandIndex || bridge.to == islandIndex) {
      ++result;
    }
  }
  return result;
}

function getDirection(x0: number, y0: number, x1: number, y1: number) {
  const dist = {
    x: x1 - x0,
    y: y1 - y0,
  };
  return Math.abs(dist.x) > Math.abs(dist.y)
    ? { x: Math.sign(dist.x), y: 0 }
    : { x: 0, y: Math.sign(dist.y) };
}

function getDirectionFromIndex(i0: number, i1: number, width: number) {
  const coord0 = { x: i0 % width, y: Math.floor(i0 / width) };
  const coord1 = { x: i1 % width, y: Math.floor(i1 / width) };
  return getDirection(coord0.x, coord0.y, coord1.x, coord1.y);
}

export function drawBridges(bridges: Bridge[], width: number) {
  const bridgeMap = new Map<string, Bridge[]>();

  // Iterate through each bridge and group them
  bridges.forEach((bridge) => {
    // Create a key that uniquely identifies the bridge using 'from' and 'to'
    const key = `${bridge.from}-${bridge.to}`;

    // If the key already exists, push the bridge into the array; otherwise, create a new array
    if (!bridgeMap.has(key)) {
      bridgeMap.set(key, []);
    }
    bridgeMap.get(key)!.push(bridge);
  });

  const lastBridge = bridges[bridges.length - 1];
  const bridgeGroups = Array.from(bridgeMap.values());

  const container = new PIXI.Container();
  for (let bridgeGroup of bridgeGroups) {
    const fromCoord = {
      x: bridgeGroup[0].from % width,
      y: Math.floor(bridgeGroup[0].from / width),
    };
    const toCoord = {
      x: bridgeGroup[0].to % width,
      y: Math.floor(bridgeGroup[0].to / width),
    };
    const direction = getDirection(
      fromCoord.x,
      fromCoord.y,
      toCoord.x,
      toCoord.y
    );
    for (let i = 0; i < bridgeGroup.length; ++i) {
      let bridge = bridgeGroup[i];
      const visual = container.addChild(
        drawBridge(fromCoord, toCoord, bridge == lastBridge)
      ); // trusting in reference equality
      const offset = (i - (bridgeGroup.length - 1) * 0.5) * 0.2;
      visual.position.set(direction.y * offset, direction.x * offset);
    }
  }

  return container;
}

export function calcButtonVisits(index:number, path:number[])
{
  return path.reduce((acc, curr, i) => acc + (curr == index ? ((i == path.length - 1) ? 1 : 2) : 0), 0) - (index == path[0] ? 1 : 0);
}

export function calcHoopVisits(index:number, path:number[])
{
  return path.filter((v) => v == index).length;
}

export async function chooseButtonIsland(
  bridges: Bridge[],
  islands: Island[],
  container: PIXI.Container,
  inputArea: PIXI.Container,
  path: number[],
  model: Model,
  ct: CancellationToken
) {
  const currentIslandIndex = path[path.length - 1];
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  const previousIslandCoord =
    path.length > 1
      ? {
          x: path[path.length - 2] % width,
          y: Math.floor(path[path.length - 2] / width),
        }
      : null;

  const currentIslandCoord = {
    x: currentIslandIndex % width,
    y: Math.floor(currentIslandIndex / width),
  };

  for (let island of islands) {
    drawButtonDots(
      island.dots,
      grid[island.index],
      calcButtonVisits(island.index, path)
    );
  }

  const outlineCurrent = container.addChild(
    new PIXI.Graphics()
      .scaleTransform(0.7)
      .translateTransform(currentIslandCoord.x, currentIslandCoord.y)
      .circle(-0.025, -0.025, 1.0)
      .stroke({ color: 0xffffff, width: 0.1, alignment: 0.8 })
  );
  outlineCurrent.zIndex = -1;
  let outlinePrevious = undefined;
  if (previousIslandCoord) {
    outlinePrevious = container.addChild(
      new PIXI.Graphics()
        .scaleTransform(0.7)
        .translateTransform(previousIslandCoord.x, previousIslandCoord.y)
        .circle(-0.025, -0.025, 1.0)
        .stroke({ color: 0xffffff, alpha: 0.5, width: 0.1, alignment: 0.5 })
    );
    outlinePrevious.zIndex = -1;
  }

  const bridgesContainer = drawBridges(bridges, width);
  container.addChild(bridgesContainer);

  try {
    const e = await Utils.pointerDown(inputArea, ct);
    const coord = positionToCoord(e.localX, e.localY);
    const targetIndex = coord.x + coord.y * width;
    if (
      (coord.x == currentIslandCoord.x || coord.y == currentIslandCoord.y) &&
      targetIndex != currentIslandIndex
    ) {
      const startIndex = currentIslandIndex;
      const direction = getDirection(
        currentIslandCoord.x,
        currentIslandCoord.y,
        coord.x,
        coord.y
      );
      let stepCoord = {
        x: currentIslandCoord.x + direction.x,
        y: currentIslandCoord.y + direction.y,
      };

      if (path.length > 1 && targetIndex == path[path.length - 2]) {
        path.splice(path.length - 1, 1);
        bridges.splice(bridges.length - 1, 1);
      } else if (
        grid[targetIndex] > calcButtonVisits(targetIndex, path) && 
        grid[currentIslandIndex] > calcButtonVisits(currentIslandIndex, path)
      ) {
        let stepIndex = stepCoord.x + stepCoord.y * width;
        let valid = true;
        while (stepIndex != targetIndex) {
          // This check doesn't make sense with this mechanic.

          if (
            stepCoord.x >= width ||
            stepCoord.x < 0 ||
            stepCoord.y >= height ||
            stepCoord.y < 0
          ) {
            valid = false;
            break;
          }

          stepIndex = stepCoord.x + stepCoord.y * width;

          // NOTE: Bridges stop the path before taking the step
          if (
            findBridges(stepCoord.x + stepCoord.y * width, bridges, width).find(
              (v) => v.from != startIndex && v.to != startIndex
            )
          ) {
            valid = false;
            break;
          }

          if (grid[stepIndex] > 0) {
            valid = false;
            break;
          }

          stepCoord = {
            x: stepCoord.x + direction.x,
            y: stepCoord.y + direction.y,
          };
          stepIndex = stepCoord.x + stepCoord.y * width;
        }

        if (valid) {
          /*
          const existingBridges = bridges.filter(
            (v) =>
              v.from == Math.min(currentIslandIndex, targetIndex) &&
              v.to == Math.max(currentIslandIndex, targetIndex)
          );

          if (existingBridges.length > 0) {
            for (let bridge of existingBridges) {
              bridges.splice(bridges.indexOf(bridge), 1);
              // bridge.visual.removeFromParent();
            }
          } else*/ {
            /*
            const visual = container.addChild(
              drawBridge(currentIslandCoord, stepCoord)
            );
            */
            // visual.position.set(bridgeOffset.x, bridgeOffset.y);
            bridges.push({
              from: Math.min(currentIslandIndex, targetIndex),
              to: Math.max(currentIslandIndex, targetIndex),
              visual: new PIXI.Graphics(),
            });
          }
          path.push(targetIndex);
        }
      }
    }
  } finally {
    outlineCurrent.removeFromParent();
    if (outlinePrevious) {
      outlinePrevious.removeFromParent();
    }
    bridgesContainer.removeFromParent();
  }

  for (let island of islands) {
    drawButtonDots(
      island.dots,
      grid[island.index],
      calcButtonVisits(island.index, path)
    );
  }

  return path;
}

export async function chooseHoopIsland(
  bridges: Bridge[],
  islands: Island[],
  container: PIXI.Container,
  inputArea: PIXI.Container,
  path: number[],
  model: Model,
  ct: CancellationToken
) {
  const currentIslandIndex = path[path.length - 1];
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  const previousIslandCoord =
    path.length > 1
      ? {
          x: path[path.length - 2] % width,
          y: Math.floor(path[path.length - 2] / width),
        }
      : null;

  const currentIslandCoord = {
    x: currentIslandIndex % width,
    y: Math.floor(currentIslandIndex / width),
  };

  for (let island of islands) {
    drawDots(
      island.dots,
      grid[island.index],
      calcHoopVisits(island.index, path)
    );
  }

  const outlineCurrent = container.addChild(
    new PIXI.Graphics()
      .translateTransform(currentIslandCoord.x, currentIslandCoord.y)
      .roundRect(-0.5, -0.5, 1.0, 1.0, 0.12)
      .stroke({ color: 0xffffff, width: 0.1, alignment: 0.8 })
  );
  outlineCurrent.zIndex = -1;
  let outlinePrevious = undefined;
  if (previousIslandCoord) {
    outlinePrevious = container.addChild(
      new PIXI.Graphics()
        .translateTransform(previousIslandCoord.x, previousIslandCoord.y)
        .roundRect(-0.5, -0.5, 1.0, 1.0, 0.12)
        .stroke({ color: 0xffffff, alpha: 0.5, width: 0.1, alignment: 0.5 })
    );
    outlinePrevious.zIndex = -1;
  }

  const bridgesContainer = drawBridges(bridges, width);
  container.addChild(bridgesContainer);

  try {
    const e = await Utils.pointerDown(inputArea, ct);
    const coord = positionToCoord(e.localX, e.localY);
    const targetIndex = coord.x + coord.y * width;
    if (
      (coord.x == currentIslandCoord.x || coord.y == currentIslandCoord.y) &&
      targetIndex != currentIslandIndex
    ) {
      const startIndex = currentIslandIndex;
      const direction = getDirection(
        currentIslandCoord.x,
        currentIslandCoord.y,
        coord.x,
        coord.y
      );
      let stepCoord = {
        x: currentIslandCoord.x + direction.x,
        y: currentIslandCoord.y + direction.y,
      };

      if (path.length > 1 && targetIndex == path[path.length - 2]) {
        path.splice(path.length - 1, 1);
        bridges.splice(bridges.length - 1, 1);
      } else if (grid[targetIndex] > path.filter(v => v == targetIndex).length) {
        let stepIndex = stepCoord.x + stepCoord.y * width;
        let valid = true;
        while (stepIndex != targetIndex) {
          // This check doesn't make sense with this mechanic.

          if (
            stepCoord.x >= width ||
            stepCoord.x < 0 ||
            stepCoord.y >= height ||
            stepCoord.y < 0
          ) {
            valid = false;
            break;
          }

          stepIndex = stepCoord.x + stepCoord.y * width;

          // NOTE: Bridges stop the path before taking the step
          if (
            findBridges(stepCoord.x + stepCoord.y * width, bridges, width).find(
              (v) => v.from != startIndex && v.to != startIndex
            )
          ) {
            valid = false;
            break;
          }

          if (grid[stepIndex] > 0) {
            valid = false;
            break;
          }

          stepCoord = {
            x: stepCoord.x + direction.x,
            y: stepCoord.y + direction.y,
          };
          stepIndex = stepCoord.x + stepCoord.y * width;
        }

        if (valid) {
          /*
          const existingBridges = bridges.filter(
            (v) =>
              v.from == Math.min(currentIslandIndex, targetIndex) &&
              v.to == Math.max(currentIslandIndex, targetIndex)
          );

          if (existingBridges.length > 0) {
            for (let bridge of existingBridges) {
              bridges.splice(bridges.indexOf(bridge), 1);
              // bridge.visual.removeFromParent();
            }
          } else*/ {
            /*
            const visual = container.addChild(
              drawBridge(currentIslandCoord, stepCoord)
            );
            */
            // visual.position.set(bridgeOffset.x, bridgeOffset.y);
            bridges.push({
              from: Math.min(currentIslandIndex, targetIndex),
              to: Math.max(currentIslandIndex, targetIndex),
              visual: new PIXI.Graphics(),
            });
          }
          path.push(targetIndex);
        }
      }
    }
  } finally {
    outlineCurrent.removeFromParent();
    if (outlinePrevious) {
      outlinePrevious.removeFromParent();
    }
    bridgesContainer.removeFromParent();
  }

  for (let island of islands) {
    drawDots(
      island.dots,
      grid[island.index],
      calcHoopVisits(island.index, path)
    );
  }

  return path;
}


export async function chooseIslandWithConsume(
  bridges: Bridge[],
  islands: Island[],
  container: PIXI.Container,
  inputArea: PIXI.Container,
  path: number[],
  model: Model,
  ct: CancellationToken
) {
  const currentIslandIndex = path[path.length - 1];
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;
  const previousIslandCoord =
  path.length > 1
  ? {
    x: path[path.length - 2] % width,
    y: Math.floor(path[path.length - 2] / width),
  }
  : null;
  
  const currentIslandCoord = {
    x: currentIslandIndex % width,
    y: Math.floor(currentIslandIndex / width),
  };
  
  for (let island of islands) {
    drawDots(
      island.dots,
      island.index == path[path.length - 1] ? 0 : grid[island.index] - 1,
      path.filter(v => v == island.index).length == 0 ? grid[island.index] - 1 : 0
    );
  }
  
  // Shos sterngth number on current island
  const strength = 2 + path.reduce<number[]>((acc, curr) => acc.indexOf(curr) == -1 ? [...acc, curr] : acc, []).reduce((acc, curr) => acc + grid[curr] - 1, 0) - path.length + 1;
  {
    const currentIsland = islands.find(v => v.index == path[path.length - 1]);
    const text = container.addChild(new PIXI.Text({text: strength.toString(), style: {fontSize:32, fontFamily:'Comic Sans MS', fill:0x53b750}}));
    text.anchor.set(0.5)
    text.scale.set(0.02, 0.02)
    currentIsland!.dots.addChild(text);
  }


  const outlineCurrent = container.addChild(
    new PIXI.Graphics()
      .translateTransform(currentIslandCoord.x, currentIslandCoord.y)
      .roundRect(-0.5, -0.5, 1.0, 1.0, 0.12)
      .stroke({ color: 0xffffff, width: 0.1, alignment: 0.8 })
  );
  outlineCurrent.zIndex = -1;
  let outlinePrevious = undefined;
  if (previousIslandCoord) {
    outlinePrevious = container.addChild(
      new PIXI.Graphics()
        .translateTransform(previousIslandCoord.x, previousIslandCoord.y)
        .roundRect(-0.5, -0.5, 1.0, 1.0, 0.12)
        .stroke({ color: 0xffffff, alpha: 0.5, width: 0.1, alignment: 0.5 })
    );
    outlinePrevious.zIndex = -1;
  }

  const bridgesContainer = drawBridges(bridges, width);
  container.addChild(bridgesContainer);

  try {
    const e = await Utils.pointerDown(inputArea, ct);
    const coord = positionToCoord(e.localX, e.localY);
    const targetIndex = coord.x + coord.y * width;
    if (
      (coord.x == currentIslandCoord.x || coord.y == currentIslandCoord.y) &&
      targetIndex != currentIslandIndex
    ) {
      const startIndex = currentIslandIndex;
      const direction = getDirection(
        currentIslandCoord.x,
        currentIslandCoord.y,
        coord.x,
        coord.y
      );
      let stepCoord = {
        x: currentIslandCoord.x + direction.x,
        y: currentIslandCoord.y + direction.y,
      };

      if (path.length > 1 && targetIndex == path[path.length - 2]) {
        path.splice(path.length - 1, 1);
        bridges.splice(bridges.length - 1, 1);
      } else if (
        grid[targetIndex] > 0 && strength > 0
      ) {
        let stepIndex = stepCoord.x + stepCoord.y * width;
        let valid = true;
        while (stepIndex != targetIndex) {
          // This check doesn't make sense with this mechanic.

          if (
            stepCoord.x >= width ||
            stepCoord.x < 0 ||
            stepCoord.y >= height ||
            stepCoord.y < 0
          ) {
            valid = false;
            break;
          }

          stepIndex = stepCoord.x + stepCoord.y * width;

          // NOTE: Bridges stop the path before taking the step
          if (
            findBridges(stepCoord.x + stepCoord.y * width, bridges, width).find(
              (v) => v.from != startIndex && v.to != startIndex
            )
          ) {
            valid = false;
            break;
          }

          if (grid[stepIndex] > 0) {
            valid = false;
            break;
          }

          stepCoord = {
            x: stepCoord.x + direction.x,
            y: stepCoord.y + direction.y,
          };
          stepIndex = stepCoord.x + stepCoord.y * width;
        }

        if (valid) {
          /*
          const existingBridges = bridges.filter(
            (v) =>
              v.from == Math.min(currentIslandIndex, targetIndex) &&
              v.to == Math.max(currentIslandIndex, targetIndex)
          );

          if (existingBridges.length > 0) {
            for (let bridge of existingBridges) {
              bridges.splice(bridges.indexOf(bridge), 1);
              // bridge.visual.removeFromParent();
            }
          } else*/ {
            /*
            const visual = container.addChild(
              drawBridge(currentIslandCoord, stepCoord)
            );
            */
            // visual.position.set(bridgeOffset.x, bridgeOffset.y);
            bridges.push({
              from: Math.min(currentIslandIndex, targetIndex),
              to: Math.max(currentIslandIndex, targetIndex),
              visual: new PIXI.Graphics(),
            });
          }
          path.push(targetIndex);
        }
      }
    }
  } finally {
    outlineCurrent.removeFromParent();
    if (outlinePrevious) {
      outlinePrevious.removeFromParent();
    }
    bridgesContainer.removeFromParent();
  }


  for (let island of islands) {
    drawDots(
      island.dots,
      path.filter(v => v == island.index).length == 0 ? grid[island.index] : 0,
      0
    );
  }

  // Shos sterngth number on current island
  {
    const strength = 2 + path.reduce((acc, curr) => acc + grid[curr], 0) - path.length + 1;
    const currentIsland = islands.find(v => v.index == path[path.length - 1]);
    const text = container.addChild(new PIXI.Text({text: strength.toString(), style: {fontSize:32, fontFamily:'Comic Sans MS', fill:0x53b750}}));
    text.anchor.set(0.5)
    text.scale.set(0.02, 0.02)
    currentIsland!.dots.addChild(text);
  }

  return path;
}

export async function addBridge(
  bridges: Bridge[],
  islands: Island[],
  container: PIXI.Container,
  inputArea: PIXI.Container,
  model: Model,
  ct: CancellationToken
) {
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;
  const grid = model.currentLevel.config.grid;

  const e = await Utils.pointerDown(inputArea, ct);
  const coord = positionToCoord(e.localX, e.localY);
  const i = coord.x + coord.y * width;

  let targetIndex = i;
  let previousIndex = i;
  if (grid[i] > 0 && false) {
    // Remove false to allow dragging
    let bridgeOffset = { x: 0, y: 0 };
    const cts = ct.link();
    await Promise.race([
      Utils.pointerUp(inputArea, e.pointerId, cts.token()),
      (async function () {
        let bridgeVisual = undefined;

        try {
          while (true) {
            const newEvent = await Utils.pointerMove(
              inputArea,
              e.pointerId,
              cts.token()
            );
            const selectedCoord = positionToCoord(
              newEvent.localX,
              newEvent.localY
            );
            const dist = {
              x: newEvent.localX - e.localX,
              y: newEvent.localY - e.localY,
            };
            const direction =
              Math.abs(dist.x) > Math.abs(dist.y)
                ? { x: Math.sign(dist.x), y: 0 }
                : { x: 0, y: Math.sign(dist.y) };
            const newCoord = {
              x: coord.x + Math.abs(selectedCoord.x - coord.x) * direction.x,
              y: coord.y + Math.abs(selectedCoord.y - coord.y) * direction.y,
            };
            const newIndex = newCoord.x + newCoord.y * width;

            // OPTIMIZATION: Only run this block if the selected index changed
            if (newIndex != previousIndex) {
              previousIndex = newIndex;

              // const existingBridge = findBridge(i, newIndex, bridges, width)
              // let startIndex = existingBridge ? existingBridge.from : i;
              let startIndex = i;

              let stepCoord = {
                x: coord.x + direction.x,
                y: coord.y + direction.y,
              };

              // NOTE: Remove existing bridge when beginning drag on an existing bridge
              // if (targetIndex == startIndex)
              {
                const existingBridges = findBridges(
                  stepCoord.x + stepCoord.y * width,
                  bridges,
                  width
                );
                if (existingBridges.length == 0) {
                  bridgeOffset = {
                    x: -Math.abs(direction.y) * 0.1,
                    y: -Math.abs(direction.x) * 0.1,
                  };
                }
                if (
                  existingBridges.length == 1 &&
                  (existingBridges[0].from == startIndex ||
                    existingBridges[0].to == startIndex)
                ) {
                  // existingBridges[0].visual.position.set(
                  //   -Math.abs(direction.y) * 0.1,
                  //   -Math.abs(direction.x) * 0.1
                  // );
                  bridgeOffset = {
                    x: Math.abs(direction.y) * 0.1,
                    y: Math.abs(direction.x) * 0.1,
                  };
                }
                if (
                  existingBridges.length > 1 &&
                  (existingBridges[0].from == startIndex ||
                    existingBridges[0].to == startIndex)
                ) {
                  existingBridges[0].visual.removeFromParent();
                  existingBridges[1].visual.removeFromParent();
                  bridges.splice(bridges.indexOf(existingBridges[0]), 1);
                  bridges.splice(bridges.indexOf(existingBridges[1]), 1);
                  /*
                  startIndex = existingBridge.from == startIndex ? existingBridge.to : existingBridge.from;
                  stepCoord = {
                    x: (startIndex % width) + direction.x,
                    y: Math.floor(startIndex / width) + direction.y,
                  };
                  */
                }
              }

              // NOTE: Refresh dots on islands
              for (let i = 0; i < width * height; ++i) {
                const island = islands.find((v) => v.index == i);
                if (island) {
                  drawDots(
                    island.dots,
                    grid[i],
                    countBridgesToIsland(i, bridges, width) +
                      (i == startIndex && newIndex != startIndex ? 1 : 0)
                  );
                }
              }

              // NOTE: Walk from start to target step by step, stopping at blockers
              let stepIndex = startIndex;
              while (stepIndex != newIndex) {
                if (
                  stepCoord.x >= width ||
                  stepCoord.x < 0 ||
                  stepCoord.y >= height ||
                  stepCoord.y < 0
                ) {
                  break;
                }

                stepIndex = stepCoord.x + stepCoord.y * width;
                // NOTE: Bridges stop the path before taking the step
                if (
                  findBridges(
                    stepCoord.x + stepCoord.y * width,
                    bridges,
                    width
                  ).find((v) => v.from != startIndex && v.to != startIndex)
                ) {
                  break;
                }

                if (grid[stepIndex] > 0) {
                  // NOTE: Add dot to reached island
                  const island = islands.find((v) => v.index == stepIndex);
                  drawDots(
                    island!.dots,
                    grid[stepIndex],
                    countBridgesToIsland(stepIndex, bridges, width) + 1
                  );

                  break;
                }

                stepCoord = {
                  x: stepCoord.x + direction.x,
                  y: stepCoord.y + direction.y,
                };
              }

              // OPTIMIZATION: Run this block only if the target index was able to change
              if (stepIndex != targetIndex) {
                targetIndex = stepIndex;
                if (bridgeVisual) {
                  bridgeVisual.removeFromParent();
                  bridgeVisual = undefined;
                }

                if (targetIndex != startIndex) {
                  bridgeVisual = container.addChild(
                    drawBridge(coord, {
                      x: stepIndex % width,
                      y: Math.floor(stepIndex / width),
                    })
                  );
                  bridgeVisual.position.set(bridgeOffset.x, bridgeOffset.y);
                }
              }
            }
          }
        } finally {
          if (bridgeVisual) {
            bridgeVisual.removeFromParent();
          }
        }
      })(),
    ]);
    cts.cancel();

    if (targetIndex != i && grid[targetIndex] > 0) {
      const visual = container.addChild(
        drawBridge(coord, {
          x: targetIndex % width,
          y: Math.floor(targetIndex / width),
        })
      );
      visual.position.set(bridgeOffset.x, bridgeOffset.y);
      bridges.push({
        from: Math.min(i, targetIndex),
        to: Math.max(i, targetIndex),
        visual: visual,
      });
    }

    for (let island of islands) {
      drawDots(
        island.dots,
        grid[island.index],
        countBridgesToIsland(island.index, bridges, width)
      );
    }
  } else {
    const potentialConnections = grid
      .map((v, i) => ({
        count: v,
        coord: { x: i % width, y: Math.floor(i / width) },
      }))
      .filter((t) => t.count > 0)
      .filter(
        (t) =>
          Math.abs(e.localX - t.coord.x) < 0.35 ||
          Math.abs(e.localY - t.coord.y) < 0.35
      )
      .sort(
        (t1, t2) =>
          Math.hypot(e.localX - t1.coord.x, e.localY - t1.coord.y) -
          Math.hypot(e.localX - t2.coord.x, e.localY - t2.coord.y)
      )
      .map((t) => {
        // Somewhat duplicate from bridge drawing. Walk from the island, looking if there's a valid connection in the direction.
        const startIndex = t.coord.x + t.coord.y * width;
        const direction = getDirection(
          t.coord.x,
          t.coord.y,
          e.localX,
          e.localY
        );
        let stepCoord = t.coord;
        while (true) {
          stepCoord = {
            x: stepCoord.x + direction.x,
            y: stepCoord.y + direction.y,
          };

          // Outside bounds
          if (
            stepCoord.x >= width ||
            stepCoord.x < 0 ||
            stepCoord.y >= height ||
            stepCoord.y < 0
          ) {
            return null;
          }

          const stepIndex = stepCoord.x + stepCoord.y * width;

          // Another bridge is occopying the path
          if (
            findBridges(stepIndex, bridges, width).find(
              (v) => v.from != startIndex && v.to != startIndex
            )
          ) {
            return null;
          }

          // Found island
          if (grid[stepIndex] > 0) {
            // Found island without reaching the pointer. The pointer isn't between the islands.
            if (
              Math.hypot(e.localX - t.coord.x, e.localY - t.coord.y) >
              Math.hypot(e.localX - stepCoord.x, e.localY - stepCoord.y)
            ) {
              return null;
            }

            return {
              from: Math.min(startIndex, stepIndex),
              to: Math.max(startIndex, stepIndex),
            };
          }
        }
      })
      .filter((v) => v != null);

    if (potentialConnections.length > 0) {
      const connection = potentialConnections[0];
      const existingBridges = bridges.filter(
        (v) => v.from == connection.from && v.to == connection.to
      );
      const direction = getDirectionFromIndex(
        connection.from,
        connection.to,
        width
      );

      let blockedByCapacity =
        countConnectedBridges(connection.from, bridges) >=
          grid[connection.from] ||
        countConnectedBridges(connection.to, bridges) >= grid[connection.to];
      if (blockedByCapacity) {
        if (existingBridges.length > 0) {
          for (let bridge of existingBridges) {
            bridges.splice(bridges.indexOf(bridge), 1);
            bridge.visual.removeFromParent();
          }
        }
      } else {
        if (existingBridges.length < 2) {
          let bridgeOffset = { x: 0.0, y: 0.0 };
          if (existingBridges.length == 0) {
            bridgeOffset = {
              x: -Math.abs(direction.y) * 0.1,
              y: -Math.abs(direction.x) * 0.1,
            };
          }
          if (existingBridges.length == 1) {
            bridgeOffset = {
              x: Math.abs(direction.y) * 0.1,
              y: Math.abs(direction.x) * 0.1,
            };
          }
          const visual = container.addChild(
            drawBridge(
              {
                x: connection.from % width,
                y: Math.floor(connection.from / width),
              },
              {
                x: connection.to % width,
                y: Math.floor(connection.to / width),
              }
            )
          );
          visual.position.set(bridgeOffset.x, bridgeOffset.y);
          bridges.push({ from: connection.from, to: connection.to, visual });
        } else {
          for (let bridge of existingBridges) {
            bridges.splice(bridges.indexOf(bridge), 1);
            bridge.visual.removeFromParent();
          }
        }
      }
      for (let island of islands) {
        drawDots(
          island.dots,
          grid[island.index],
          countBridgesToIsland(island.index, bridges, width)
        );
      }
    }
  }
}

/*
export async function rotateIsland(
  islandsContainer: PIXI.Container,
  bridgesContainer: PIXI.Container,
  inputArea: PIXI.Container,
  model: Model,
  ct: CancellationToken
) {
  bridgesContainer.removeChildren();
  const islandCount = model.currentLevel.config.grid.filter(
    (v) => v > 0
  ).length;
  const grid = model.currentLevel.config.grid;
  const width = model.currentLevel.config.width;
  const height = model.currentLevel.config.height;

  const directions = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ];
  
  let activatedIndices = [...model.currentLevel.config.startIndices];
  let reservedIndices = [];
  
  for (let startIndex of model.currentLevel.config.startIndices) {
    let stepIndex = startIndex;
    let stepCoord = { x: stepIndex % width, y: Math.floor(stepIndex / width) };
    let currentDirection = directions[model.currentLevel.rotations[stepIndex]];
    let bridgeStartCoord = stepCoord;

    function draw() {
      bridgesContainer.addChild(
        drawBridge(
          {
            x: bridgeStartCoord.x,
            y: bridgeStartCoord.y,
          },
          {
            x: stepCoord.x,
            y: stepCoord.y,
          }
        )
      );
    }

    while (true) {
      stepCoord = {
        x: stepCoord.x + currentDirection.x,
        y: stepCoord.y + currentDirection.y,
      };
      stepIndex = stepCoord.x + stepCoord.y * width;

      if (
        stepCoord.x >= width ||
        stepCoord.x < 0 ||
        stepCoord.y >= height ||
        stepCoord.y < 0
      ) {
        draw();
        break;
      }

      if (
        activatedIndices.indexOf(stepIndex) != -1 ||
        reservedIndices.indexOf(stepIndex) != -1
      ) {
        draw();
        break;
      }

      stepIndex = stepCoord.x + stepCoord.y * width;
      if (grid[stepIndex] > 0) {
        draw();
        currentDirection = directions[model.currentLevel.rotations[stepIndex]];
        activatedIndices.push(stepIndex);
        bridgeStartCoord = stepCoord;
        if (islandCount == activatedIndices.length) break;
      } else {
        reservedIndices.push(stepIndex);
      }
    }
  }

  let islands = drawLaserGrid(
    model,
    activatedIndices,
    model.currentLevel.rotations,
    islandsContainer
  );

  const e = await Utils.pointerDown(inputArea, ct);
  const coord = positionToCoord(e.localX, e.localY);
  if (coord.x >= 0 && coord.x < width && coord.y >= 0 && coord.y < height)
  {
    // console.log(coord)
    const targetIndex = coord.x + coord.y * width;
    model.currentLevel.rotations[targetIndex] =
      (model.currentLevel.rotations[targetIndex] + 1) % 4;
    }
}
*/