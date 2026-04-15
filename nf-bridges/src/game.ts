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
import * as ExMath from "./ExtraMath";
import { LevelConfig, Model } from "./model";
import * as Config from "./config";
import * as Save from "./save";

const levelCount = 165
let loadedLevelCount = 0

export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;
  if (model == undefined) {
    model = { currentLevelIndex: 0 };
  }
  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  try {
    const levels:{[key: number]: LevelConfig} = {};
    /*
    for (let i = 1; i <= levelCount; ++i)
    {
      const name = "levels/level-" + i + ".json";
      levels.push(await Utils.loadJSON<LevelConfig>(name));
    }
      */
    while (true) {
      if (levels[model.currentLevelIndex] == undefined)
      {
        const name = "levels/level-" + (model.currentLevelIndex + 1) + ".json";
        levels[model.currentLevelIndex] = await Utils.loadJSON<LevelConfig>(name);
      }

      model.currentLevel = {
        config: JSON.parse(JSON.stringify(levels[model.currentLevelIndex])),
        connections: [],
      };

      const config = model.currentLevel.config;

      // For button islands:
      
      for (let i = 0; i < config.width * config.height; ++i)
      {
        config.grid[i] = config.grid[i] * 2;
      }
      model.currentLevel.config.grid[model.currentLevel.config.endIndex]--; // For button islands
      

      model.currentLevel.config.grid[model.currentLevel.config.startIndex]++; // For hoop islands

      const width = model.currentLevel.config.width;
      const height = model.currentLevel.config.height;
      const gameContainer = root.addChild(new PIXI.Container());
      const topBar = root.addChild(new PIXI.Container());
      topBar.y -= 900;
      
      
      const buttonPrev = topBar.addChild(
        new PIXI.Graphics().scaleTransform(50).translateTransform(-150, 0).rect(-1.5, -1.5, 3, 3).fill(0xb0d8da).moveTo(0, 1).lineTo(-1, 0).lineTo(0, -1).fill(0x222222)
      )
      const buttonNext = topBar.addChild(
        new PIXI.Graphics().scaleTransform(50).translateTransform(150, 0).rect(-1.5, -1.5, 3, 3).fill(0xb0d8da).moveTo(0, 1).lineTo(1, 0).lineTo(0, -1).fill(0x222222)
      )
      const buttonReset = topBar.addChild(
        new PIXI.Text({
          text: "Restart",
          style: { fontSize: 64, fontFamily: "Comic Sans MS", fill: 0x222222 },
        })
      )
      buttonReset.anchor.set(0.5, 0.5)
      buttonReset.position.set(0, 100)
      const title = topBar.addChild(
        new PIXI.Text({
          text: "Level " + (model.currentLevelIndex + 1).toString(),
          style: { fontSize: 64, fontFamily: "Comic Sans MS", fill: 0x222222 },
        })
      );
      title.anchor.set(0.5, 0.5)

      // const bgTexture = await PIXI.Assets.load("bg.png");
      gameContainer.addChild(
        new PIXI.Graphics().rect(-100, -100, 200, 200).fill(0xb0d8da)
      );
      /*
      const bg = grid.addChild(new PIXI.TilingSprite(bgTexture, 500, 500))
      bg.localColor = 0xb0d8da;
      bg.localAlpha = 0.5;
      // bg.pivot.set(0.5, 0.5)
      bg.scale.set(0.05, 0.05)
      bg.position.set(-10, -10)
      */
      gameContainer.scale.set(125, 125);
      gameContainer.position.set(
        (-(width - (width % 2)) / 2) * gameContainer.scale.x,
        (-(height - (height % 2)) / 2) * gameContainer.scale.y
      );
      const birdges: Client.Bridge[] = [];
      const backgroundLinesContainer = gameContainer.addChild(new PIXI.Container());
      const bridgesContainer = gameContainer.addChild(new PIXI.Container());
      const gridContainer = gameContainer.addChild(new PIXI.Container());
      // let islands = Client.drawGrid(model, gridContainer);
      let islands = Client.drawButtonGrid(model, gridContainer);

      const ct = cts.token();

      let path = [model.currentLevel.config.startIndex];
      let done = false;

      const cts2 = ct.link();
      await Promise.race([
        (async function () {
          while (!done) {
            // backgroundLinesContainer.removeChildren();
            // Client.drawBackgroundLines(model, birdges, backgroundLinesContainer);
            path = await Client.chooseButtonIsland(birdges, islands, bridgesContainer, gameContainer, path, model, ct);
            /*
            path = await Client.chooseHoopIsland(
              birdges,
              islands,
              bridgesContainer,
              gameContainer,
              path,
              model,
              cts2.token()
            );
            */
            

            //await Client.rotateIsland(gridContainer, bridgesContainer, grid, model, ct);

            done = true; // Done unless otherwise proven...
            for (let i = 0; i < model.currentLevel.config.grid.length; ++i) {
              // const visitCount = Client.calcHoopVisits(i, path);
              const visitCount = Client.calcButtonVisits(i, path);
              if (visitCount != model.currentLevel.config.grid[i]) done = false;
            }

            // await Client.addBridge(birdges, islands, bridgesContainer, grid, model, ct)
          }

          bridgesContainer.addChild(Client.drawBridges(birdges, width));

          await Utils.delay(1, cts2.token());
          model.currentLevelIndex = (model.currentLevelIndex + 1) % levelCount;
        })(),
        (async function () {
          await Utils.click(buttonPrev, cts2.token());
          model.currentLevelIndex = (model.currentLevelIndex - 1 + levelCount) % levelCount;

        })(),
        (async function () {
          await Utils.click(buttonReset, cts2.token());

        })(),
        (async function () {
          await Utils.click(buttonNext, cts2.token());
          model.currentLevelIndex = (model.currentLevelIndex + 1) % levelCount;
        })(),
      ]);

      Save.save(model);
      root.removeChild(gameContainer);
    }
  } catch (e) {
    console.error(e);
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
