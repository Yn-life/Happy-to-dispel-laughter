import { Game } from './game.js';
import { Renderer } from './renderer.js';

async function loadSprites() {
  const images = [];
  for (let i = 1; i <= 6; i++) {
    const url = new URL(`../assets/sprites/gem${i}.png`, import.meta.url).href;
    const img = new Image();
    img.src = url;
    await img.decode();
    images.push(img);
  }
  return images;
}

async function start() {
  const canvas = document.getElementById('game-canvas');
  const scoreEl = document.getElementById('score');

  try {
    const images = await loadSprites();
    const game = new Game();
    const renderer = new Renderer(canvas, game, images, scoreEl);
    renderer.start();
  } catch (error) {
    console.error('资源加载失败', error);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText('精灵图加载失败，请检查 assets/sprites 目录。', 20, 40);
  }
}

start();