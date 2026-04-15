import * as PIXI from "pixi.js";
import * as Config from "./config";
import { sound } from "@pixi/sound";
import { lerp } from "./ExtraMath";

/****************************
 * Configs. Should really not be here.
 ****************************/
export const designSize = 2048; // NOTE: This is good to match the atlas resolution

export enum MatchSizeType { Width, Height };
export const matchSize:MatchSizeType = MatchSizeType.Height;

/****************************
 * Asset utils
 ****************************/

export async function loadJSON<T>(url: string): Promise<T> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    const data: T = await response.json();
    return data;
  } catch (error) {
    console.error("Could not load JSON data from " + url + ": ", error);
    throw error; // Rethrow or handle as needed
  }
}

export function sprite(name: string) {
  const result = PIXI.Sprite.from(name);
  result.anchor.set(0.5); // Use center as default anchor position
  return result;
}

// For making a sprite with size of 1
export function unitSprite(name: string) {
  const result = sprite(name);
  result.scale.set(1.0 / result.width, 1.0 / result.height);
  return result;
}

/****************************
 * Async tick interface
 ****************************/

type ResolveFunction = (value: number | PromiseLike<number>) => void;
let resolveTickPromises: ResolveFunction[] = [];

export function onTick(deltaTime: number) {
  // Resolve all promises by calling their resolver functions with `deltaTime`.
  resolveTickPromises.forEach((resolve) => resolve(deltaTime));

  // Clear the array after resolving all promises, preparing for future `tick()` calls.
  resolveTickPromises = [];
}

export function tick(): Promise<number> {
  // Return a new promise. The resolver function of this promise is added to `resolveTickPromises`.
  return new Promise<number>((resolve) => {
    resolveTickPromises.push(resolve);
  });
}

/****************************
 * C# esque CancellationToken
 ****************************/

export class CancellationToken {
  public isCancellationRequested: boolean = false;
  private onCancelledCallbacks: Function[] = [];

  constructor(private tokenSource: CancellationTokenSource) {}

  get cancellationRequested(): boolean {
    return this.tokenSource.isCancellationRequested;
  }

  throwIfCancellationRequested(): void {
    if (this.cancellationRequested) {
      throw new Error("Operation cancelled");
    }
  }

  onCancelled(callback: Function) {
    this.onCancelledCallbacks.push(callback);
    if (this.isCancellationRequested) {
      callback(); // Immediately invoke the callback if already cancelled
    }
  }

  cancel() {
    this.isCancellationRequested = true;
    this.onCancelledCallbacks.forEach((callback) => callback());
  }

  link() {
    return new CancellationTokenSource(this);
  }
}

export class CancellationTokenSource {
  private tokens: CancellationToken[] = [];
  isCancellationRequested: boolean = false;

  constructor(...linkedTokens: CancellationToken[]) {
    linkedTokens.forEach((linkedToken) => {
      linkedToken.onCancelled(() => {
        this.cancel();
      });
    });
  }

  token(): CancellationToken {
    const token = new CancellationToken(this);
    this.tokens.push(token);
    return token;
  }

  cancel(): void {
    this.isCancellationRequested = true;
    this.tokens.forEach((token) => token.cancel());
  }
}

// In an async flow, a fork is another async flow that is a flow that isn't (immediately) awaited.
export function fork(promise: Promise<unknown>) {
  // Silence errors coming from forks.
  // TODO: Only silence cancellation exceptions
  promise.catch((error) => console.log(error));
}

/****************************
 * Layout
 ****************************/

/**
 * Create root container with pivot in center and dimensions matching passed design resolution.
 * The root will automatically resize as the window resizes.
 * @param designSize The size of the axis that should match the target resolution
 * @param targetResolution The target resolution matched to
 * @param match The axis that is being matched
 */
export function createRoot(
  designSize: number,
  renderer: PIXI.Renderer,
  match: Config.MatchSizeType,
) {
  const root = new PIXI.Container();

  const setup = function () {
    let rootScale;
    switch (match) {
      case Config.MatchSizeType.Width:
        rootScale = renderer.width / designSize;
        root.pivot.set(-designSize / 2.0, -renderer.height / 2.0 / rootScale);
        break;
      case Config.MatchSizeType.Height:
        rootScale = renderer.height / designSize;
        root.pivot.set(-renderer.width / 2.0 / rootScale, -designSize / 2.0);
        break;
    }

    root.scale.set(rootScale);
  };

  setup();

  // NOTE: Automatically resize root on window resize
  window.addEventListener("resize", (e: UIEvent) => {
    setup();
  });

  return root;
}
/****************************
 * Collections
 ****************************/
export function maxBy<T>(arr: T[], fn: (item: T) => number): number {
  return arr.reduce<number>((acc, curr) => {
    const v = fn(curr);
    if (v > acc) return v;
    return acc;
  }, 0);
}

/****************************
 * Input
 ****************************/
export enum PointerEventType {
  None = "none",
  Down = "pointerdown",
  Up = "pointerup",
  Move = "pointermove",
  Over = "pointerover",
  Out = "pointerout",
}

// Intersection of PIXI.FederatedPointerEvent, JavaScript pointer event and required fields
interface InputPointerEvent
{
  type:string,
  pointerId:number,
  getLocalPosition: ((container:PIXI.Container) => PIXI.Point) | undefined,
  preventDefault:()=>void
}

export interface PointerEvent {
  x: number; // -1,1
  y: number; // -1,1
  localX: number; // 0,width
  localY: number; // 0,height
  type: PointerEventType;
  pointerId: number;
  container: PIXI.Container;
}

function toPointerEventType(value: string): PointerEventType {
  if (value == "pointercancel") return PointerEventType.Up;
  else if (value == "pointerupoutside") return PointerEventType.Up;
  else if (value == "pointerup") return PointerEventType.Up;
  else if (value == "pointerdown") return PointerEventType.Down;
  else if (value == "pointermove") return PointerEventType.Move;
  else if (value == "pointerover") return PointerEventType.Over;
  else if (value == "pointerout") return PointerEventType.Out;
  else return PointerEventType.None;
}


function toPointerEvent(
  event: InputPointerEvent,
  container: PIXI.Container,
) {
  const localPos = event.getLocalPosition ? event.getLocalPosition(container) : new PIXI.Point(0, 0);
  return {
    x: (localPos.x / container.width) * 2.0,
    y: (localPos.y / container.height) * 2.0,
    localX: localPos.x,
    localY: localPos.y,
    type: toPointerEventType(event.type),
    pointerId: event.pointerId,
    container: container
  };
}


export function pointerEvent(
  type: string,
  container: PIXI.Container,
  ct: CancellationToken,
  pointerId: number | undefined = undefined,
): Promise<PointerEvent> {
  return new Promise((resolve, reject) => {
    // Check if cancellation has already been requested
    if (ct.isCancellationRequested) {
      container.eventMode = "auto";
      reject("Operation was cancelled");
      return;
    }

    let finished = false;

    function onEvent(e: InputPointerEvent) {
      // console.log(e.defaultPrevented)
      // e.preventDefault() // Causes illegal invocation
      if (pointerId == undefined || e.pointerId == pointerId) {
        container.eventMode = "auto";
        const event = toPointerEvent(e, container);
        finished = true;
        resolve(event);
        container.off(type, onEvent);
      }
    }

    container.eventMode = "static";
    container.on(type, onEvent);
    // HACK: Additionally trigger up on pointerupoutside and pointercancel
    if (type == "pointerup") {
      container.on("pointerupoutside", onEvent);
       // HACK: PixiJS pointercancel doesn't work for what ever reason, using JavaScript events
      window.addEventListener('pointercancel', (e) => onEvent({
        type: "pointercancel",
        pointerId: e.pointerId,
        getLocalPosition: undefined, // No need for position on cancel
        preventDefault: e.preventDefault
      }))
    }

    // Listen for cancellation
    ct.onCancelled(() => {
      if (finished) return;
      // console.log("canceled " + type)
      // Clean up the event listener(s)
      container.off(type, onEvent, undefined);
      if (type == "pointerup") {
        container.off("pointerupoutside", onEvent, undefined); // Clean up the event listener
        container.off("pointercancel", onEvent, undefined);
      }
      container.eventMode = "auto";
      reject("Operation was cancelled");
    });
  });
}

export function pointerDown(
  container: PIXI.Container,
  ct: CancellationToken,
): Promise<PointerEvent> {
  return pointerEvent("pointerdown", container, ct);
}

export function pointerUp(
  container: PIXI.Container,
  pointerId: number,
  ct: CancellationToken,
): Promise<PointerEvent> {
  return pointerEvent("pointerup", container, ct, pointerId);
}

export function pointerOver(
  container: PIXI.Container,
  ct: CancellationToken,
): Promise<PointerEvent> {
  /* NOTE: When we don't have a pointer yet, we're likely implementing a hover,
   * in which case we only want pointers moving on top of the node.
   * Otherwise we want all move events in all foreseeable usecases.
   */
  return pointerEvent("pointerover", container, ct);
}

export function pointerOut(
  container: PIXI.Container,
  ct: CancellationToken,
): Promise<PointerEvent> {
  /* NOTE: When we don't have a pointer yet, we're likely implementing a hover,
   * in which case we only want pointers moving on top of the node.
   * Otherwise we want all move events in all foreseeable usecases.
   */
  return pointerEvent("pointerout", container, ct);
}

export function pointerMove(
  container: PIXI.Container,
  pointerId: number,
  ct: CancellationToken,
): Promise<PointerEvent> {
  // NOTE: In all foreseeable cases, when we know the pointerId we're interested in, we want all movements, not only local. See pointerHover for an alternative.
  return pointerEvent("globalpointermove", container, ct, pointerId);
}

export function click(
  container: PIXI.Container,
  ct: CancellationToken,
): Promise<PointerEvent> {
  return pointerEvent("click", container, ct);
}

/**
 * Manages a button with different visual states, and returns a promise that can be awaited for a click
 * Different states are expected to be as children of button in this order: normal, hover, click
 * Other children can be trailing the button states, for example a text node can be on top of different sprites.
 */
export async function button(button: PIXI.Container, ct: CancellationToken) {
  function setVisualState(index: number) {
    for (let i = 0; i < 3; ++i) {
      button.getChildAt(i).renderable = i == index;
    }
  }

  while (true) {
    setVisualState(0); // normal

    let pointerId;
    while (true) {
      const cts = ct.link();
      const event = await Promise.race([
        pointerDown(button, cts.token()),
        pointerOver(button, cts.token()),
        pointerOut(button, cts.token()),
      ]);
      cts.cancel();
      if (event.type == PointerEventType.Over) {
        setVisualState(1); // hover
      } else if (event.type == PointerEventType.Out) {
        setVisualState(0); // normal
      } else if (event.type == PointerEventType.Down) {
        pointerId = event.pointerId;
        break;
      }
    }

    setVisualState(2); // down

    const upEvent = await pointerUp(button, pointerId, ct);
    setVisualState(0); // normal
    if (upEvent.x > -1 && upEvent.x < 1 && upEvent.y > -1 && upEvent.y < 1) {
      return;
    }
  }
}

/****************************
 * Custom events
 ****************************/

export function delay(duration: number = 0, ct: CancellationToken): Promise<void> {
  return new Promise((resolve, reject) => {
    // Check if cancellation has already been requested
    if (ct.isCancellationRequested) {
      reject("Operation was cancelled");
      return;
    }

    let failed = false;
    let finished = false;

    function onTimer() {
      if (failed) return;
      finished = true;
      resolve();
    }

    setTimeout(onTimer, duration * 1000);

    // Listen for cancellation
    ct.onCancelled(() => {
      if (finished) return;
      failed = true;
      reject("Operation was cancelled");
    });
  });
}

export function never(ct: CancellationToken): Promise<void> {
  return new Promise((resolve, reject) => {
    // Check if cancellation has already been requested
    if (ct.isCancellationRequested) {
      reject("Operation was cancelled");
      return;
    }

    // Listen for cancellation
    ct.onCancelled(() => {
      reject("Operation was cancelled");
    });
  });
}

// Define a type for the listener function, which includes the data type as a generic parameter
type Listener<T> = (data: T) => void;

interface Event<T> {
  listeners: Listener<T>[];
}

const events: { [eventName: string]: Event<any> } = {};

export function onEvent<T>(
  eventName: string,
  ct: CancellationToken,
): Promise<{ value: T; type: string }> {
  if (!events[eventName]) {
    events[eventName] = { listeners: [] };
  }

  return new Promise<{ value: T; type: string }>((resolve, reject) => {
    if (ct.isCancellationRequested) {
      reject("Operation was cancelled");
      return;
    }

    let finished = false;

    function onEventCallback(v: T) {
      finished = true;
      events[eventName].listeners.splice(
        events[eventName].listeners.indexOf(onEventCallback),
        1,
      );
      resolve({ value: v, type: eventName });
    }

    events[eventName].listeners.push(onEventCallback);

    ct.onCancelled(() => {
      if (finished) return;
      events[eventName].listeners.splice(
        events[eventName].listeners.indexOf(onEventCallback),
        1,
      );
      reject("Operation was cancelled");
    });
  });
}

export function triggerEvent<T>(eventName: string, data: T): void {
  if (events[eventName]) {
    // NOTE: Make a copy, since triggering listeners can modify the original array
    const listenersCopy = events[eventName].listeners.splice(0);
    listenersCopy.forEach((listener) => listener(data));
  }
}

/****************************
 * Math
 ****************************/
export function toPolar(point: { x: number; y: number }) {
  const { x, y } = point;
  const r = Math.sqrt(x * x + y * y);
  const theta = Math.atan2(y, x);
  const thetaNormalized = theta < 0 ? 2 * Math.PI + theta : theta;
  return { r, theta: thetaNormalized };
}

/****************************
 * Sound
 ****************************/
export function soundPool(sounds: string[]) {
  const cycle = [...sounds];
  return function () {
    const clip = cycle.shift();
    if (clip) {
      sound.play(clip);
      cycle.push(clip);
    }
  };
}


/****************************
 * Random
 ****************************/
export function mulberry32(seed:number) {
  return function() {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

export function shuffle<T>(array:T[]) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

export function sample<T>(array:T[]) {
  const index = Math.floor(Math.random() * array.length);
  return array[index]
}

/****************************
 * Collections
 ****************************/


export function areSetsEqual<T>(setA:Set<T>, setB:Set<T>) {
  // Check if sets have the same size
  if (setA.size !== setB.size) {
    return false;
  }

  // Helper function to check if one set is a subset of another
  function isSubsetOf(set1:Set<T>, set2:Set<T>) {
    for (let elem of set1) {
      if (!set2.has(elem)) {
        return false;
      }
    }
    return true;
  }

  // Check if both sets include each other
  return isSubsetOf(setA, setB) && isSubsetOf(setB, setA);
}



/****************************
 * Color
 ****************************/

export function numberToRgb(num:number) {
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  return { r, g, b };
}

export function rgbToNumber(r:number, g:number, b:number) {
  return (r << 16) | (g << 8) | b;
}

export function rgbToHsl(r:number, g:number, b:number) {
  r /= 255;
  g /= 255;
  b /= 255;

  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s, l = (max + min) / 2;

  if (max === min) {
      h = s = 0; // achromatic
  } else {
      let d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
          case r: h = (g - b) / d + (g < b ? 6 : 0); break;
          case g: h = (b - r) / d + 2; break;
          case b: h = (r - g) / d + 4; break;
      }

      h /= 6;
  }

  return { h, s, l };
}

export function hslToRgb(h:number, s:number, l:number) {
  let r, g, b;

  if (s === 0) {
      r = g = b = l; // achromatic
  } else {
      function hue2rgb(p:number, q:number, t:number) {
          if (t < 0) t += 1;
          if (t > 1) t -= 1;
          if (t < 1 / 6) return p + (q - p) * 6 * t;
          if (t < 1 / 2) return q;
          if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
          return p;
      }

      let q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      let p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
  }

  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

export function adjustHsv(colorNumber:number, hueShift:number, saturationFactor:number, valueFactor:number) {
  // Convert the color number to RGB
  let { r, g, b } = numberToRgb(colorNumber);

  // Convert RGB to HSV
  let { h, s, l } = rgbToHsl(r, g, b);

  // Adjust the hue, saturation, and value
  h = (h + hueShift) % 1; // Wraps around if hueShift causes h to exceed 1
  if (h < 0) h += 1;      // Correct if hueShift causes h to be negative

  s = Math.max(0, Math.min(1, s * saturationFactor));
  l = Math.max(0, Math.min(1, l * valueFactor));

  // Convert HSV back to RGB
  let rgb = hslToRgb(h, s, l);

  // Convert RGB back to a number
  return rgbToNumber(rgb.r, rgb.g, rgb.b);
}

export function tweenHsv(colorNumber:number, hueTarget:number, saturationTarget:number, valueTarget:number, amt:number) {
  // Convert the color number to RGB
  let { r, g, b } = numberToRgb(colorNumber);

  // Convert RGB to HSV
  let { h, s, l } = rgbToHsl(r, g, b);

  // Adjust the hue, saturation, and value
  h = lerp(h, hueTarget, amt);
  s = lerp(s, saturationTarget, amt);
  l = lerp(l, valueTarget, amt);

  // Convert HSV back to RGB
  let rgb = hslToRgb(h, s, l);

  // Convert RGB back to a number
  return rgbToNumber(rgb.r, rgb.g, rgb.b);
}
