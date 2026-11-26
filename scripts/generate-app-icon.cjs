// Script que genera los iconos de la app (una huella de mascota) como imágenes PNG.
// Uso: node scripts/generate-app-icon.cjs

// Módulo para leer y escribir archivos.
const fs = require('node:fs');
// Módulo para armar rutas de carpetas.
const path = require('node:path');
// Librería para crear imágenes PNG.
const { PNG } = require('pngjs');

// Tamaño del icono en píxeles y colores en formato RGBA.
// Ancho y alto del icono.
const size = 512;
// Color granate.
const burgundy = [87, 7, 7, 255];
// Color durazno (actualmente no se usa).
const peach = [239, 176, 138, 255];
// Color crema.
const cream = [255, 248, 239, 255];

// Indica si el punto (x, y) está dentro de una elipse.
function ellipse(x, y, cx, cy, rx, ry) {
  // Fórmula de la elipse: el punto está dentro si el resultado es menor o igual a 1.
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
}

// Indica si el punto (x, y) está dentro de un polígono.
function polygon(x, y, points) {
  // Empieza suponiendo que el punto está fuera.
  let inside = false;
  // Recorre cada lado del polígono.
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    // Punto actual.
    const [xi, yi] = points[i];
    // Punto anterior.
    const [xj, yj] = points[j];
    // Si una línea horizontal desde el punto cruza este lado, cambia dentro/fuera.
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  // Devuelve si quedó dentro.
  return inside;
}

// Devuelve el color del píxel si forma parte de la huella, o null si es fondo.
function pawPixel(x, y) {
  // Four toe pads and a rounded heart shaped central pad.
  // Si el píxel está en alguno de los cuatro dedos (elipses), es granate.
  if (ellipse(x, y, 150, 190, 38, 49) || ellipse(x, y, 220, 145, 38, 49) ||
      ellipse(x, y, 292, 145, 38, 49) || ellipse(x, y, 362, 190, 38, 49)) return burgundy;
  // Coordenadas relativas al centro de la almohadilla.
  const hx = (x - 256) / 112;
  const hy = (330 - y) / 88;
  // Fórmula de un corazón: si el píxel está dentro, es granate.
  if ((hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 <= 0) return burgundy;
  // Si no, es fondo.
  return null;
}

// Dibuja la imagen píxel a píxel y la devuelve como PNG.
function makePng(background) {
  // Crea una imagen vacía de 512x512 con transparencia.
  const png = new PNG({ width: size, height: size, colorType: 6 });
  // Recorre cada fila.
  for (let y = 0; y < size; y++) {
    // Recorre cada columna.
    for (let x = 0; x < size; x++) {
      // Posición del píxel en la lista de datos (4 valores por píxel: R, G, B, A).
      const i = (y * size + x) * 4;
      // Color de la huella en el centro del píxel (o null).
      const shape = pawPixel(x + 0.5, y + 0.5);
      // Si no es huella, usa el color de fondo.
      const color = shape || background;
      // Escribe rojo y verde,
      png.data[i] = color[0]; png.data[i + 1] = color[1];
      // azul y transparencia.
      png.data[i + 2] = color[2]; png.data[i + 3] = color[3];
    }
  }
  // Convierte la imagen a un archivo PNG en memoria.
  return PNG.sync.write(png);
}

// Guarda el icono principal (fondo crema) y el de Android (fondo transparente).
// Carpeta assets/images del proyecto.
const images = path.join(__dirname, '..', 'assets', 'images');
// Guarda icon.png con fondo crema.
fs.writeFileSync(path.join(images, 'icon.png'), makePng(cream));
// Guarda android-icon-foreground.png con fondo transparente.
fs.writeFileSync(path.join(images, 'android-icon-foreground.png'), makePng([0, 0, 0, 0]));
// Guarda splash-icon.png (pantalla de inicio) con la misma huella sobre fondo transparente.
fs.writeFileSync(path.join(images, 'splash-icon.png'), makePng([0, 0, 0, 0]));
