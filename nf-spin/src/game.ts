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

export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );


  try {
    while (true) {
      const width = 5;
      const height = 5;
      model.currentLevel = {
          config: {
            id: "test",
            width: width,
            height: height
          },
          rotations: [...Array(width*height).keys()].map(v => Math.floor(Math.random() * 6))
      }
      const grid = root.addChild(new PIXI.Container());
      grid.scale.set(250, 250)
        
      let basetx;

      function loadImage(src:string) {
        return fetch(src)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Failed to fetch image at ${src}`);
                }
                return response.blob();
            })
            .then(blob => {
                return new Promise((resolve, reject) => {
                    const img = new Image();
                    img.onload = () => resolve(img);
                    img.onerror = () => reject(new Error('Failed to load image from blob'));
                    img.src = URL.createObjectURL(blob);
                });
            });
    }
    

      const url = new URL(window.location.href);
      console.log(url)
      const argUrl = url.searchParams.get('image');
      const img:HTMLImageElement = await loadImage(argUrl ? ("http://adartis.fi:3123/proxy-image?url=" + url.searchParams.get('image')) : 'image.webp') as HTMLImageElement;
      // const myimg:HTMLImageElement = document.getElementById("picture") as HTMLImageElement;
      // console.log(myimg)
      basetx = PIXI.TextureSource.from({resource:img!})
      console.log(basetx)
    
      const gridContainer = Client.drawGrid(model, grid, basetx, cts.token());

      const ct = cts.token();

      let done = false;
      while (!done) {
        const e = await Utils.pointerDown(gridContainer, ct);
        const hex = Client.positionToHex(e.localX, e.localY)
        const i = hex.x + hex.y * model.currentLevel!.config.width;
        ++model.currentLevel.rotations[i];
        Client.rotateTile(i, model.currentLevel.rotations[i])

      }
      console.log("End")
      root.removeChild(grid);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
