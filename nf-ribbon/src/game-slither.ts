import {
  loadJSON,
  onTick,
  CancellationToken,
  CancellationTokenSource,
} from "./utils";
import * as PIXI from "pixi.js";
import * as Utils from "./utils";
import * as Client from "./client-slither";
import * as Tween from "./tween";
import * as ExMath from "./ExtraMath";
import { LevelConfig, Model } from "./model-slither";
import * as Config from "./config";
import * as Save from "./save";

const levelCount = 9;
let loadedLevelCount = 0;

export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;
  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  try {
    const levels: { [key: number]: LevelConfig } = {};

    while (true) {
      if (levels[model.currentLevelIndex] == undefined) {
        const name = "levels-slither/level-" + (model.currentLevelIndex + 1) + ".json";
        levels[model.currentLevelIndex] =
          await Utils.loadJSON<LevelConfig>(name);
      }

      model.currentLevel = {
        config: JSON.parse(JSON.stringify(levels[model.currentLevelIndex])),
        path: [],
      };

      const config = model.currentLevel.config;
      const width = model.currentLevel.config.width;
      const height = model.currentLevel.config.height;
      const gameContainer = root.addChild(new PIXI.Container());

      const topBar = root.addChild(new PIXI.Container());
      topBar.y -= 900;

      const buttonPrev = topBar.addChild(
        new PIXI.Graphics()
          .scaleTransform(50)
          .translateTransform(-150, 0)
          .moveTo(0, 1)
          .lineTo(-1, 0)
          .lineTo(0, -1)
          .fill(0xffffff)
      );
      const buttonNext = topBar.addChild(
        new PIXI.Graphics()
          .scaleTransform(50)
          .translateTransform(150, 0)
          .moveTo(0, 1)
          .lineTo(1, 0)
          .lineTo(0, -1)
          .fill(0xffffff)
      );

      const title = topBar.addChild(
        new PIXI.Text({
          text: "Level " + (model.currentLevelIndex + 1).toString(),
          style: { fontSize: 64, fontFamily: "Comic Sans MS", fill: 0xffffff },
        })
      );
      title.anchor.set(0.5, 0.5);

      const completedContainer = topBar.addChild(
        new PIXI.Text({
          text: "Completed!",
          style: { fontSize: 75, fontFamily: "Comic Sans MS", fill: 0xffffff },
        })
      );
      completedContainer.anchor.set(0.5, 0.5);
      completedContainer.position.set(0, 200);
      completedContainer.visible = false;

      gameContainer.scale.set(125, 125);
      gameContainer.position.set(
        (-(width - (width % 2)) / 2) * gameContainer.scale.x,
        (-(height - (height % 2)) / 2) * gameContainer.scale.y
      );

      const gridContainer = gameContainer.addChild(new PIXI.Container());
      Client.drawBoard(gridContainer, model.currentLevel);

      const ct = cts.token();

      let path: number[] = [];
      let done = false;

      const cts2 = ct.link();
      await Promise.race([
        (async function () {
          while (!done) {
            const newPath = await Client.choosePath(
              gridContainer,
              model.currentLevel!,
              cts2.token()
            );

            model.currentLevel!.path = newPath;

            // Check if number locations appear in correct order in path
            /*
            done = model.currentLevel!.config.numberLocations.every((numberPosition, numberIndex) =>
              model.currentLevel!.path.filter(i => config.numberLocations.includes(i)).indexOf(numberPosition) == numberIndex
            ) && model.currentLevel!.path.length == model.currentLevel!.config.width * model.currentLevel!.config.height;
             */
            done = Client.isCompleted(model.currentLevel!.config, newPath);
          }


          completedContainer.visible = true;
          await Utils.delay(1, cts2.token());
          model.currentLevelIndex = (model.currentLevelIndex + 1) % levelCount;
        })(),
        (async function () {
          await Utils.click(buttonPrev, cts2.token());
          model.currentLevelIndex =
            (model.currentLevelIndex - 1 + levelCount) % levelCount;
        })(),
        (async function () {
          await Utils.click(buttonNext, cts2.token());
          model.currentLevelIndex = (model.currentLevelIndex + 1) % levelCount;
        })(),
      ]);
      cts2.cancel();

      Save.save(model);
      root.removeChild(gameContainer);
      root.removeChild(topBar);
    }
  } catch (e) {
    console.error(e);
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
