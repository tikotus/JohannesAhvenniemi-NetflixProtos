import * as PIXI from "pixi.js";
import { Level, LevelConfig, Model } from "./model";
import * as Utils from "./utils";
import { CancellationToken } from "./utils";
import { lerp } from "./ExtraMath";
import { OutlineFilter } from "pixi-filters";

const LABEL_NUMBER_CELLS = "numberCells";
const LABLE_RIBBON = "ribbon";
const LABLE_RIBBON_FAULTY = "ribbonFaulty";
const LABEL_GRID = "grid";
const LABEL_FENCES = "fences";
const LABEL_BG = "bg";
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

function coordToIndex(x: number, y: number, w: number, h: number) {
  x = Math.max(0, Math.min(w - 1, x));
  y = Math.max(0, Math.min(h - 1, y));
  return x + y * w;
}

function indexToDualIndices(i: number, w: number) {
  const wd = w + 1;
  const { x, y } = indexToCoord(i, w);

  return [
    y * wd + x, // bottom-left
    y * wd + (x + 1), // bottom-right
    (y + 1) * wd + x, // top-left
    (y + 1) * wd + (x + 1), // top-right
  ];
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

function positionToIndex(x: number, y: number, w: number, h: number) {
  const coord = positionToCoord(x, y);
  return coordToIndex(coord.x, coord.y, w, h);
}

function getHighestCompletedIndex(path: number[], config: LevelConfig) {
  return path
    .filter((v) => config.numberLocations.includes(v))
    .map((i) => config.numberLocations.findIndex((loc) => loc == i))
    .reduce((acc, curr) => (curr == acc + 1 ? acc + 1 : acc), -1);
}

function drawNumberCells(path: number[], config: LevelConfig) {
  const container = new PIXI.Container();
  const scale = 10; // Use a scale factor to keep circles from tesselating at lower resolution
  container.scale.set(1.0 / scale);
  const circles = container.addChild(new PIXI.Graphics());
  const highestCompletedIndex = getHighestCompletedIndex(path, config);

  for (let i = 0; i < config.numberLocations.length; ++i) {
    const isNext = highestCompletedIndex == i - 1;
    const isCorrect = highestCompletedIndex >= i;
    const pos = indexToPosition(config.numberLocations[i], config.width);

    pos.x *= scale;
    pos.y *= scale;
    circles.moveTo(pos.x, pos.y);
    PIXI.GraphicsContext.defaultStrokeStyle;
    circles.circle(pos.x, pos.y, 0.38 * scale).fill({
      color:
        (!config.word || highestCompletedIndex == -1) && isNext
          ? 0xf22f27
          : !config.word && isCorrect
            ? 0xc22f27
            : 0xffffff,
    });

    const text = container.addChild(
      new PIXI.Text({
        text: config.word ? config.word.toUpperCase().charAt(i) : i + 1,
        style: {
          fontSize: 22,
          fontFamily: "Arial Bold",
          fill: !config.word && (isNext || isCorrect) ? 0xffffff : 0x1c1c1c,
        },
      }),
    );
    text.position = pos;
    text.anchor.set(0.5);
    text.scale.set(0.02 * scale, 0.02 * scale);
  }
  container.label = LABEL_NUMBER_CELLS;
  return container;
}

function drawRibbon(
  path: number[],
  levelConfig: LevelConfig,
  ribbon: PIXI.Graphics,
  ribbonFaulty: PIXI.Graphics,
  offset: { x: number; y: number } = { x: 0, y: 0 },
  widthFactor = 1.0,
) {
  ribbon.clear();
  ribbonFaulty.clear();
  let activeRibbon = ribbon;
  if (path.length > 0) {
    let currentPos = { x: 0, y: 0 };
    function endRibbonPath(
      ribbon: PIXI.Graphics,
      offset: { x: number; y: number },
    ) {
      ribbon.lineTo(currentPos.x + offset.x + 0.0001, currentPos.y + offset.y); // Add a tiny offset so a dot is also rendered
      ribbon.stroke({
        color: 0xff0000,
        width: 0.7 * widthFactor,
        join: "round",
        cap: "round",
      });
    }

    {
      const pos = indexToPosition(path[0], levelConfig.width);
      ribbon.moveTo(pos.x, pos.y);
      currentPos = { x: pos.x, y: pos.y };
    }

    let isOnCorrectPath = true;
    let numbersVisited: number = 1; // Path always starts from first number, so we've already visited one
    for (let i = 1; i < path.length; ++i) {
      const numberIndexAtLocation = levelConfig.numberLocations.indexOf(
        path[i],
      );
      const pos = indexToPosition(path[i], levelConfig.width);
      activeRibbon.lineTo(pos.x, pos.y);
      currentPos = { x: pos.x, y: pos.y };

      if (numberIndexAtLocation != -1) {
        if (numberIndexAtLocation == numbersVisited) {
          ++numbersVisited;
        } else if (isOnCorrectPath) {
          console.log("On wrong path");
          isOnCorrectPath = false;
          endRibbonPath(ribbon, { x: 0, y: 0 });
          ribbonFaulty.moveTo(pos.x, pos.y);
          activeRibbon = ribbonFaulty;
        }
      }
    }

    endRibbonPath(activeRibbon, offset);
  }

  ribbon.label = LABLE_RIBBON;
  ribbonFaulty.label = LABLE_RIBBON_FAULTY;
  return ribbon;
}

function drawGrid(w: number, h: number) {
  const scale = 10; // Use a scale factor to keep circles from tesselating at lower resolution
  const result = new PIXI.Graphics();
  result.label = LABEL_GRID;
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

function drawWord(path: number[], config: LevelConfig) {
  const scale = 10; // Use a scale factor to keep circles from tesselating at lower resolution

  const result = new PIXI.Graphics();
  result.scale.set(1.0 / scale);
  const letterSize = 0.5;

  // Center word
  result.x =
    config.width / 2 -
    (config.width % 2) -
    (config.word!.length - 1) * 0.5 * letterSize;
  result.y = -1; // Above the grid

  const lines = result.addChild(new PIXI.Graphics());

  const selectedLetters = path
    .filter((v) => config.numberLocations.includes(v))
    .map((i) =>
      config.word!.charAt(config.numberLocations.findIndex((loc) => loc == i)),
    );
  console.log(selectedLetters);

  for (let i = 0; i < config.word!.length; ++i) {
    const pos = new PIXI.Point(i * scale * letterSize, 0);
    if (i < selectedLetters.length || i == 0 || i == config.word!.length - 1) {
      const letter = result.addChild(
        new PIXI.Text({
          text: (i >= selectedLetters.length
            ? i == 0
              ? config.word!.charAt(0)
              : config.word!.charAt(config.word!.length - 1)
            : selectedLetters[i]
          ).toUpperCase(),
          style: {
            fontSize: 22,
            fontFamily: "Arial Bold",
            fill: 0xffffff,
          },
        }),
      );
      letter.alpha = i < selectedLetters.length ? 1.0 : 0.5;
      letter.position = pos;
      letter.anchor.set(0.5);
      letter.scale.set(0.02 * scale, 0.02 * scale);
    }
    lines.moveTo(pos.x - 1.5, pos.y + 2.5);
    lines.lineTo(pos.x + 1.5, pos.y + 2.5);
    lines.stroke({
      color: 0xffffff,
      alpha: i < selectedLetters.length ? 1.0 : 0.5,
      width: 0.5,
      join: "round",
      cap: "round",
    });
  }

  result.label = LABEL_WORD;

  return result;
}

function drawBg(
  level: Level,
  levelIndex: number,
  ribbon: PIXI.Graphics,
  ribbonFaulty: PIXI.Graphics,
) {
  const container = new PIXI.Container();

  function createBgSprite() {
    const bg = new PIXI.Sprite(
      PIXI.Assets.get(`img-${(levelIndex % 2) + 1}.png`),
    );
    bg.width = level.config.height + 0.1; // NOTE: Use height here, so we can use square images
    bg.height = level.config.height + 0.1;
    bg.x = -0.05 - (bg.width - level.config.width) * 0.5;
    bg.y = -0.05;
    return bg;
  }

  const bgNormal = createBgSprite();
  bgNormal.alpha = 0.0;
  bgNormal.label = LABEL_BG;

  const bgRibbon = createBgSprite();
  bgRibbon.mask = ribbon;
  {
    const colorFilter = new PIXI.ColorMatrixFilter();
    colorFilter.matrix = [
      0.3307, 0.6079, 0.0614, 0, 0.35, 0.1807, 0.7579, 0.0614, 0, 0.35, 0.1807,
      0.6079, 0.2114, 0, 0.35, 0, 0, 0, 1, 0,
    ];
    bgRibbon.filters = [colorFilter];
  }

  const bgRibbonFaulty = createBgSprite();
  bgRibbonFaulty.mask = ribbonFaulty;
  {
    const colorFilter = new PIXI.ColorMatrixFilter();
    colorFilter.matrix = [
      0.3307, 0.6079, 0.0614, 0, 0.45, 0.1807, 0.7579, 0.0614, 0, 0.45, 0.1807,
      0.6079, 0.2114, 0, 0.45, 0, 0, 0, 1, 0,
    ];
    const blurFilter = new PIXI.BlurFilter();
    blurFilter.strength = 10.0;
    bgRibbonFaulty.filters = [blurFilter, colorFilter];
  }

  container.addChild(bgRibbon);
  container.addChild(bgRibbonFaulty);
  container.addChild(bgNormal);

  return container;
}

function drawFences(level: LevelConfig) {
  const container = new PIXI.Container();
  const result = new PIXI.Graphics();
  container.addChild(result);
  const scale = 10; // Use a scale factor to keep circles from tesselating at lower resolution
  result.scale.set(1.0 / scale);
  for (const fence of level.fences) {
    const coord0 = indexToCoord(fence[0], level.width + 1); // Coordinates in dual grid
    result.moveTo(coord0.x * scale, coord0.y * scale);
    const coord1 = indexToCoord(fence[1], level.width + 1); // Coordinates in dual grid
    result.lineTo(coord1.x * scale, coord1.y * scale);
    console.log("Line");
  }

  result.stroke({ width: 0.1 * scale, color: 0xffffff });
  container.label = LABEL_FENCES;
  return container;
}

export function drawBoard(
  container: PIXI.Container,
  level: Level,
  levelIndex: number,
) {
  container.addChild(drawGrid(level.config.width, level.config.height));

  const ribbon = new PIXI.Graphics();
  const ribbonFaulty = new PIXI.Graphics();
  drawRibbon(level.path, level.config, ribbon, ribbonFaulty);
  container.addChild(ribbon);
  container.addChild(ribbonFaulty);

  container.addChild(drawBg(level, levelIndex, ribbon, ribbonFaulty));
  container.addChild(drawNumberCells(level.path, level.config));
  if (level.config.word) {
    container.addChild(drawWord(level.path, level.config));
  }

  container.addChild(drawFences(level.config));
}

export async function showCompletion(container: PIXI.Container, level: Level) {
  const grid = container.getChildByLabel(LABEL_GRID, true) as PIXI.Graphics;
  const bg = container.getChildByLabel(LABEL_BG, true) as PIXI.Sprite;
  const fences = container.getChildByLabel(
    LABEL_FENCES,
    true,
  ) as PIXI.Container;
  const numbers = container.getChildByLabel(
    LABEL_NUMBER_CELLS,
    true,
  ) as PIXI.Graphics;
  const ribbon = container.getChildByLabel(LABLE_RIBBON, true) as PIXI.Graphics;
  const ribbonFaulty = container.getChildByLabel(
    LABLE_RIBBON_FAULTY,
    true,
  ) as PIXI.Graphics;
  const FRAMES = 10;
  for (let i = 0; i < FRAMES; ++i) {
    const t = i / (FRAMES - 1.0);
    drawRibbon(
      level.path,
      level.config,
      ribbon,
      ribbonFaulty,
      { x: 0, y: 0 },
      lerp(1.0, 2.1, t),
    );
    numbers.alpha = lerp(1.0, 0.0, t);
    grid.alpha = lerp(1.0, 0.0, t);
    bg.alpha = lerp(0.0, 1.0, t);
    fences.alpha = lerp(1.0, 0.0, t);
    await Utils.tick();
  }
}

function validateOffsetDirection(
  offset: { x: number; y: number },
  config: LevelConfig,
  path: number[],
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
    config.height,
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
  width: number,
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

function isFenceInBetween(i0: number, i1: number, levelConfig: LevelConfig) {
  const indexSet0 = indexToDualIndices(i0, levelConfig.width);
  const indexSet1 = indexToDualIndices(i1, levelConfig.width);
  const shared = indexSet0.filter((i0) => indexSet1.includes(i0));
  console.log(i0, i1, indexSet0, indexSet1, shared);
  // Fence in between if the indices share 2 dual indices, and those shared indices are found in the fences list
  if (shared.length == 2) {
    return levelConfig.fences.find(
      (v) =>
        (v[0] == shared[0] && v[1] == shared[1]) ||
        (v[1] == shared[0] && v[0] == shared[1]),
    );
  }
}

export async function choosePath(
  container: PIXI.Container,
  level: Level,
  ct: CancellationToken,
) {
  // Reuse existing ribbon if possible, since I'm unsure of the performance implications of constantly creating new Graphics objects.
  const ribbon = container.getChildByLabel(LABLE_RIBBON) as PIXI.Graphics;
  const ribbonFaulty = container.getChildByLabel(
    LABLE_RIBBON_FAULTY,
  ) as PIXI.Graphics;

  while (true) {
    const eventDown = await Utils.pointerDown(container, ct);
    const location = positionToIndex(
      eventDown.localX,
      eventDown.localY,
      level.config.width,
      level.config.height,
    );

    const number = level.config.numberLocations.indexOf(location);
    // Dragging must start from a number, but that number must either be the first one, or one of the already entered numbers
    const completed = level.path.filter((v) =>
      level.config.numberLocations.includes(v),
    ).length;
    if (/*number == 0 || level.path.includes(location)*/ true) {
      // Reset path to selected cell
      let currentPath =
        number == 0
          ? [level.config.numberLocations[0]]
          : level.path.indexOf(location) != -1
            ? level.path.slice(0, level.path.indexOf(location) + 1)
            : level.path;
      if (currentPath.length == 0) {
        currentPath = [level.config.numberLocations[0]]; // Implicitly start from first index
      }

      replaceByLabel(container, drawNumberCells(currentPath, level.config));
      if (level.config.word) {
        replaceByLabel(container, drawWord(currentPath, level.config));
      }
      drawRibbon(currentPath, level.config, ribbon, ribbonFaulty);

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
              level.config.height,
            );

            if (
              newLocation != -1 &&
              newLocation != currentPath[currentPath.length - 1] &&
              !isFenceInBetween(
                currentPath[currentPath.length - 1],
                newLocation,
                level.config,
              )
            ) {
              const previousLocation = currentPath[currentPath.length - 1];
              const previousCoord = indexToCoord(
                previousLocation,
                level.config.width,
              );

              const exists = currentPath.indexOf(newLocation);
              if (currentPath.length > 1 && exists == currentPath.length - 2) {
                // Backtrack to previous location
                currentPath = currentPath.slice(0, currentPath.length - 1);
                replaceByLabel(
                  container,
                  drawNumberCells(currentPath, level.config),
                );
                if (level.config.word) {
                  replaceByLabel(
                    container,
                    drawWord(currentPath, level.config),
                  );
                }
              } else if (newLocation != previousLocation) {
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
                  isFirstStep: boolean = false,
                ): number[] | null => {
                  if (dir.x == 0 && dir.y == 0) {
                    return null;
                  }

                  const coord = {
                    x: fromCoord.x + dir.x,
                    y: fromCoord.y + dir.y,
                  };

                  const fromIndex = coordToIndex(
                    fromCoord.x,
                    fromCoord.y,
                    level.config.width,
                    level.config.height,
                  );
                  const index = coordToIndex(
                    coord.x,
                    coord.y,
                    level.config.width,
                    level.config.height,
                  );

                  if (!isFirstStep) {
                    if (
                      index == -1 ||
                      currentPath.indexOf(index) != -1 ||
                      isFenceInBetween(fromIndex, index, level.config)
                    ) {
                      return null;
                    }
                  }

                  if (index == newLocation) return [index];

                  {
                    const [primaryDir, secondaryDir] =
                      getPrimaryAndSecondaryDirections(
                        index,
                        newLocation,
                        level.config.width,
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
                    level.config.width,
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
                    drawNumberCells(currentPath, level.config),
                  );
                  if (level.config.word) {
                    replaceByLabel(
                      container,
                      drawWord(currentPath, level.config),
                    );
                  }
                }
              }
            }

            const lastPosition = indexToPosition(
              currentPath[currentPath.length - 1],
              level.config.width,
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
                currentPath,
              ),
            );

            drawRibbon(currentPath, level.config, ribbon, ribbonFaulty, offset);

            posEvent = await Utils.pointerMove(
              container,
              eventDown.pointerId,
              ct2,
            );
          }
        })(),
        // End drag
        Utils.pointerUp(container, eventDown.pointerId, ct2),
      ]);
      cts2.cancel();

      if (currentPath.length == 1) currentPath = [];
      drawRibbon(currentPath, level.config, ribbon, ribbonFaulty);
      replaceByLabel(container, drawNumberCells(currentPath, level.config));
      return currentPath;
    }
  }
}
