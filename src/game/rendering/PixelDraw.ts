import Phaser from 'phaser';

export type PaletteMap = Record<string, string>;

export function drawGridToCtx(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: PaletteMap,
  offsetX: number,
  offsetY: number,
  scale = 2,
): void {
  const h = grid.length;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    const w = row.length;
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(offsetX + x * scale, offsetY + y * scale, scale, scale);
    }
  }
}

export function drawPixelGrid(
  scene: Phaser.Scene,
  key: string,
  grid: string[],
  palette: PaletteMap,
  scale = 2,
): void {
  if (scene.textures.exists(key)) return;
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (w === 0 || h === 0) return;

  const canvasTex = scene.textures.createCanvas(key, w * scale, h * scale);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;
  drawGridToCtx(ctx, grid, palette, 0, 0, scale);
  canvasTex.refresh();
}

export function createPixelSpriteSheet(
  scene: Phaser.Scene,
  key: string,
  frames: string[][],
  palette: PaletteMap,
  scale = 2,
): void {
  if (scene.textures.exists(key) || frames.length === 0) return;
  const cols = Math.max(...frames.map((f) => f[0]?.length ?? 0));
  const rows = Math.max(...frames.map((f) => f.length));
  if (cols === 0 || rows === 0) return;

  const frameW = cols * scale;
  const frameH = rows * scale;
  const canvasTex = scene.textures.createCanvas(key, frameW * frames.length, frameH);
  if (!canvasTex) return;

  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < frames.length; i++) {
    drawGridToCtx(ctx, frames[i], palette, i * frameW, 0, scale);
  }
  canvasTex.refresh();

  for (let i = 0; i < frames.length; i++) {
    canvasTex.add(i, 0, i * frameW, 0, frameW, frameH);
  }
}

export function createRadialGlowTexture(
  scene: Phaser.Scene,
  key: string,
  size: number,
  innerRgba: string,
  midRgba: string,
  outerRgba = 'rgba(0,0,0,0)',
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  if (!tex) return;
  const ctx = tex.getContext();
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}
