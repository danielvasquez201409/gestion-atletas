// Copia los archivos WebAssembly de MediaPipe a public/mediapipe para que la app los sirva
// ella misma (análisis de video de bici). Se ejecuta antes de dev y build.
import { copyFileSync, mkdirSync } from "node:fs";

const origen = "node_modules/@mediapipe/tasks-vision/wasm";
const destino = "public/mediapipe";
mkdirSync(destino, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) copyFileSync(`${origen}/${f}`, `${destino}/${f}`);
console.log("MediaPipe copiado a", destino);
