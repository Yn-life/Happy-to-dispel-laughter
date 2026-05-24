export const WIDTH = 10;
export const HEIGHT = 10;
export const COLORS = 6;
export const POINTS_PER_GEM = 10;

function randomGem() {
  return Math.floor(Math.random() * COLORS) + 1;
}

function inBounds(x, y) {
  return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
}

function makeKey(x, y) {
  return `${x},${y}`;
}

export class Game {
  constructor() {
    this.score = 0;
    this.grid = [];
    this.selected = null;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.grid = Array.from({ length: HEIGHT }, () =>
      Array.from({ length: WIDTH }, () => this.makeTile())
    );
    this.initBoard();
  }

  makeTile() {
    return {
      gem: 0,
      special: null,
      id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)
    };
  }

  initBoard() {
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        do {
          this.grid[y][x].gem = randomGem();
          this.grid[y][x].special = null;
        } while (this.isBadPlacement(x, y));
      }
    }
  }

  isBadPlacement(x, y) {
    const gem = this.grid[y][x].gem;
    if (x >= 2 && this.grid[y][x - 1].gem === gem && this.grid[y][x - 2].gem === gem) {
      return true;
    }
    if (y >= 2 && this.grid[y - 1][x].gem === gem && this.grid[y - 2][x].gem === gem) {
      return true;
    }
    return false;
  }

  areAdjacent(x1, y1, x2, y2) {
    const dx = Math.abs(x1 - x2);
    const dy = Math.abs(y1 - y2);
    return dx + dy === 1;
  }

  swapCells(x1, y1, x2, y2) {
    const tmp = this.grid[y1][x1];
    this.grid[y1][x1] = this.grid[y2][x2];
    this.grid[y2][x2] = tmp;
  }

  canSwap(x1, y1, x2, y2) {
    if (!this.areAdjacent(x1, y1, x2, y2)) return false;
    this.swapCells(x1, y1, x2, y2);
    const hasMatch = this.findMatches().matches.length > 0;
    this.swapCells(x1, y1, x2, y2);
    return hasMatch;
  }

  select(x, y) {
    if (!inBounds(x, y)) return false;
    if (!this.selected) {
      this.selected = { x, y };
      return true;
    }
    const previous = this.selected;
    this.selected = null;
    if (this.areAdjacent(previous.x, previous.y, x, y)) {
      return this.trySwap(previous.x, previous.y, x, y);
    }
    this.selected = { x, y };
    return true;
  }

  trySwap(x1, y1, x2, y2) {
    this.swapCells(x1, y1, x2, y2);
    const matches = this.findMatches();
    if (matches.matches.length === 0 && this.grid[y1][x1].special !== 'bomb' && this.grid[y2][x2].special !== 'bomb') {
      this.swapCells(x1, y1, x2, y2);
      return false;
    }
    return true;
  }

  getSurroundingPositions(cx, cy) {
    const result = [];
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const x = cx + ox;
        const y = cy + oy;
        if (inBounds(x, y)) result.push({ x, y });
      }
    }
    return result;
  }

  findMatches() {
    const matches = [];
    const rows = [];
    const cols = [];
    const marked = Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(false));

    for (let y = 0; y < HEIGHT; y++) {
      let run = 1;
      for (let x = 1; x <= WIDTH; x++) {
        const same = x < WIDTH && this.grid[y][x].gem !== 0 && this.grid[y][x].gem === this.grid[y][x - 1].gem;
        if (same) run++;
        else {
          if (run >= 3) {
            const positions = [];
            for (let k = 0; k < run; k++) {
              positions.push({ x: x - 1 - k, y });
            }
            positions.reverse();
            rows.push({ positions, length: run });
            positions.forEach(p => (marked[p.y][p.x] = true));
          }
          run = 1;
        }
      }
    }

    for (let x = 0; x < WIDTH; x++) {
      let run = 1;
      for (let y = 1; y <= HEIGHT; y++) {
        const same = y < HEIGHT && this.grid[y][x].gem !== 0 && this.grid[y][x].gem === this.grid[y - 1][x].gem;
        if (same) run++;
        else {
          if (run >= 3) {
            const positions = [];
            for (let k = 0; k < run; k++) {
              positions.push({ x, y: y - 1 - k });
            }
            positions.reverse();
            cols.push({ positions, length: run });
            positions.forEach(p => (marked[p.y][p.x] = true));
          }
          run = 1;
        }
      }
    }

    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (marked[y][x]) {
          matches.push({ x, y, tile: this.grid[y][x] });
        }
      }
    }

    return { matches, rows, cols };
  }

  resolveMatches() {
    const matchData = this.findMatches();
    if (matchData.matches.length === 0) {
      return null;
    }

    const removedKeys = new Set();
    const removedSnapshot = [];
    matchData.matches.forEach(({ x, y, tile }) => {
      removedKeys.add(makeKey(x, y));
      removedSnapshot.push({ x, y, gem: tile.gem, special: tile.special });
    });

    matchData.rows.concat(matchData.cols).forEach(run => {
      if (run.length >= 4) {
        const last = run.positions[run.positions.length - 1];
        removedKeys.delete(makeKey(last.x, last.y));
      }
    });

    const bombsCreated = [];
    const bombTriggers = [];
    matchData.matches.forEach(({ x, y, tile }) => {
      if (tile.special === 'bomb') bombTriggers.push({ x, y });
    });

    bombTriggers.forEach(pos => {
      this.getSurroundingPositions(pos.x, pos.y).forEach(neighbor => {
        removedKeys.add(makeKey(neighbor.x, neighbor.y));
      });
    });

    const removedPositions = [];
    removedKeys.forEach(key => {
      const [x, y] = key.split(',').map(Number);
      removedPositions.push({ x, y });
      this.grid[y][x].gem = 0;
      this.grid[y][x].special = null;
    });

    matchData.rows.concat(matchData.cols).forEach(run => {
      if (run.length >= 4) {
        const tile = this.grid[run.positions[run.positions.length - 1].y][run.positions[run.positions.length - 1].x];
        if (tile.gem !== 0 && tile.special !== 'bomb') {
          tile.special = 'bomb';
          bombsCreated.push({ x: tile.x, y: tile.y });
        }
      }
    });

    const removedCount = removedPositions.length;
    this.score += removedCount * POINTS_PER_GEM;
    this.collapse();
    this.refill();

    return {
      removedTiles: removedSnapshot,
      removedPositions,
      bombsCreated
    };
  }

  collapse() {
    for (let x = 0; x < WIDTH; x++) {
      let write = HEIGHT - 1;
      for (let y = HEIGHT - 1; y >= 0; y--) {
        if (this.grid[y][x].gem !== 0) {
          if (write !== y) {
            this.grid[write][x] = this.grid[y][x];
          }
          write--;
        }
      }
      for (let y = write; y >= 0; y--) {
        this.grid[y][x] = this.makeTile();
      }
    }
  }

  refill() {
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (this.grid[y][x].gem === 0) {
          this.grid[y][x].gem = randomGem();
          this.grid[y][x].special = null;
        }
      }
    }
  }
}