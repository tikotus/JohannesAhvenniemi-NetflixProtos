import { unlerp } from "./ExtraMath";
import * as Utils from "./utils";

// Cubic easing in: accelerating from zero velocity
export function easeIn(t:number) {
  return t * t * t;
}

// Cubic easing out: decelerating to zero velocity
export function easeOut(t:number) {
  return (--t) * t * t + 1;
}

// Cubic easing in out: acceleration until halfway, then deceleration
export function easeInOut(t:number) {
  return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
}

// Ease out back: overshooting cubic easing out
export function easeOutBack(t:number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;

  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}


// Ease in back: starts back then accelerates forward
export function easeInBack(t:number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;

  return c3 * t * t * t - c1 * t * t;
}

// Ease in out back: overshooting cubic easing in and out
export function easeInOutBack(t:number) {
  const c1 = 1.70158;
  const c2 = c1 * 1.525;

  return t < 0.5
    ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
    : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
}

// Ease out elastic: elastic deceleration
export function easeOutElastic(t:number) {
  const c4 = (2 * Math.PI) / 3;

  return t === 0
    ? 0
    : t === 1
    ? 1
    : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
}


export async function atween(duration: number, fn: (v: number) => void) {
  let t = 0;
  while (t < duration) {
    fn(unlerp(0, duration, t));
    const dt = await Utils.tick();
    t += dt;
  }

  fn(1.0);
}
