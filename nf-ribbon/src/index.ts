/*
This file contains the basics to get the game up and running:
Setting up PixiJS, loading assets, loading saved game if such exists, starting the ticker.
Game agnostic.
*/

import * as PIXI from "pixi.js";
import * as Utils from "./utils";
import { game } from "./game";
import * as Save from "./save";
import { sound } from "@pixi/sound";
import { designSize } from "./config";

init();

async function init() {
  // Create application
  const app = new PIXI.Application();
  const bg = new PIXI.Graphics();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    resolution: window.devicePixelRatio,
    antialias: true,
    preference: "webgl",
  });
  const canvas = document.body.appendChild(app.canvas);
  app.stage.addChild(bg);
  app.stage.on("pointercancel", () => console.log("POINTER CANCEL!"));

  app.stage.on("lostpointercapture", () =>
    console.log("POINTER CAPTURE LOST!")
  );
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      // console.log('The user might be interacting with the UI or switching apps.');
    }
  });

  window.addEventListener("pointercancel", () =>
    console.log("WINDOW POINTER CANCEL")
  );

  window.addEventListener("resize", function () {
    // console.log('The viewport size changed.');
  });

  window.addEventListener("blur", function () {
    // console.log('The page lost focus.');
  });

  window.addEventListener("focus", function () {
    // console.log('The page gained focus.');
  });

  // Setup reactive resizing
  function resize() {
    const safeAreaInsetTop = parseInt(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--safe-area-inset-top"
      ),
      10
    );
    // console.log("Resize " + window.innerWidth);
    app.renderer.resize(
      window.innerWidth,
      window.innerHeight - safeAreaInsetTop
    );

    bg.rect(-(designSize - app.renderer.width) / 2, -app.renderer.height/2, designSize, app.renderer.height).fill(
      new PIXI.FillGradient({
        type: "radial",
        innerRadius: 0.1,
        scale:1.5,
        rotation:Math.PI / 2,
        colorStops: [
          { offset: 0, color: 0xD22F27 },
          { offset: 1, color: "black" },
        ],
      } as PIXI.RadialGradientOptions)
    );
  }
  resize();
  window.onresize = function () {
    resize();
  };

  // Load assets
  await PIXI.Assets.load(["img-1.png"]);
  await PIXI.Assets.load(["img-2.png"]);

  // Start ticker and game
  app.ticker.add((ticker) => {
    Utils.onTick(ticker.deltaMS / 1000);
  });
  try {
    await game(Save.load(), app);
  } finally {
    console.log("Cleanup");
    canvas.remove();
  }
}
