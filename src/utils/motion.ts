/**
 * Spring settings from Apple's two parameters: how quickly it responds (seconds)
 * and the damping ratio (1 = no overshoot).
 */
export const spring = (response: number, dampingRatio = 1) => {
  const stiffness = ((2 * Math.PI) / response) ** 2;
  return { stiffness, damping: 2 * dampingRatio * Math.sqrt(stiffness), mass: 1 };
};

/** How much further a flick would travel, like scroll deceleration. Velocity in px/ms. */
export const projectMomentum = (velocity: number, deceleration = 0.998) =>
  (velocity * deceleration) / (1 - deceleration);

/** Progressive resistance when dragging past a boundary. */
export const rubberBand = (overshoot: number, dimension: number, constant = 0.55) =>
  (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
