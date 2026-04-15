import * as PIXI from "pixi.js";
import * as Utils from "./utils";
import { game } from "./game";
import * as Save from "./save";
import { sound } from '@pixi/sound';

init();


async function init() {
  // Create application
  const app = new PIXI.Application();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    resolution: window.devicePixelRatio,
    antialias: true,
    preference: 'webgl',
  });
  const canvas = document.body.appendChild(app.canvas);
  app.renderer.background.color = 0xF6F0EA;
  app.renderer.events.autoPreventDefault = true;
  app.stage.on("pointercancel", () => console.log("POINTER CANCEL!"))
  app.stage.on("lostpointercapture", () => console.log("POINTER CAPTURE LOST!"))
  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'hidden') {
        console.log('The user might be interacting with the UI or switching apps.');
    }
});

window.addEventListener('pointercancel', () => console.log("WINDOW POINTER CANCEL"))

window.addEventListener('resize', function() {
    // console.log('The viewport size changed.');
});

window.addEventListener('blur', function() {
    // console.log('The page lost focus.');
});

window.addEventListener('focus', function() {
    // console.log('The page gained focus.');
});

// Prevent iOS double tap maginfier
window.addEventListener('touchend', function(e) {
  e.preventDefault()
});

// Prevent Chrome Mobile simulator long tap context menu
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

  
  // Setup reactive resizing
  function resize() {
    const safeAreaInsetTop = parseInt(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--safe-area-inset-top",
      ),
      10,
    );
    app.renderer.resize(
      window.innerWidth,
      window.innerHeight - safeAreaInsetTop,
    );
  }
  resize();
  window.onresize = function () {
    resize();
  };

  // Load assets
  /*
  try
  {
    const assetList = await Utils.loadJSON<string[]>("assets.json");
    console.log("Load assets" + assetList);
      await PIXI.Assets.load(assetList);
    for (const asset of assetList)
      {
        if (asset.endsWith(".mp3"))
          {
            sound.add(asset, asset)
          }
      }  
    }
    catch (error) {
      // console.log(error)
      // Asset loading failed. Maybe there aren't any.
    }
  */ 
  // Start ticker and game
  app.ticker.add((ticker) => {
    Utils.onTick(ticker.deltaMS / 1000);
  });
  try {
    await game(Save.load(), app);
  } 
  catch(e)
  {
    console.error(e)
  }
  finally {
    console.log("Cleanup");
    canvas.remove();
  }
}
