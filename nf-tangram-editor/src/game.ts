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
import { LevelConfig, Model, Block } from "./model";
import * as Mesh from "./mesh";
import * as Config from "./config";

export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  try {
    while (true) {
      const playArea = root.addChild(new PIXI.Container());
      playArea.scale.set(100, 100);

      const ct = cts.token();

      const result = await Client.paint(playArea, ct);


      await Utils.never(ct);
      root.removeChild(playArea);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
