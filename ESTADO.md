# Pixelforge 2.0

studio.js gestiona el editor, hardware.js genera programas y engine.ts convierte los píxeles. IndexedDB pixelforge-v2 mantiene proyectos y copias. Abrir recupera el formato anterior si falta el guardado manual nuevo.

npm test comprueba los formatos de bytes y el color. npm run build genera dist con offline.mjs. node qa.mjs ejecuta smoke.mjs, integration.mjs y drawing.mjs en Chrome. Se verificaron dibujo, importación, animación, proyectos, ZIP, móvil emulado, escritorio y recarga sin conexión.

verify-hardware.mjs compiló doce ejemplos de dos cuadros. Cuatro para Uno y ocho para ESP32 genérico. Los perfiles se detallan en README. No se flasheó ninguna placa. Queda comprobar el patrón de calibración y los FPS en pantallas físicas, y la instalación en dispositivos móviles reales.
