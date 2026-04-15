import {
  loadJSON,
  onTick,
  CancellationToken,
  CancellationTokenSource,
} from "./utils";
import * as PIXI from "pixi.js";
import * as Utils from "./utils";
import * as Client from "./client";
import * as Tween from "./tween";
import * as ExMath from "./ExtraMath"
import { LevelConfig, Model, SelectionType } from "./model";
import * as Config from "./config";

export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  let levels = [
    "level-6-63-0.json",
    "level-6-67-0.json",
    "level-6-70-0.json",
    "level-6-62-0.json",
  ];
  let levelIndex = Math.floor(Math.random() * levels.length);

  try {
    while (true) {
      const levelConfig = await Utils.loadJSON<LevelConfig>(
        levels[levelIndex]
      );
      console.log(levelConfig);
      model.currentLevel = {
        config: levelConfig,
        selections: [],
      };

      const grid = root.addChild(new PIXI.Graphics());
      Client.drawGrid(model, grid, cts.token());

      const ct = cts.token();
      let done = false;
      while (!done) {
        const e = await Utils.pointerDown(grid, ct);
        console.log(e);
        const x = Math.floor(
          (e.x * 0.5 + 0.5) * model.currentLevel.config.size
        );
        const y = Math.floor(
          (e.y * 0.5 + 0.5) * model.currentLevel.config.size
        );
        if (
          x >= 0 &&
          x < model.currentLevel.config.size &&
          y >= 0 &&
          y < model.currentLevel.config.size
        ) {
          const index = y * model.currentLevel.config.size + x;
          while (model.currentLevel.selections.length <= index) {
            model.currentLevel.selections.push(SelectionType.None);
          }
          model.currentLevel.selections[index] =
            (model.currentLevel.selections[index] + 1) %
            (SelectionType.Cross + 1);
          console.log(model.currentLevel.selections);
          Client.drawGrid(model, grid, cts.token());

          const stars = new Set(
            model.currentLevel.selections
              .map((v, i) => (v != SelectionType.Cross ? i : -1))
              .filter((i) => i != -1)
          );
          console.log(stars);
          console.log(new Set(levelConfig.stars));
          console.log(Utils.areSetsEqual(stars, new Set(levelConfig.stars)));
          if (Utils.areSetsEqual(stars, new Set(levelConfig.stars))) {
            console.log("Done!");
            levelIndex = (levelIndex + 1) % levels.length;
            // await Utils.delay(2, ct);
            await Tween.atween(0.8, t => grid.scale.set(ExMath.lerp(1, 1.2, t)))
            await Utils.delay(1, ct);
            done = true;
          }
        }
      }

      root.removeChild(grid);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
