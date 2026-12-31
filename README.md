# Pixelforge

[Open the editor](https://julianpolis1234-lab.github.io/Pixelforge/)

Turn a photo, a frame from an animation, or a drawing into a one-bit bitmap for an SSD1306 OLED display. Pixelforge runs in your browser. Images and videos stay on your device.

![Pixelforge showing the Sierra lunar example and the OLED preview](screenshot.png)

## Try it

1. Select 128 × 64 or 128 × 32. Start with **Ejemplo**, import a PNG, JPEG or WebP with **Importar**, or choose **Vídeo** and pause on a frame. Video support depends on your browser.
2. Adjust **Umbral** to separate light and dark pixels. Use **Invertir** to swap them. Draw with P or erase with E.
3. Download a PNG or use **Exportar .h** for an Arduino-compatible header. **Guardar** stores one project in this browser. **Abrir** restores it.

## Use the bitmap with Adafruit GFX

Include pixelforge.h in your sketch. After initializing your display, draw the exported bitmap with the matching height.

```cpp
display.clearDisplay();
display.drawBitmap(0, 0, imagen, 128, 64, 1);
display.display();
```

Use 32 for a 128 × 32 display. The header contains a single image. Physical hardware testing is pending.

## Development

With Node.js 22.12+ and npm, run `npm ci`, then `npm run dev -- --port 5179`. Run `npm test` for conversion tests and `node smoke.mjs` with Chrome installed and the dev server running. Build with `npm run build`. GitHub Pages serves the contents of dist from the gh-pages branch.

Built with TypeScript, Canvas, IndexedDB and Vite. AI assistance was used for implementation, documentation and testing.

## License

[MIT](LICENSE) covers the original project code. Third-party libraries and catalog data retain their respective licenses.
