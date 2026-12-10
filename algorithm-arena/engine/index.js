/**
 * Public entry point for the Algorithm Arena pure-JS game engine.
 * Zero DOM access.
 */

export {
  mulberry32,
  hashSeed,
  formatLocalDate,
  dailySeedForDate,
  randInt,
  pick,
  shuffle,
} from './rng.js';

export {
  PUZZLE_TYPES,
  SVG_WIDTH,
  SVG_HEIGHT,
  generatePuzzle,
} from './generators.js';

export { solvePuzzle } from './solvers.js';

export { validateSolution } from './validators.js';

export {
  canWalkEdge,
  wouldCreateCycle,
  computeFlowState,
  computeStars,
  computeTopoStars,
  validatePuzzleSchema,
  getHint,
  getWorlds,
  getDailyChallenge,
} from './rules.js';
