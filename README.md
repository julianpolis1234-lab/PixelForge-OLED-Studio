# Pixelforge 2.0

[Open the editor](https://julianpolis1234-lab.github.io/Pixelforge/) · [Third-party notices](public/NOTICE.txt)

Create pixel art and animations for small OLED and TFT displays. The Spanish-language editor processes images locally in your browser.

![Pixelforge displaying a mountain scene](screenshot.png)

## Try it

1. Choose your display. **Comparar pantallas** previews the current frame on different displays. Save a copy before resizing as this can lose detail.
2. Open **Plantillas → Ojos robóticos**. Press **Reproducir**, adjust FPS, duplicate a frame and edit a layer. **Ver anterior** shows the previous frame. Import PNG, JPEG, WebP or GIF. Compare threshold, Bayer and Floyd–Steinberg on monochrome displays.
3. Select **Guía de conexión → Cableado y Arduino**. Check the exact module voltage, bus, address and pins before connecting. Follow the library installation guide. Download the ZIP and extract it. Open Pixelforge.ino alongside pixelforge.h, select your board and verify. Test with the calibration pattern.
4. Use **Proyectos** for named snapshots, compressed JSON backups and installation instructions. **Guardar** and **Abrir** use one quick slot. Clearing site data removes local projects.

## Compilation checks

| Chip | Bus | Tested compiler target |
|---|---|---|
| SSD1306 128×64 and 128×32, SH1106G 128×64, SH1107 64×128 | I²C | Uno |
| SH1107 128×128, SSD1327 128×128 | I²C | ESP32 |
| SSD1305 Adafruit and SSD1309 Noname2 128×64 | SPI, U8g2 | ESP32 |
| SSD1331, SSD1351, ST7735 Black Tab, ST7789 | SPI, RGB565 | ESP32 |

Two-frame fixtures compiled with Arduino AVR Boards 1.8.8 and ESP32 4.0.0. No physical tests. Other targets require verification. Non-ESP32 I²C uses default Wire pins. SPI uses software pins. Custom sizes provide generic data only.

PNG and standalone headers export one frame. The header uses imagen[0]. Sprite sheets and ZIPs include all frames. Up to 60 frames, 8 layers and 30 FPS. GIF import uses the first delay for all frames. Actual hardware speed depends on the board and bus.

## Development

With Node 24 and Chrome run npm ci, npm test, npm run build and node qa.mjs. Run npm run dev for editing. Deploy dist to gh-pages. To check examples set ARDUINO_CLI to your executable and run node verify-hardware.mjs followed by a scratch directory with the required cores and libraries installed.

MIT for original code. AI assisted implementation, tests and documentation. The U8g2 CSV contains research candidates.
