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
import * as Mesh from "./mesh";
import * as Config from "./config";

export async function game(model: Model, app: PIXI.Application) {
  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  try {
    const areas: Mesh.Polygon[][] = (
      await loadJSON<[[[[number, number]]]]>("level.json")
    ).map((area) => {
      const polys = area.map((poly) =>
        poly.map((vert) => ({ x: vert[0], y: vert[1] }))
      );

      return polys.map((tri) => tri.map((p) => Mesh.round({ x: p.x, y: p.y })));
    });

    const rand = Utils.mulberry32(1234567 * Math.random());
    while (true) {
      const levelConfig = {
        id: "test",

        areas: areas,
      };
      model.currentLevel = {
        config: levelConfig,
        blocks: [],
      };

      const playArea = root.addChild(new PIXI.Container());
      playArea.scale.set(150, 150);

      const ct = cts.token();

      let done = false;
      let areaIndex = 0;
      let totalCenter = { x: 0, y: 0 };
      while (areaIndex < model.currentLevel!.config.areas.length) {
        let area = model.currentLevel!.config.areas[areaIndex];

        const center = Mesh.getCentroid(area);
        totalCenter.x += center.x;
        totalCenter.y += center.y;
        console.log(center)
        const targetPosition = new PIXI.Point(
          -center.x * playArea.scale.x,
          -(center.y + 2) * playArea.scale.y
        );
        if (areaIndex == 0) {
          playArea.position.copyFrom(targetPosition);
        } else {
          Tween.atween(1.5, (t) =>
            playArea.position.copyFrom(
              ExMath.lerp2d(playArea.position, targetPosition, 0.05)
            )
          );
        }

        model.currentLevel.blocks = levelConfig.areas[areaIndex].map((v) => ({
          position: {
            x: ExMath.lerp(-2.5, 2.5, rand()) + center.x,
            y: ExMath.lerp(-2, 2, rand()) + center.y + 5,
          },
          rotation: 0, // ExMath.lerp(0, PIXI.PI_2, rand()),
        }));

        const shapePolygons = Mesh.mergePolygons(
          area.map((v) => Mesh.toClippingFormat(v))
        );

        const shapeContainer = Client.drawHull(shapePolygons);
        playArea.addChild(shapeContainer);
        await Client.placePieces(
          area,
          model.currentLevel.blocks,
          shapePolygons,
          playArea,
          ct
        );
        console.log("Finished");
        await Utils.delay(1, ct);
        ++areaIndex;

        /*
        const coord = Client.positionToCoord(e.localX, e.localY)
        const i = coord.x + coord.y * model.currentLevel!.config.width;
        ++model.currentLevel.rotations[i];
        Client.rotateTile(i, model.currentLevel.rotations[i])
        */
      }

      // Tween to center
      {
        totalCenter.x /= areaIndex;
        totalCenter.y /= areaIndex;
        const targetPosition = new PIXI.Point(
          -totalCenter.x * playArea.scale.x,
          -totalCenter.y * playArea.scale.y
        );
        Tween.atween(1.5, (t) =>
          playArea.position.copyFrom(
            ExMath.lerp2d(playArea.position, targetPosition, 0.05)
          )
        );
      }
      await Utils.never(ct);
      root.removeChild(playArea);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
