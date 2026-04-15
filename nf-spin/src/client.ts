import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level } from "./model";
import { lerp } from "./ExtraMath";

const vertexSrc = `
precision mediump float;
attribute vec2 aPosition;
attribute vec2 aUV;

uniform mat3 uProjectionMatrix;
uniform mat3 uTransformMatrix;
uniform mat3 uWorldTransformMatrix;

out vec2 vUV;

void main(void) {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    vUV = aUV;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

const fragmentSrc = `
precision mediump float;

in vec2 vUV;
uniform sampler2D uTexture;

void main(void) {
    // gl_FragColor = texture2D(uTexture, vUV);
    gl_FragColor = vec4(texture2D(uTexture, vUV).xyz, 1.0);
}`;

const size = 0.5;

// NOTE: Takes double format coords
function hexToPosition(x: number, y: number) {
  var x = ((size * Math.sqrt(3)) / 2) * x;
  var y = ((size * 3) / 2) * y;
  return { x, y };
}

function axialToDouble(q:number, r:number)
{
    var col = 2 * q + r
    var row = r
    return {x:col, y:row};
}


function cubeRound(_q:number, _r:number, _s:number){
    let q = Math.round(_q)
    let r = Math.round(_r)
    let s = Math.round(_s)

    const q_diff = Math.abs(q - _q)
    const r_diff = Math.abs(r - _r)
    const s_diff = Math.abs(s - _s)

    if (q_diff > r_diff && q_diff > s_diff) q = -r-s
    else if (r_diff > s_diff) r = -q-s
    else s = -q-r

    return axialToDouble(q, r)
}

export function positionToHex(x:number, y:number) {
    let q = (Math.sqrt(3)/3 * x  -  1./3 * y) / size;
    let r = (2./3 * y) / size;
    const doubleCoord = cubeRound(q, r, -q-r)
    return {x: (doubleCoord.x - doubleCoord.y % 2) / 2, y: doubleCoord.y}
}

function gridSize(x: number, y: number)
{
  const hexWidth = Math.sqrt(3) * size;
  const hexHeight = 2 * size;
  const totalWidth = (x + 0.5) * hexWidth
  const totalHeight = (y) * 0.75 * hexHeight + 0.25;

  console.log(totalWidth)
  return {x:totalWidth, y:totalHeight}
}

function createHexagon(
  x: number,
  y: number,
  dim: {x:number, y:number},
  rotation: number,
  texture: PIXI.TextureSource
): PIXI.Container {
  const height = 2 * size;
  const width = Math.sqrt(3) * size;
  const positions = [
    0, 0.5, 0.433, 0.25, 0.433, -0.25, 0, -0.5, -0.433, -0.25, -0.433, 0.25,
  ];
  const position = hexToPosition(x, y)
  const uvs = positions.map((v, i) => (i % 2 == 0 ? ((v + position.x + 0.5) / (dim.x)) : (v + position.y + 0.5) / dim.y))
  const geometry = new PIXI.Geometry({
    attributes: {
      aPosition: positions,
      aUV: uvs
    },
    indexBuffer: [0, 1, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5],
  });


  // Webgl vertex and fragment shader source
  const gl = { vertex: vertexSrc, fragment: fragmentSrc };

  const shader = PIXI.Shader.from({ gl, resources: {
    uTexture: texture
  } });

  const triangle = new PIXI.Mesh({
    geometry,
    shader,
  });

  const container = new PIXI.Container();
  container.position.set(position.x, position.y)
  container.rotation = rotation * (Math.PI * 2/6);
  triangle.scale.set(0.97)
  container.addChild(triangle)

  return container;
}

let tiles:PIXI.Container[] = []

export function drawGrid(
  state: Model,
  root: PIXI.Container,
  basetx: PIXI.TextureSource,
  ct: CancellationToken
) {


  const cols = state.currentLevel!.config.width;
  const rows = state.currentLevel!.config.height;
  const container = root.addChild(new PIXI.Container())
  const dim = gridSize(cols, rows);
  console.log(dim)
  container.position.set(-dim.x / 2 + 0.5, -dim.y / 2 + 0.5)

  for (let y = 0; y < rows; ++y)
  {
    for (let x = 0; x < cols; ++x)
      {
        tiles[x + y * cols] = container.addChild(createHexagon(x * 2 + y % 2, y, dim, state.currentLevel!.rotations[x + y * cols], basetx));
      }
  }

  console.log(positionToHex(0, 0))
  console.log("Added hexagon");

  return container
}

export function rotateTile(i:number, target:number)
{
  const tile = tiles[i];
  if (tile)
  {
    const from = tile.rotation
    Tween.atween(0.15, t => 
      {
        tile.rotation = lerp(from, target * 2/6 * Math.PI, t)
        tile.scale.set(lerp(lerp(1.0, 0.5, t), lerp(0.9, 1.0, t), t))
      });
  }
}
