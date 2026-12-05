#!/usr/bin/env node
/**
 * Espera a que <host>:<port> acepte conexiones TCP (servicio de GitLab CI arrancando).
 *   node ci/wait-for-tcp.mjs <host> <port> [timeoutSeconds=60]
 */
import net from "node:net";

const [host, port, timeoutArg] = process.argv.slice(2);
if (!host || !port) {
  console.error("Uso: node ci/wait-for-tcp.mjs <host> <port> [timeoutSeconds]");
  process.exit(2);
}
const deadline = Date.now() + Number(timeoutArg ?? 60) * 1000;

function tryOnce() {
  return new Promise((resolve) => {
    const socket = net.connect(Number(port), host);
    socket.setTimeout(2000);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

while (!(await tryOnce())) {
  if (Date.now() > deadline) {
    console.error(`[wait-for-tcp] ${host}:${port} no respondió a tiempo`);
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 1000));
}
console.log(`[wait-for-tcp] ${host}:${port} listo`);
