export const motion = {
  panelOpen:  { duration: 420, dampingRatio: 0.82 },  // withSpring, slight overshoot
  panelClose: { duration: 300, dampingRatio: 1 },     // withSpring, no overshoot
  press:      { duration: 120 },                      // withTiming
  fade:       { duration: 180 },                      // withTiming
  navHide:    { duration: 200 },                      // withTiming
  recordDot:  { duration: 1200 },                     // looping withTiming
  waveform:   { min: 300, max: 600 },                 // looping withTiming, per bar
  pressScale: { button: 0.98, circle: 0.96 },
} as const;
