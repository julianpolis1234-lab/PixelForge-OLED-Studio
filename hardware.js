import { bytes } from "./engine.ts";
export const profiles = [
  ["64", "SSD1306", 128, 64, 1],
  ["32", "SSD1306", 128, 32, 1],
  ["sh6", "SH1106G", 128, 64, 1],
  ["sh7", "SH1107", 64, 128, 1],
  ["sh128", "SH1107", 128, 128, 1],
  ["1327", "SSD1327", 128, 128, 4],
  ["1305", "SSD1305", 128, 64, 1, "ADAFRUIT"],
  ["1309", "SSD1309", 128, 64, 1, "NONAME2"],
  ["1331", "SSD1331", 96, 64, 16],
  ["1351", "SSD1351", 128, 128, 16],
  ["7735", "ST7735", 128, 160, 16],
  ["7789", "ST7789", 240, 240, 16],
  ["custom", "Personalizado", 128, 64, 1],
].map(([id, chip, w, h, d, u]) => ({
  id,
  chip,
  w,
  h,
  d,
  u,
  spi: !!u || d === 16,
}));
export const boards = [
  "ESP32 genérico",
  "ESP32-CAM",
  "ESP32-S3",
  "ESP32-C3",
  "Arduino UNO",
  "Arduino Nano",
  "Arduino Mega",
  "ESP8266",
  "Raspberry Pi Pico",
  "Personalizada",
];
export function header(arrays, d) {
  return (
    "#pragma once\n#include <Arduino.h>\nconst uint" +
    (d === 16 ? 16 : 8) +
    "_t imagen[][" +
    arrays[0].length +
    "] PROGMEM = {\n" +
    arrays
      .map(
        (a) =>
          "{" +
          Array.from(
            a,
            (v, i) =>
              (i % 16 ? "" : "\n  ") +
              "0x" +
              v.toString(16).padStart(d === 16 ? 4 : 2, "0"),
          ).join(",") +
          "}",
      )
      .join(",\n") +
    "\n};\n"
  );
}
export function firmware(p, frames, fps, pins, address) {
  const { chip: c, w, h, d, u, spi } = p;
  if (p.id === "custom")
    throw Error("El tamaño personalizado permite exportación genérica.");
  const args = pins.join(", ");
  const lib = u ? "U8g2lib" : "Adafruit_" + (c.startsWith("SH") ? "SH110X" : c);
  const dep = u
    ? "U8g2"
    : c.startsWith("ST")
      ? "Adafruit ST7735 and ST7789 Library"
      : c === "SSD1331"
        ? "Adafruit SSD1331 OLED Driver Library for Arduino"
        : c === "SSD1351"
          ? "Adafruit SSD1351 library"
          : lib.replace("_", " ");
  const type = u ? `U8G2_${c}_128X64_${u}_F_4W_SW_SPI` : "Adafruit_" + c;
  const ctor = u
    ? `U8G2_R0, ${pins[3]}, ${pins[2]}, ${pins[0]}, ${pins[1]}, ${pins[4]}`
    : spi
      ? (c === "SSD1351" ? "128,128," : "") + args
      : `${w},${h},&Wire,-1`;
  const init =
    c === "ST7789"
      ? "panel.init(240,240);"
      : c === "ST7735"
        ? "panel.initR(INITR_BLACKTAB);"
        : spi
          ? "panel.begin();"
          : `#ifdef ARDUINO_ARCH_ESP32
  Wire.begin(${pins[0]},${pins[1]});
#else
  Wire.begin();
#endif
  if(!panel.begin(${c === "SSD1306" ? "SSD1306_SWITCHCAPVCC," : ""}${address})) while(true) delay(100);`;
  const draw = u
    ? "panel.clearBuffer(); panel.drawXBMP(0,0,128,64,imagen[i]); panel.sendBuffer();"
    : d === 16
      ? `panel.drawRGBBitmap(0,0,imagen[i],${w},${h});`
      : d === 4
        ? `for(uint16_t j=0;j<16384;j++){
    uint8_t v=pgm_read_byte(&imagen[i][j/2]);
    panel.drawPixel(j%128,j/128,(j&1)?v&15:v>>4);
  }
  panel.display();`
        : `panel.clearDisplay(); panel.drawBitmap(0,0,imagen[i],${w},${h},1); panel.display();`;
  const ino = `// Pixelforge | ${dep} | ${spi ? "CS DC MOSI SCK RST" : "SDA SCL (ESP32 only, otherwise Wire defaults)"} = ${args}
#include <Wire.h>
#include <SPI.h>
#include <${lib}.h>
#include "pixelforge.h"
${type} panel(${ctor});
unsigned long lastFrame=0;
void paint(uint16_t i){
  ${draw}
}
void setup(){
  ${init}
  paint(0);
  lastFrame=millis();
}
void loop(){
  static uint16_t i=0;
  if(${frames.length}>1 && millis()-lastFrame>=${Math.round(1000 / fps)}UL){
    lastFrame=millis();
    i=(i+1)%${frames.length};
    paint(i);
  }
}`;
  return {
    ino,
    dep,
    hdr: header(
      frames.map((a) => bytes(a, w, d, u ? "XBM" : "MSB")),
      d,
    ),
  };
}
