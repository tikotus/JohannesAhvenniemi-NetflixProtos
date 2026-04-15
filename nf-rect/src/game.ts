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
  /*
  for (let num of level.config.numbers) {
    if (
      Client.countFilledNeighbors(num[0], num[1], level.cellStates) != num[2]
    ) {
      return false;
    }
  }
  return true;
  */
  return false;
}

export async function game(model: Model, app: PIXI.Application) {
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
        areas:[],
        tool: Tool.Fill,
      };

      const width = model.currentLevel.config.cells.reduce((acc, curr) => Math.max(acc, curr[0]), 0) + 1
      const height = model.currentLevel.config.cells.reduce((acc, curr) => Math.max(acc, curr[1]), 0) + 1    

      const gridContainer = root.addChild(new PIXI.Container());
      gridContainer.scale.set(150, 150);
      gridContainer.addChild(new PIXI.Graphics().rect(0, 0, width - 1, height -1).fill({color:0x000000}))


      const bounds = gridContainer.getLocalBounds();
      gridContainer.pivot = {
        x: (bounds.minX + bounds.maxX) / 2.0,
        y: (bounds.minY + bounds.maxY) / 2.0,
      };
      gridContainer.position = { x: 0, y: 0 };
      
    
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
      while (true) {
        let grid = Client.drawGrid(model, gridContainer);
        const rect = await Client.selectRect(model, grid, gridContainer, ct);
        model.currentLevel.areas.push(rect)
        grid.destroy();
      }

      model.currentLevelIndex = (model.currentLevelIndex + 1) % levels.length;
      Save.save(model);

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
