// One JSON line per request, with a request id, so a problem a user reports can be found
// in the logs ("it failed at 10:42" → the id in the error response → the log line).
// JSON lines are what log tools (journald, CloudWatch, Loki, Datadog…) read best.
import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { env } from "../config/env";

declare module "express-serve-static-core" {
  interface Request {
    /** Unique per request; sent back as the X-Request-Id header and logged with every line. */
    id: string;
  }
}

/** Writes a structured log line. Never log passwords, tokens or request bodies. */
export function log(level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) {
  if (env.NODE_ENV === "test" && level !== "error") return; // keep test output readable
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...fields });
  if (level === "error") console.error(line);
  else console.log(line);
}

export const requestLog: RequestHandler = (req, res, next) => {
  // Reuse an id from a trusted proxy if it sent one (and it looks sane), so logs line up end to end.
  const incoming = req.get("x-request-id");
  req.id = incoming && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
  res.setHeader("X-Request-Id", req.id);

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    if (req.path.startsWith("/api/health")) return; // uptime monitors call these every few seconds
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    log(res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info", "request", {
      requestId: req.id,
      method: req.method,
      path: req.path, // no query string: it can carry search terms
      status: res.statusCode,
      ms: Math.round(ms),
      userId: req.user?.id,
      ip: req.ip,
    });
  });
  next();
};
