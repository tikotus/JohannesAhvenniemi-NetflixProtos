import {
  loadJSON,
  onTick,
  CancellationToken,
  CancellationTokenSource,
} from "./utils";
import * as PIXI from "pixi.js";
import * as Save from "./save";
import * as Utils from "./utils";
import * as Client from "./client";
import * as Hex from "./hex";
import * as Tween from "./tween";
import * as ExMath from "./ExtraMath";
import { Level, LevelConfig, Model, Tool } from "./model";
import * as Config from "./config";
import * as Solve from "./solve";
import { link } from "fs";

function allCorrect(level: Level) {
  // Check if all cells are filled
  /*
  for (let cell of level.config.coords) {
    const cellState = level.cellStates.find(v => v[0] == cell[0] && v[1] == cell[1]);
    if (cellState == undefined || (cellState[2] != 1 && cellState[2] != 2)) {
      return false;
    }
  }
    */
  // Check if all numbers are correct
  for (let num of level.config.numbers) {
    if (
      Client.countFilledNeighbors(num[0], num[1], level.cellStates) != num[2]
    ) {
      return false;
    }
  }
  return true;
}

export async function game(model: Model, app: PIXI.Application) {
  Solve.init();
  const levels = await loadJSON<LevelConfig[]>("levels.json");
  const urlParams = new URLSearchParams(window.location.search);
  const levelParam = urlParams.get("level");
  if (levelParam) {
    console.log(levelParam);
    model.currentLevelIndex = (parseInt(levelParam) - 1) % levels.length;
  }

  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  try {
    while (true) {
      const levelIndex = model.currentLevelIndex;
      model.currentLevel = {
        config: await loadJSON<LevelConfig>(
          "levels/" + levels[levelIndex] + ".json"
        ),
        cellStates: [],
        tool: Tool.Fill,
      };

      const grid = root.addChild(new PIXI.Container());

      grid.scale.set(180, 180);

      const levelText = root.addChild(
        new PIXI.Text({
          text: "Level " + (levelIndex + 1),
          style: { fontSize: 64, fontFamily: "Comic Sans MS", fill: 0xffffff },
        })
      );
      levelText.anchor.set(0.5);
      levelText.position.set(0, -850);

      let isFirst = true;

      const innerCts = cts.token().link();
      const ct = innerCts.token();
      const toolSelector = Client.drawToolSelector(root, model, ct);
      while (true) {
        let gridContainer = Client.drawGrid(model, grid);

        if (allCorrect(model.currentLevel)) {
          for (let coord of model.currentLevel.config.cells) {
            const cell = model.currentLevel.cellStates.find((v) => v[0] == coord[0] && v[1] == coord[1]);
            if (cell) {
              if (cell[2] == 0) {
                cell[2] = 2;
              }
            }
            else {
              model.currentLevel.cellStates.push([
                coord[0],
                coord[1],
                2,
              ]);
              gridContainer.destroy();
              gridContainer = Client.drawGrid(model, grid);
            }
          }
          if (isFirst) {
            await Utils.never(cts.token()); // This happens when testing level shapes, let's just not do antyhing here.
          }

          break;
        }

        isFirst = false;

        const event = await Utils.pointerDown(gridContainer, ct);
        // await Solve.solve(model);
        const coord = Hex.positionToCoord(event.localX, event.localY, true);
        // NOTE: Only accept coords that exists. The input area can in theory exceed the actual grid area, e.g. with outlines.
        if (
          model.currentLevel.config.cells.find(
            (v) => v[0] == coord.q && v[1] == coord.r
          )
        ) {
          const cell = model.currentLevel.cellStates.find(
            (v) => v[0] == coord.q && v[1] == coord.r
          );
          if (cell) {
            if (model.currentLevel.tool == Tool.Fill) {
              cell[2] = cell[2] == 1 ? 0 : 1;
            } else if (model.currentLevel.tool == Tool.Cross) {
              cell[2] = cell[2] == 2 ? 0 : 2;
            }
          } else {
            model.currentLevel.cellStates.push([
              coord.q,
              coord.r,
              model.currentLevel.tool == Tool.Fill ? 1 : 2,
            ]);
          }
        }
        gridContainer.destroy();
      }

      model.currentLevelIndex = (model.currentLevelIndex + 1) % levels.length;
      Save.save(model);

      toolSelector.destroy();

      await Client.showLevelComplete(root, ct);

      innerCts.cancel();

      while (root.children[0]) {
        root.removeChild(root.children[0]);
      }
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
