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

type LevelFileMesh = [
  {
    polygon: [
      { coordinates: [number, number]; color: [number, number, number, number] }
    ];
    centroids: [number, number, number][];
  }
];
interface LevelFile {
  pointy:boolean,
  sections: LevelFileMesh[];
}

export async function game(model: Model, app: PIXI.Application) {
  const urlParams = new URLSearchParams(window.location.search);
  const levelName = urlParams.get('level');

  let cts = new CancellationTokenSource();
  let root;

  root = app.stage.addChild(
    Utils.createRoot(Config.designSize, app.renderer, Config.matchSize)
  );

  try {
    function convert(areas: LevelFileMesh[]): Block[][] {
      return areas.map((area) => {
        return area.map((poly) => ({
          polygon: poly.polygon.map((p) => ({
            point: Mesh.round({
              x: p.coordinates[0],
              y: p.coordinates[1],
            }),
            color: p.color,
          })),
          centroids: poly.centroids,
        }));
      });
    }

    
    let file;
    try {
      file = await loadJSON<LevelFile>(levelName ? ("levels/" + levelName + ".json") : "level.json");
    }
    catch(e)
    {
      console.log(e)
      console.log("Use backup level")
      file = await loadJSON<LevelFile>("level.json");
    }
    
    const areas = {
      pointy:file.pointy,
      sections: convert(file.sections)
    };
    console.log(areas);
    const rand = Utils.mulberry32(1234567 * Math.random());

    // High level loop (complete area, move on to next area...)
    while (true) {
      const levelConfig = {
        id: "test",
        areas: areas.sections,
      };
      model.currentLevel = {
        config: levelConfig,
        blocks: [],
      };

      const playArea = root.addChild(new PIXI.Container());
      playArea.scale.set(10, 10);

      const ct = cts.token();

      let done = false;
      let areaIndex = 0;
      let totalCenter = { x: 0, y: 0 };
      let allPlacedBlocks: Client.BlockVisual[] = [];
      while (areaIndex < model.currentLevel!.config.areas.length) {
        let area = model.currentLevel!.config.areas[areaIndex];

        const center = Mesh.getCentroid(area.map((a) => a.polygon));
        totalCenter.x += center.x;
        totalCenter.y += center.y;
        const targetPosition = new PIXI.Point(
          -center.x * playArea.scale.x,
          -(center.y + 30) * playArea.scale.y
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

        model.currentLevel.blocks = levelConfig.areas[areaIndex].map(
          (v, i) => ({
            position: {
              x:
                ExMath.lerp(
                  -25,
                  25,
                  ExMath.unlerp(0, levelConfig.areas[areaIndex].length, i)
                ) + center.x,
              y: ExMath.lerp(-5, 5, rand()) + center.y + 65,
            },
            rotation: 0, // ExMath.lerp(0, PIXI.PI_2, rand()),
          })
        );

        const levelShape = Mesh.mergePolygons(
          area.map((v) => Mesh.toClippingFormat(v.polygon))
        );

        // Wait for placing all the pieces
        const placedBlocks = await Client.placePieces(
          area,
          model.currentLevel.blocks,
          levelShape,
          playArea,
          ct
        );
        allPlacedBlocks = [...allPlacedBlocks, ...placedBlocks];
        // console.log("Finished");
        await Utils.delay(0.5, ct);
        ++areaIndex;
      }

      Tween.atween(1.0, (t) => {
        for (let block of allPlacedBlocks) {
          block.block.getChildByLabel("flat")!.alpha = 1.0 - t;
          // block.textured.alpha = t;
        }
      });

      // Tween to center
      {
        totalCenter.x /= areaIndex;
        totalCenter.y /= areaIndex;
        const targetScale = new PIXI.Point(
          playArea.scale.x * 0.9,
          playArea.scale.y * 0.9
        );
        const targetPosition = new PIXI.Point(
          -totalCenter.x * targetScale.x,
          -totalCenter.y * targetScale.y
        );
        Tween.atween(1.5, (t) => {
          playArea.position.copyFrom(
            ExMath.lerp2d(playArea.position, targetPosition, 0.05)
          );
          playArea.scale.copyFrom(
            ExMath.lerp2d(playArea.scale, targetScale, 0.05)
          );
        });
      }
      await Utils.never(ct);
      root.removeChild(playArea);
    }
  } finally {
    if (root) app.stage.removeChild(root);
    cts.cancel();
  }
}
