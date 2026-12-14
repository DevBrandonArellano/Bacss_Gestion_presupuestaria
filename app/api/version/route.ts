import { hostname } from "node:os";

export function GET() {
  return Response.json({
    version: process.env.APP_VERSION ?? "dev",
    pod: hostname(),
  });
}
