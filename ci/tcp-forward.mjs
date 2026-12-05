#!/usr/bin/env node
/**
 * Reenviador TCP mínimo para GitLab CI: escucha en 127.0.0.1:<localPort> y reenvía a
 * <host>:<port> (el contenedor `services:` de Postgres).
 *
 *   node ci/tcp-forward.mjs <localPort> <targetHost> <targetPort> &
 *
 * Por qué existe: vitest.config.mts y scripts/db/bootstrap.ts (y perf/db/env.ts) se
 * niegan a correr si DATABASE_URL/DIRECT_URL no apuntan a localhost, y .env.test se
 * carga con `override: true` (localhost:54329). Con el executor Docker de GitLab el
 * servicio NO está en localhost sino en su alias (`postgres-test`). En vez de debilitar
 * esa barrera, el job expone el servicio en localhost:54329 con este reenviador, así
 * .env.test se usa tal cual. En el executor Kubernetes (red compartida del pod) también
 * funciona: el servicio escucha en 5432 y el reenviador en 54329, sin choque de puertos.
 *
 * Sin dependencias (solo node:net) para no requerir apt-get/socat en la imagen node:22.
 */
import net from "node:net";

const [localPort, targetHost, targetPort] = process.argv.slice(2);
if (!localPort || !targetHost || !targetPort) {
  console.error("Uso: node ci/tcp-forward.mjs <localPort> <targetHost> <targetPort>");
  process.exit(2);
}

const server = net.createServer((client) => {
  const upstream = net.connect(Number(targetPort), targetHost);
  client.pipe(upstream).pipe(client);
  const close = () => {
    client.destroy();
    upstream.destroy();
  };
  client.on("error", close);
  upstream.on("error", close);
});

server.on("error", (error) => {
  console.error(`[tcp-forward] ${error.message}`);
  process.exit(1);
});

server.listen(Number(localPort), "127.0.0.1", () => {
  console.log(`[tcp-forward] 127.0.0.1:${localPort} -> ${targetHost}:${targetPort}`);
});
