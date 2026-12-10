// Virus scanning of uploads with ClamAV (clamd), when CLAMAV_HOST is set.
// Talks clamd's INSTREAM protocol over TCP: the file is streamed in chunks and
// clamd answers "stream: OK" or "stream: <signature> FOUND". No extra package needed.
//
// Run clamd next to the API, e.g. with Docker:  docker run -d -p 3310:3310 clamav/clamav
import net from "node:net";
import { env } from "../config/env";

export type ScanResult = { clean: true } | { clean: false; signature: string };

/** True when a scanner is configured. Without one, uploads are only type- and size-checked. */
export const scanningEnabled = () => !!env.CLAMAV_HOST;

const CHUNK = 64 * 1024;

/** Scans one file. Throws if clamd can't be reached or answers something unexpected. */
export function scanBuffer(data: Buffer, host = env.CLAMAV_HOST!, port = env.CLAMAV_PORT, timeoutMs = env.CLAMAV_TIMEOUT_MS): Promise<ScanResult> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let reply = "";
    const fail = (e: Error) => {
      socket.destroy();
      reject(e);
    };
    socket.setTimeout(timeoutMs, () => fail(new Error(`virus scanner timed out after ${timeoutMs} ms`)));
    socket.on("error", fail);
    socket.on("data", (d) => (reply += d.toString("utf8")));
    socket.on("end", () => {
      const answer = reply.replace(/\0/g, "").trim(); // e.g. "stream: OK"
      if (/:\s*OK$/.test(answer)) resolve({ clean: true });
      else if (/ FOUND$/.test(answer)) resolve({ clean: false, signature: answer.replace(/^.*?:\s*/, "").replace(/ FOUND$/, "") });
      else fail(new Error(`unexpected virus scanner reply: ${answer || "(empty)"}`));
    });
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let i = 0; i < data.length; i += CHUNK) {
        const chunk = data.subarray(i, i + CHUNK);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        socket.write(chunk);
      }
      socket.end(Buffer.alloc(4)); // a zero-length chunk ends the stream
    });
  });
}
