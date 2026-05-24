import { WIDTH, HEIGHT } from './game.js';

const GRID_COLOR = '#243b55';
const SELECT_COLOR = '#ffe35c';
const BOMB_RING = 'rgba(255, 85, 85, 0.85)';

class SoundPlayer {
  constructor() {
    this.context = null;
  }

  ensureContext() {
    if (!this.context) {
      this.context = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.context.state === 'suspended') {
      this.context.resume();
    }
  }

  play(type) {
    this.ensureContext();
    const ctx = this.context;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.type = type === 'match' ? 'triangle' : type === 'bomb' ? 'square' : 'sine';
    osc.frequency.value = type === 'bomb' ? 220 : type === 'match' ? 550 : 360;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export class Renderer {
  constructor(canvas, game, images, scoreEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.images = images;
    this.scoreEl = scoreEl;
    this.swapState = null;
    this.matchState = null;
    this.selectedCell = null;
    this.startPointer = null;
    this.player = new SoundPlayer();
    this.resize();
    this.addListeners();
  }

  start() {
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop.bind(this));
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const style = getComputedStyle(this.canvas);
    const width = parseInt(style.width, 10);
    const height = parseInt(style.height, 10);
    this.canvas.width = width * ratio;
    this.canvas.height = height * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.cellSize = Math.min(width / WIDTH, height / HEIGHT);
    this.boardWidth = this.cellSize * WIDTH;
    this.boardHeight = this.cellSize * HEIGHT;
    this.offsetX = (width - this.boardWidth) * 0.5;
    this.offsetY = (height - this.boardHeight) * 0.5;
  }

  addListeners() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('pointerdown', (event) => {
      const tile = this.pointerToTile(event);
      if (!tile) return;
      this.startPointer = tile;
    });

    this.canvas.addEventListener('pointerup', (event) => {
      const tile = this.pointerToTile(event);
      if (!tile) return;
      if (!this.startPointer) {
        this.startPointer = null;
        return;
      }
      if (this.startPointer.x !== tile.x || this.startPointer.y !== tile.y) {
        const dx = Math.abs(this.startPointer.x - tile.x);
        const dy = Math.abs(this.startPointer.y - tile.y);
        if (dx + dy === 1) {
          this.handleSwap(this.startPointer, tile);
          this.startPointer = null;
          return;
        }
      }
      this.handleSelection(tile);
      this.startPointer = null;
    });
  }

  pointerToTile(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const tileX = Math.floor((x - this.offsetX) / this.cellSize);
    const tileY = Math.floor((y - this.offsetY) / this.cellSize);
    if (tileX < 0 || tileX >= WIDTH || tileY < 0 || tileY >= HEIGHT) return null;
    return { x: tileX, y: tileY };
  }

  handleSelection(tile) {
    if (this.swapState || this.matchState) return;
    this.game.select(tile.x, tile.y);
  }

  handleSwap(a, b) {
    if (this.swapState || this.matchState) return;
    const success = this.game.trySwap(a.x, a.y, b.x, b.y);
    if (!success) {
      this.player.play('swap');
      this.game.selected = null;
      return;
    }
    this.swapState = {
      a,
      b,
      progress: 0,
      duration: 180
    };
    this.player.play('swap');
    this.game.selected = null;
  }

  loop(timestamp) {
    const dt = timestamp - this.lastTime;
    this.lastTime = timestamp;
    this.update(dt);
    this.draw();
    requestAnimationFrame(this.loop.bind(this));
  }

  update(dt) {
    if (this.swapState) {
      this.swapState.progress += dt / this.swapState.duration;
      if (this.swapState.progress >= 1) {
        this.swapState = null;
        this.startMatchSequence();
      }
    } else if (this.matchState) {
      this.matchState.progress += dt / this.matchState.duration;
      if (this.matchState.progress >= 1) {
        const next = this.game.resolveMatches();
        if (next) {
          this.createMatchState(next);
        } else {
          this.matchState = null;
        }
      }
    }
  }

  startMatchSequence() {
    const result = this.game.resolveMatches();
    if (result) {
      this.createMatchState(result);
    }
  }

  createMatchState(result) {
    const soundType = result.bombsCreated.length > 0 ? 'bomb' : 'match';
    this.player.play(soundType);
    this.matchState = {
      removed: result.removedTiles,
      progress: 0,
      duration: 240
    };
    this.scoreEl.textContent = this.game.score;
  }

  draw() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.ctx.clearRect(0, 0, width, height);
    this.drawBoard();
    this.drawTiles();
    if (this.game.selected) {
      this.drawSelection(this.game.selected.x, this.game.selected.y);
    }
  }

  drawBoard() {
    this.ctx.fillStyle = '#121b2a';
    this.ctx.fillRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    this.ctx.fillStyle = GRID_COLOR;
    for (let x = 0; x <= WIDTH; x++) {
      const px = this.offsetX + x * this.cellSize;
      this.ctx.fillRect(px - 1, this.offsetY, 2, this.boardHeight);
    }
    for (let y = 0; y <= HEIGHT; y++) {
      const py = this.offsetY + y * this.cellSize;
      this.ctx.fillRect(this.offsetX, py - 1, this.boardWidth, 2);
    }
  }

  drawTiles() {
    const fadeTiles = this.matchState ? new Set(this.matchState.removed.map((tile) => `${tile.x},${tile.y}`)) : new Set();
    const fade = this.matchState ? 1 - Math.min(1, this.matchState.progress) : 1;

    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const tile = this.game.grid[y][x];
        let drawX = this.offsetX + x * this.cellSize;
        let drawY = this.offsetY + y * this.cellSize;
        let alpha = 1;

        if (this.swapState) {
          if (this.swapState.a.x === x && this.swapState.a.y === y) {
            const t = Math.min(1, this.swapState.progress);
            drawX = this.interpolate(drawX, this.offsetX + this.swapState.b.x * this.cellSize, t);
            drawY = this.interpolate(drawY, this.offsetY + this.swapState.b.y * this.cellSize, t);
          }
          if (this.swapState.b.x === x && this.swapState.b.y === y) {
            const t = Math.min(1, this.swapState.progress);
            drawX = this.interpolate(drawX, this.offsetX + this.swapState.a.x * this.cellSize, t);
            drawY = this.interpolate(drawY, this.offsetY + this.swapState.a.y * this.cellSize, t);
          }
        }

        if (fadeTiles.has(`${x},${y}`)) {
          alpha = fade;
        }

        this.drawCell(tile, drawX, drawY, alpha);
      }
    }

    if (this.matchState) {
      this.matchState.removed.forEach((tile) => {
        const x = this.offsetX + tile.x * this.cellSize;
        const y = this.offsetY + tile.y * this.cellSize;
        const image = this.images[tile.gem - 1];
        if (image) {
          this.ctx.save();
          this.ctx.globalAlpha = Math.max(0, 1 - this.matchState.progress);
          const size = this.cellSize * (1 + 0.15 * this.matchState.progress);
          const delta = (this.cellSize - size) / 2;
          this.ctx.drawImage(image, x + delta, y + delta, size, size);
          this.ctx.restore();
        }
      });
    }
  }

  drawCell(tile, x, y, alpha = 1) {
    if (tile.gem === 0) return;
    const image = this.images[tile.gem - 1];
    if (!image) return;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(image, x + 4, y + 4, this.cellSize - 8, this.cellSize - 8);
    if (tile.special === 'bomb') {
      this.ctx.strokeStyle = BOMB_RING;
      this.ctx.lineWidth = 4;
      this.ctx.beginPath();
      this.ctx.ellipse(
        x + this.cellSize / 2,
        y + this.cellSize / 2,
        this.cellSize * 0.28,
        this.cellSize * 0.28,
        0,
        0,
        Math.PI * 2
      );
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  drawSelection(x, y) {
    const left = this.offsetX + x * this.cellSize + 3;
    const top = this.offsetY + y * this.cellSize + 3;
    const size = this.cellSize - 6;
    this.ctx.save();
    this.ctx.strokeStyle = SELECT_COLOR;
    this.ctx.lineWidth = 4;
    this.ctx.strokeRect(left, top, size, size);
    this.ctx.restore();
  }

  interpolate(start, end, t) {
    return start + (end - start) * t;
  }
}