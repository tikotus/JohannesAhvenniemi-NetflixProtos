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
import { LevelConfig, Model } from "./model";
import * as Config from "./config";


function mulberry32(seed:number) {
  return function() {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      console.log(seed)
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}



export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );


  try {
    const rand = mulberry32(123456);
    while (true) {
      console.log("foo")
      const width = 3;
      const height = 3;
      model.currentLevel = {
          config: {
            id: "test",
            width: width,
            height: height,
            grid: ['3', '6', '4', '2', '1', '5', 
                   '5', '4', '1', '6', '2', '3', 
                   '4', '2', '6', '3', '5', '1', 
                   '1', '5', '2', '4', '3', '6', 
                   '2', '3', '5', '1', '6', '4', 
                   '6', '1', '3', '5', '4', '2']
          },

          rotations: [...Array(width*height).keys()].map(v => 
            {
              const r = Math.floor(rand() * 4) + 1
              return r;

            }
          )
      }
      const grid = root.addChild(new PIXI.Container());
      grid.scale.set(250, 250)
        
      const gridContainer = Client.drawGrid(model, grid, cts.token());

      const ct = cts.token();

      let done = false;
      while (!done) {
        const e = await Utils.pointerDown(gridContainer, ct);
        const coord = Client.positionToCoord(e.localX, e.localY)
        const i = coord.x + coord.y * model.currentLevel!.config.width;
        ++model.currentLevel.rotations[i];
        Client.rotateTile(i, model.currentLevel.rotations[i])

      }
      root.removeChild(grid);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
