import { preview } from "vite";
const server = await preview({ preview: { port: 5179, strictPort: true } });
try {
  await import("./smoke.mjs");
  await import("./integration.mjs");
  await import("./drawing.mjs");
} finally {
  await server.close();
}
