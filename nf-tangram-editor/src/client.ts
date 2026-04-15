import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level, BlockPosition, Block } from "./model";
import { lerp, lerp2d } from "./ExtraMath";
import * as Mesh from "./mesh";
import * as CLIP from "polyclip-ts";

function createMesh(rows: number, cols: number, sideLength: number = 1) {
  const height = (Math.sqrt(3) / 2) * sideLength; // Height of an equilateral triangle
  const vertices: number[][] = [];
  const triangles: number[][][] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Offset for even and odd rows
      const xOffset = col * sideLength + (row % 2) * (sideLength / 2);
      const yOffset = row * height;

      // Create vertices
      const v1 = [xOffset, yOffset];
      const v2 = [xOffset + sideLength, yOffset];
      const v3 = [xOffset + sideLength / 2, yOffset + height];
      vertices.push(v1, v2, v3);

      // Index of the vertices
      const i = vertices.length - 3;
      triangles.push([v1, v2, v3]);

      // Create the second triangle (upside-down)
      const v4 = [xOffset + sideLength + sideLength / 2, yOffset + height];
      vertices.push(v4);
      triangles.push([v3, v2, v4]);
    }
  }

  return triangles;
}

function coordToPosition(x: number, y: number, pointy: boolean) {
  // Pointy
  // const baseRow = [1, 0];
  // const baseCol = [-0.5, Math.sqrt(3) / 2];
  // Flat
  // const baseRow = [Math.sqrt(3) / 2, 0.5];
  // const baseCol = [0, 1];
  return pointy
    ? [x * 1 + y * -0.5, (y * Math.sqrt(3)) / 2]
    : [(x * Math.sqrt(3)) / 2, y * 1 + x * 0.5];
}

function positionToCoord(x: number, y: number, pointy: boolean) {
  // Pointy
  // const baseRowInv = [1, 0];
  // const baseColInv = [0.57735, 1.1547];
  // Flat
  // const baseRowInv = [1.1547, -0.57735];
  // const baseColInv = [0, 1];
  return pointy
    ? [x * 1 + y * 0.57735, y * 1.1547]
    : [x * 1.1547, y * 1 + x * -0.57735];
}

function pointToCoord(
  px: number,
  py: number,
  pointy: boolean
): [number, number, string] {
  let [x, y] = positionToCoord(px, py, pointy);
  // Move to origin
  if (pointy) y += 1;
  // else y = 1.5; // Math.sqrt(3) / 2;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let orientation = undefined
  if (pointy)
  {
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    orientation = dy > dx ? "U" : "D";
  }
  else
  {
    const dx0 = Math.abs(x - (cx + 1));
    const dy0 = Math.abs(y - (cy + 1));
    const dx1 = Math.abs(x - cx);
    const dy1 = Math.abs(y - cy);
    orientation = Math.hypot(dx0, dy0) < Math.hypot(dx1, dy1) ? "U" : "D";
  }

  return [cx, cy, orientation];
}

function coordToVertices(
  x: number,
  y: number,
  orientation: string,
  pointy: boolean
): [number, number][] {
  const [C_x, C_y] = coordToPosition(x, y, pointy);
  const h = Math.sqrt(3) / 2; // Height of the equilateral triangle
  let vertices: [number, number][] = [];

  if (pointy) {
    if (orientation === "D") {
      vertices = [
        [C_x + 1, C_y], // Bottom vertex
        [C_x + 0.5, C_y - h], // Top left vertex
        [C_x + 1.5, C_y - h], // Top right vertex
      ];
    } else if (orientation === "U") {
      vertices = [
        [C_x + 1 / 2, C_y - h], // Top vertex
        [C_x, C_y], // Bottom left vertex
        [C_x + 1, C_y], // Bottom right vertex
      ];
    } else {
      throw new Error("Orientation must be 'U' or 'D'");
    }
  } else {
    // orientation = "D"
    if (orientation === "D") {
      vertices = [
        [C_x, C_y],
        [C_x, C_y + 1],
        [C_x + h, C_y + 0.5],
      ];
    } else if (orientation === "U") {
      vertices = [
        [C_x, C_y + 1],
        [C_x + h, C_y + 1.5], // Bottom left vertex
        [C_x + h, C_y + 0.5], // Bottom right vertex
      ];
    } else {
      throw new Error("Orientation must be 'U' or 'D'");
    }
  }

  return vertices;
}

function drawPolygonShape(
  polygon: Mesh.Poly,
  result: PIXI.Graphics | null = null
) {
  result = result ?? new PIXI.Graphics();
  for (let ring of polygon) {
    result.moveTo(ring[0][0], ring[0][1]);
    for (let point of ring) {
      result.lineTo(point[0], point[1]);
    }
    result.closePath();
  }
  return result;
}

function paintTriangle(graphic: PIXI.Graphics, tri: number[][]) {
  graphic
    .moveTo(tri[0][0], tri[0][1])
    .lineTo(tri[1][0], tri[1][1])
    .lineTo(tri[2][0], tri[2][1])
    .closePath();
  return graphic;
}

export async function paint(parent: PIXI.Container, ct: CancellationToken) {
  let pointy = false;
  const w = 60;
  const h = 60;
  const container = new PIXI.Container();
  parent.addChild(container);

  const colors = [
    0xdc95ba, 0x686cba, 0xa1c4df, 0x7ba6bf, 0xd38381, 0x8fb8f7, 0x955979,
  ];
  const color = colors[4];

  const mesh = container.addChild(new PIXI.Graphics());
  function renderMesh() {
    if (pointy)
    {
      container.position.set(-w * 0.2, -h / 2);
    }
    else
    {
      container.position.set(-w / 2.5, -h * 0.8);
    }
    console.log("Paint" + pointy);
    mesh.clear();
    for (let x = 0; x < w; ++x) {
      for (let y = 0; y < h; ++y) {
        for (let dir of ["U", "D"]) {
          const tri = coordToVertices(x, y, dir, pointy);
          paintTriangle(mesh, tri)
            .fill({ color: Utils.adjustHsv(color, 1, 0.7, 1.4) })
            .stroke({
              color: Utils.adjustHsv(color, 1.0, 1.0, 1.2),
              width: 0.05,
              join: "round",
              alignment: 0.5,
            });
        }
      }
    }
  }
  renderMesh();

  const painting = container.addChild(new PIXI.Graphics());
  let selectedCoords: [number, number, string][] = [];

  function repaint() {
    painting.clear();
    for (let coord of selectedCoords) {
      const tri = coordToVertices(coord[0], coord[1], coord[2], pointy);
      paintTriangle(painting, tri).fill({
        color: Utils.adjustHsv(color, 1, 1.1, 1.0),
      });
    }
  }

  function findCoordIndex(
    coords: [number, number, string][],
    coord: [number, number, string]
  ) {
    return coords.findIndex(
      (v) => v[0] == coord[0] && v[1] == coord[1] && v[2] == coord[2]
    );
  }

  function addCoord(
    coords: [number, number, string][],
    coord: [number, number, string]
  ) {
    const index = findCoordIndex(coords, coord);
    if (index == -1) {
      coords.push(coord);
      return true;
    } else {
      return false;
    }
  }

  function addOrRemoveCoord(
    coords: [number, number, string][],
    coord: [number, number, string]
  ) {
    const index = findCoordIndex(coords, coord);
    if (index == -1) {
      coords.push(coord);
      return true;
    } else {
      coords.splice(index, 1);
      return false;
    }
  }

  function removeCoord(
    coords: [number, number, string][],
    coord: [number, number, string]
  ) {
    const index = findCoordIndex(coords, coord);
    if (index == -1) {
      return false;
    } else {
      coords.splice(index, 1);
      return true;
    }
  }

  repaint();

  document.getElementById("flip")?.addEventListener("click", () => {
    pointy = !pointy;
    selectedCoords = []
    renderMesh();
    repaint();
  });

  function serializeLevel()
  {
    return JSON.stringify({pointy, coords:selectedCoords});
  }

  document.getElementById("copy")?.addEventListener("click", () => {
    navigator.clipboard.writeText(serializeLevel());
  });

  document.getElementById("export")?.addEventListener("click", () => {
    const jsonData = serializeLevel(); // Convert object to JSON string with pretty printing
    const blob = new Blob([jsonData], { type: "application/json" }); // Create a blob with JSON content
    const url = URL.createObjectURL(blob); // Create a URL for the blob

    // Create a temporary <a> element to trigger the download
    const a = document.createElement("a");
    a.href = url;
    a.download = "shape.json"; // The name of the downloaded file
    document.body.appendChild(a);
    a.click(); // Trigger the download
    document.body.removeChild(a); // Clean up the DOM
    URL.revokeObjectURL(url); // Release the URL after downloading
  });

  let lastGeneratedRedirectedUrl:string|undefined = undefined;
  document.getElementById("open")!.addEventListener("click", () => {
    if (lastGeneratedRedirectedUrl)
    {
      console.log("Open " + lastGeneratedRedirectedUrl);
      window.open(lastGeneratedRedirectedUrl, '_blank');
    }
  })

  document.getElementById("generate")?.addEventListener("click", async () => {
    document.getElementById("open")!.hidden = true;
    const response = await fetch("http://adartis.fi/tangram/generate-level", {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: serializeLevel(),
    });

    if (response.ok) {
      const body = await response.json();
      console.log(body)
      const redirectedUrl = body.url;
      console.log(`Successfully generated level. Created url: ${redirectedUrl}`);
      lastGeneratedRedirectedUrl = redirectedUrl;
      document.getElementById("open")!.hidden = false;
      // window.location.href = redirectedUrl;
    } else {
      console.error('Failed to generate level:', response.statusText);
    }
  });

  while (true) {
    const event = await Utils.pointerDown(mesh, ct);

    const startCoord = pointToCoord(event.localX, event.localY, pointy);
    const add = addOrRemoveCoord(selectedCoords, startCoord);
    repaint();

    const cts = ct.link();
    await Promise.race([
      Utils.pointerUp(container, event.pointerId, cts.token()),
      (async function () {
        const newCoords = [startCoord];
        while (true) {
          const newEvent = await Utils.pointerMove(
            mesh,
            event.pointerId,
            cts.token()
          );
          let newCoord = pointToCoord(newEvent.localX, newEvent.localY, pointy);
          if (addCoord(newCoords, newCoord)) {
            if (add) addCoord(selectedCoords, newCoord);
            else removeCoord(selectedCoords, newCoord);
          }
          repaint();
        }
      })(),
    ]);
    cts.cancel();
    // Remove from placed blocks
  }
}
