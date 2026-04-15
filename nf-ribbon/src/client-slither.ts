import * as PIXI from "pixi.js";
import { Level, LevelConfig, Model } from "./model-slither";
import * as Utils from "./utils";
import { CancellationToken } from "./utils";

const LABEL_NUMBER_CELLS = "numberCells";
const LABLE_RIBBON = "ribbon";
const LABEL_GRID = "grid";
const LABEL_WORD = "word";

function positionToCoord(x: number, y: number) {
  return { x: Math.floor(x), y: Math.floor(y) };
}

function coordToPosition(x: number, y: number) {
  return { x: x + 0.5, y: y + 0.5 };
}

function indexToCoord(i: number, w: number) {
  return { x: i % w, y: Math.floor(i / w) };
}

function indexToPosition(i: number, w: number) {
  return coordToPosition(i % w, Math.floor(i / w));
}

function coordToIndex(
  x: number,
  y: number,
  w: number,
  h: number | undefined = undefined
) {
  if (x >= 0 && x < w && y >= 0 && (!h || y < h)) {
    return x + y * w;
  } else return -1;
}

function distanceBetweenIndices(i0: number, i1: number, w: number) {
  const coord0 = indexToCoord(i0, w);
  const coord1 = indexToCoord(i1, w);
  return Math.abs(coord0.x - coord1.x) + Math.abs(coord0.y - coord1.y);
}

function distVecBetweenIndices(i0: number, i1: number, w: number) {
  const coord0 = indexToCoord(i0, w);
  const coord1 = indexToCoord(i1, w);
  return { x: coord1.x - coord0.x, y: coord1.y - coord0.y };
}

function areIndicesAligned(i0: number, i1: number, w: number) {
  const coord0 = indexToCoord(i0, w);
  const coord1 = indexToCoord(i1, w);
  return coord0.x - coord1.x == 0 || coord0.y - coord1.y == 0;
}

function positionToIndex(
  x: number,
  y: number,
  w: number,
  h: number | undefined = undefined
) {
  const coord = positionToCoord(x, y);
  return coordToIndex(coord.x, coord.y, w, h);
}

function doesFill(index: number, counterIndex: number, pathGridWidth: number) {
  const counterGridWidth = pathGridWidth + 1;
  const offsets = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ];
  const x = index % pathGridWidth;
  const y = Math.floor(index / pathGridWidth);
  return offsets.some(
    (v) => positionToIndex(x + v.x, y + v.y, counterGridWidth) == counterIndex
  );
}

function drawNumberCells(path: number[], config: LevelConfig) {
  const container = new PIXI.Container();
  const scale = 10; // Use a scale factor to keep circles from tesselating at lower resolution
  container.scale.set(1.0 / scale);
  const circles = container.addChild(new PIXI.Graphics());
  let completed = true;
  for (let i = 0; i < config.numbers.length; ++i) {
    const count =
      config.numbers[i].count -
      path.filter((v) => doesFill(v, config.numbers[i].index, config.width))
        .length;
    if (count != 0) completed = false;
    const pos = indexToPosition(config.numbers[i].index, config.width + 1);

    const size = 0.27;
    pos.x = (pos.x - 0.5) * scale;
    pos.y = (pos.y - 0.5) * scale;
    // circles.moveTo(pos.x, pos.y);
    PIXI.GraphicsContext.defaultStrokeStyle;
    circles
      .rotateTransform(Math.PI / 4)
      .translateTransform(pos.x, pos.y)
      .rect(-size * scale, -size * scale, size * scale * 2, size * scale * 2)
      .fill({
        color: "white",
        alpha: count == 0 ? 0.5 : 1.0,
      })
      .resetTransform();

    const text = container.addChild(
      new PIXI.Text({
        text: count == 0 ? "✓" : count,
        style: {
          fontSize: 22,
          fontFamily: "Arial Bold",
          fill: 0x1c1c1c,
        },
      })
    );
    text.position = pos;
    text.anchor.set(0.5);
    text.scale.set(0.02 * scale, 0.02 * scale);
  }
  circles.label = LABEL_NUMBER_CELLS;

  const startPos = indexToPosition(config.startIndex, config.width);
  circles
    .translateTransform(startPos.x * scale, startPos.y * scale)
    .circle(0, 0, 0.3 * scale)
    .fill({
      color: "white",
    })
    .resetTransform();

  const endPos = indexToPosition(config.endIndex, config.width);
  circles
    .translateTransform(endPos.x * scale, endPos.y * scale)
    .circle(0, 0, 0.3 * scale)
    .stroke({
      color: "white",
      alpha: completed ? 1.0 : 0.5,
    })
    .resetTransform();

  return container;
}

function drawRibbon(
  path: number[],
  levelConfig: LevelConfig,
  ribbon: PIXI.Graphics | undefined = undefined,
  offset: { x: number; y: number } = { x: 0, y: 0 }
) {
  if (ribbon) ribbon.clear();
  else ribbon = new PIXI.Graphics();
  if (path.length > 0) {
    {
      const pos = indexToPosition(path[0], levelConfig.width);
      ribbon.moveTo(pos.x, pos.y);
    }
    for (let i = 1; i < path.length; ++i) {
      const pos = indexToPosition(path[i], levelConfig.width);
      ribbon.lineTo(pos.x, pos.y);
    }
    const lastPos = indexToPosition(path[path.length - 1], levelConfig.width);
    ribbon.lineTo(lastPos.x + offset.x + 0.0001, lastPos.y + offset.y); // Add a tiny offset so a dot is also rendered
    ribbon.stroke({ color: 0xff0000, width: 0.9, join: "round", cap: "round" });
  }
  ribbon.label = LABLE_RIBBON;
  return ribbon;
}

function drawGrid(w: number, h: number) {
  const scale = 10; // Use a scale factor to keep circles from tesselating at lower resolution
  const result = new PIXI.Graphics();
  result.scale.set(1.0 / scale);

  result
    .roundRect(0, 0, w * scale, h * scale, 0.5 * scale)
    .fill({ color: 0x1b1b1b })
    .stroke({ width: 0.02 * scale, color: 0x9a9999 });

  for (let x = 1; x < w; ++x) {
    result.moveTo(x * scale, 0);
    result.lineTo(x * scale, h * scale);
  }
  for (let y = 1; y < h; ++y) {
    result.moveTo(0, y * scale);
    result.lineTo(w * scale, y * scale);
  }
  result.stroke({ width: 0.02 * scale, color: 0x9a9999 });

  return result;
}

export function drawBoard(container: PIXI.Container, level: Level) {
  container.addChild(drawGrid(level.config.width, level.config.height));
  container.addChild(drawRibbon(level.path, level.config));
  container.addChild(drawNumberCells(level.path, level.config));
}

function validateOffsetDirection(
  offset: { x: number; y: number },
  config: LevelConfig,
  path: number[]
) {
  const currentCoord = indexToCoord(path[path.length - 1], config.width);
  const coordInOffset = {
    x: currentCoord.x + Math.sign(offset.x),
    y: currentCoord.y + Math.sign(offset.y),
  };
  const locationInOffset = coordToIndex(
    coordInOffset.x,
    coordInOffset.y,
    config.width,
    config.height
  );
  if (locationInOffset != -1 && !path.includes(locationInOffset)) {
    return offset;
  }
  return { x: 0, y: 0 };
}

// Reacting to pointer offset linearly doesn't look great, apply a curve to it
function applyOffsetCurve(offset: { x: number; y: number }) {
  return {
    x: Math.sign(offset.x) * offset.x ** 2,
    y: Math.sign(offset.y) * offset.y ** 2,
  };
}

function replaceByLabel(parent: PIXI.Container, newChild: PIXI.Container) {
  const existingChild = parent.getChildByLabel(newChild.label);
  if (existingChild) {
    parent.removeChild(existingChild);
  }
  parent.addChild(newChild);
}

function getPrimaryAndSecondaryDirections(
  sourceIndex: number,
  targetIndex: number,
  width: number
) {
  // TODO: Use cursor offset to determine a more precise primary/secondary direction
  const dist = distVecBetweenIndices(sourceIndex, targetIndex, width);

  const primaryDir = {
    x: Math.abs(dist.x) > Math.abs(dist.y) ? Math.sign(dist.x) : 0,
    y: Math.abs(dist.x) > Math.abs(dist.y) ? 0 : Math.sign(dist.y),
  };
  const secondaryDir = {
    x: Math.abs(dist.x) > Math.abs(dist.y) ? 0 : Math.sign(dist.x),
    y: Math.abs(dist.x) > Math.abs(dist.y) ? Math.sign(dist.y) : 0,
  };
  return [primaryDir, secondaryDir];
}

export async function choosePath(
  container: PIXI.Container,
  level: Level,
  ct: CancellationToken
): Promise<number[]> {
  // Reuse existing ribbon if possible, since I'm unsure of the performance implications of constantly creating new Graphics objects.
  const ribbon = (container.getChildByLabel(LABLE_RIBBON) ??
    container.addChild(drawRibbon(level.path, level.config))) as PIXI.Graphics;

  while (true) {
    const eventDown = await Utils.pointerDown(container, ct);
    const location = positionToIndex(
      eventDown.localX,
      eventDown.localY,
      level.config.width,
      level.config.height
    );

    if (
      level.path.length > 0 ||
      true /*distanceBetweenIndices(location, level.config.startIndex, level.config.width) < 2*/
    ) {
      // Reset path to selected cell
      let currentPath =
        location == level.config.startIndex
          ? [level.config.startIndex]
          : level.path.indexOf(location) != -1
            ? level.path.slice(0, level.path.indexOf(location) + 1)
            : level.path;
      console.log(currentPath);
      if (currentPath.length == 0) {
        currentPath = [level.config.startIndex]; // Implicitly start from first index
      }

      replaceByLabel(container, drawNumberCells(currentPath, level.config));
      drawRibbon(currentPath, level.config, ribbon);

      let pointerPositionLpf = { x: eventDown.localX, y: eventDown.localY };

      const cts2 = ct.link();
      const ct2 = cts2.token();
      let posEvent = eventDown;
      await Promise.race([
        // Drag path
        (async () => {
          while (true) {
            const newLocation = positionToIndex(
              posEvent.localX,
              posEvent.localY,
              level.config.width,
              level.config.height
            );

            if (
              newLocation != -1 &&
              newLocation != currentPath[currentPath.length - 1]
            ) {
              const previousLocation = currentPath[currentPath.length - 1];
              const previousCoord = indexToCoord(
                previousLocation,
                level.config.width
              );

              const exists = currentPath.indexOf(newLocation);
              if (currentPath.length > 1 && exists == currentPath.length - 2) {
                // Backtrack to previous location
                currentPath = currentPath.slice(0, currentPath.length - 1);
                replaceByLabel(
                  container,
                  drawNumberCells(currentPath, level.config)
                );
              } else {
                // Find straightest path to target location
                const findReachablePath = (
                  fromCoord: {
                    x: number;
                    y: number;
                  },
                  dir: {
                    x: number;
                    y: number;
                  },
                  isFirstStep: boolean = false
                ): number[] | null => {
                  if (dir.x == 0 && dir.y == 0) {
                    return null;
                  }

                  const coord = {
                    x: fromCoord.x + dir.x,
                    y: fromCoord.y + dir.y,
                  };

                  const index = coordToIndex(
                    coord.x,
                    coord.y,
                    level.config.width,
                    level.config.height
                  );

                  if (!isFirstStep) {
                    if (index == -1 || currentPath.indexOf(index) != -1) {
                      return null;
                    }
                  }

                  if (index == newLocation) return [index];

                  {
                    const [primaryDir, secondaryDir] =
                      getPrimaryAndSecondaryDirections(
                        index,
                        newLocation,
                        level.config.width
                      );

                    return [
                      index,
                      ...(findReachablePath(coord, primaryDir) ||
                        findReachablePath(coord, secondaryDir) ||
                        []),
                    ];
                  }
                };

                const [primaryDir, secondaryDir] =
                  getPrimaryAndSecondaryDirections(
                    previousLocation,
                    newLocation,
                    level.config.width
                  );

                const reachablePath = [
                  ...(findReachablePath(previousCoord, primaryDir) ||
                    findReachablePath(previousCoord, secondaryDir) ||
                    []),
                ];

                // Create path only if we were able to reach the location
                if (reachablePath[reachablePath.length - 1] == newLocation) {
                  currentPath = [...currentPath, ...reachablePath!];
                  replaceByLabel(
                    container,
                    drawNumberCells(currentPath, level.config)
                  );
                }
              }
            }

            const lastPosition = indexToPosition(
              currentPath[currentPath.length - 1],
              level.config.width
            );

            const offsetX = posEvent.localX - lastPosition.x;
            const offsetY = posEvent.localY - lastPosition.y;
            const maxOffset = 0.5;
            const offset = applyOffsetCurve(
              validateOffsetDirection(
                Math.abs(offsetX) > Math.abs(offsetY)
                  ? {
                      x: Math.max(-maxOffset, Math.min(offsetX, maxOffset)),
                      y: 0,
                    }
                  : {
                      x: 0,
                      y: Math.max(-maxOffset, Math.min(offsetY, maxOffset)),
                    },
                level.config,
                currentPath
              )
            );

            drawRibbon(currentPath, level.config, ribbon, offset);

            posEvent = await Utils.pointerMove(
              container,
              eventDown.pointerId,
              ct2
            );
          }
        })(),
        // End drag
        Utils.pointerUp(container, eventDown.pointerId, ct2),
      ]);
      cts2.cancel();

      if (currentPath.length == 1) currentPath = [];
      drawRibbon(currentPath, level.config, ribbon);
      replaceByLabel(container, drawNumberCells(currentPath, level.config));
      return currentPath;
    }
  }
}

export function isCompleted(config: LevelConfig, path: number[]) {
  return config.numbers.every(
    (num) =>
      num.count -
        path.filter((i) => doesFill(i, num.index, config.width)).length ==
      0
  ) && path.length > 0 && path[path.length - 1] == config.endIndex;
}
