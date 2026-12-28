// Coarse metric threads: [pitch, tapping drill]
export const THREADS = { M2: [.4, 1.6], "M2.5": [.45, 2.05], M3: [.5, 2.5], M4: [.7, 3.3], M5: [.8, 4.2], M6: [1, 5], M8: [1.25, 6.8], M10: [1.5, 8.5], M12: [1.75, 10.2], M14: [2, 12], M16: [2, 14], M18: [2.5, 15.5], M20: [2.5, 17.5], M24: [3, 21], M30: [3.5, 26.5] };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
