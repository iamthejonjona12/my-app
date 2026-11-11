const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const size = 512;
const burgundy = [87, 7, 7, 255];
const peach = [239, 176, 138, 255];
const cream = [255, 248, 239, 255];

function ellipse(x, y, cx, cy, rx, ry) {
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
}

function polygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pawPixel(x, y) {
  // Four toe pads and a rounded heart shaped central pad.
  if (ellipse(x, y, 150, 190, 38, 49) || ellipse(x, y, 220, 145, 38, 49) ||
      ellipse(x, y, 292, 145, 38, 49) || ellipse(x, y, 362, 190, 38, 49)) return burgundy;
  const hx = (x - 256) / 112;
  const hy = (330 - y) / 88;
  if ((hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 <= 0) return burgundy;
  return null;
}

function makePng(background) {
  const png = new PNG({ width: size, height: size, colorType: 6 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const shape = pawPixel(x + 0.5, y + 0.5);
      const color = shape || background;
      png.data[i] = color[0]; png.data[i + 1] = color[1];
      png.data[i + 2] = color[2]; png.data[i + 3] = color[3];
    }
  }
  return PNG.sync.write(png);
}

const images = path.join(__dirname, '..', 'assets', 'images');
fs.writeFileSync(path.join(images, 'icon.png'), makePng(cream));
fs.writeFileSync(path.join(images, 'android-icon-foreground.png'), makePng([0, 0, 0, 0]));
