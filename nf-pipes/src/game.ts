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
      const width = 4;
      const height = 4;
      model.currentLevel = {
          config: {
            id: "test",
            width: width,
            height: height,
            pointy: true,
            grid: [...Array(width * height * 2).keys()].map(i => [0, 0, 0])
          },

          rotations: [...Array(width*height * 2).keys()].map(v => 
            {
              const r = Math.floor(rand() * 3)
              return r;

            }
          )
      }
      
      for (let y = 0; y < height; ++y)
      {
        for (let x = 0; x < width; ++x)
        {
          for (let dir of ["U", "D"])
          {
            let i = Client.coordToIndex([x, y, dir], model.currentLevel.config);
            let right = x < width - 1 || dir == "U" ? i + 1 : undefined;
            let down = y < height - 1 ? i + width * 2 + 1 : undefined;
            if (right)
            {
              let num = Math.floor(Math.random() * 2);
              model.currentLevel.config.grid[i][dir == "U" ? 2 : 1] = num;
              model.currentLevel.config.grid[right][dir == "U" ? 2 : 1] = num;
            }
            if (dir == "U" && down)
            {
              let num = Math.floor(Math.random() * 2);
              model.currentLevel.config.grid[i][0] = num;
              model.currentLevel.config.grid[down][0] = num;
            }
          }
        }
      }

      const grid = root.addChild(new PIXI.Container());
      grid.scale.set(250, 250)
        
      
      const ct = cts.token();
      
      const gridContainer = Client.drawGrid(model, grid, cts.token());
      let done = false;
      while (!done) {
        const event = await Utils.pointerDown(gridContainer, ct);      
        const coord = Client.pointToCoord(event.localX, event.localY, model.currentLevel.config.pointy);
        const i = Client.coordToIndex(coord, model.currentLevel.config);
        ++model.currentLevel.rotations[i];
        // gridContainer.removeFromParent();
        // console.log(i)
        Client.rotateTile(i, model.currentLevel.rotations[i])

      }
      root.removeChild(grid);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
