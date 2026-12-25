export const motion = {
  panelOpen:  { duration: 420, dampingRatio: 0.82 },  // withSpring, slight overshoot
  panelClose: { duration: 300, dampingRatio: 1 },     // withSpring, no overshoot
  enter:      { duration: 420, stagger: 70 },         // content arriving on a screen, eased out
  press:      { duration: 160 },                      // withTiming
  fade:       { duration: 240 },                      // withTiming
  navHide:    { duration: 200 },                      // withTiming
  recordDot:  { duration: 1200 },                     // looping withTiming
  waveform:   { duration: 100 },                      // withTiming, one step per sound reading
  pressScale: { button: 0.98, circle: 0.96 },
} as const;
