/** Shared palette, calendar labels and timing for the two pictures. */
export const TAN = Math.tan(Math.PI / 6);
export const LOOP = 28; // seconds of one full cycle
export const STEP = 0.16; // seconds between two weeks of the calendar
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const THEMES = {
  dark: {
    text: "#f0f6fc", dim: "#9198a1", border: "#3d444d", line: "#2a313c", panel: "#010409", page: "#0d1117",
    tile: "#161b22", tileEdge: "#0a0d12", rim: "#30363d", green: "#3fb950", glow: "#ffffff",
    levels: ["#0e4429", "#006d32", "#1f8f3a", "#2ea043", "#56d364", "#7ee787"],
    purple: "#a371f7", blue: "#79c0ff", red: "#f85149", amber: "#e3b341", shade: [0.7, 0.48],
  },
  light: {
    text: "#1f2328", dim: "#59636e", border: "#d1d9e0", line: "#e4e9ee", panel: "#f6f8fa", page: "#ffffff",
    tile: "#ebeef1", tileEdge: "#ffffff", rim: "#c8d0d8", green: "#1a7f37", glow: "#1f883d",
    levels: ["#aceebb", "#6fdd8b", "#4ac26b", "#2da44e", "#1a7f37", "#116329"],
    purple: "#8250df", blue: "#0969da", red: "#cf222e", amber: "#bf8700", shade: [0.9, 0.78],
  },
};
export const FALL = 25.8; // second at which everything goes down together
export const LEVELS = [6, 18, 45, 120, 400];
export const P = 28; // card padding
// illustration only: a candle chart, no prices on it
export const CANDLES = [[52, 40, 60, 34], [40, 46, 52, 32], [46, 30, 50, 24], [30, 36, 42, 22], [36, 58, 62, 32], [58, 50, 66, 44], [50, 66, 72, 46], [66, 60, 74, 54], [60, 44, 64, 38], [44, 52, 58, 40], [52, 74, 80, 48], [74, 68, 84, 62], [68, 82, 90, 64], [82, 76, 88, 70], [76, 90, 96, 72], [90, 84, 98, 78], [84, 96, 102, 80]];
export const STAR = "M0-8.2 2.4-2.9 8.1-2.3 3.8 1.6 5 7.2 0 4.3-5 7.2-3.8 1.6-8.1-2.3-2.4-2.9z";
