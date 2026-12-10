// Security hardening: admin session length, override alerts, request ids, virus scanning.
import net from "node:net";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { flushMail, recentMail } from "../src/lib/mail";
import { scanBuffer } from "../src/lib/virus-scan";
import { app, signIn, type Agent } from "./helpers";

afterAll(() => prisma.$disconnect());

const maxAge = (res: request.Response) =>
  Number((res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("crms_session="))!.match(/Max-Age=(\d+)/)![1]);

describe("session length", () => {
  it("is shorter for admins than for everyone else", async () => {
    const login = (email: string) => request(app).post("/api/auth/login").send({ email, password: "demo-password" }).expect(200);
    expect(maxAge(await login("ama.mensah@milifeghana.com"))).toBe(8 * 3600);
    expect(maxAge(await login("selorm.dzidzienyo@milifeghana.com"))).toBe(2 * 3600);
    expect(maxAge(await login("super.admin@milifeghana.com"))).toBe(2 * 3600);
  });
});

describe("break-glass override alert", () => {
  let yaw: Agent, superAdmin: Agent;
  beforeAll(async () => {
    [yaw, superAdmin] = await Promise.all([signIn("yaw.owusu"), signIn("super.admin")]);
  });

  it("emails Change Managers and admins, but not the super admin who used it", async () => {
    const meta = (await yaw.get("/api/meta").expect(200)).body;
    const dept = meta.departments.find((d: { name: string }) => d.name === "IT").id;
    const type = meta.changeTypes[0].id;
    // IT Low route is Change Manager only, and Yaw is the Change Manager raising it: the override case.
    const c = (
      await yaw.post("/api/changes").send({
        typeId: type, departmentId: dept, emergency: false, title: "Override alert test", summary: "x", reason: "y", systems: ["Core"],
        impact: 1, likelihood: 1, customerFacing: false, regulatory: false, personalData: false, plannedDate: "2026-11-20",
        window: "20:00–21:00", testPlan: "t", rollbackPlan: "r", attest: true, submit: true,
      }).expect(201)
    ).body;
    recentMail.length = 0;
    await superAdmin.post(`/api/changes/${c.ref}/decision`).send({ kind: "approve", comment: "Deputy unreachable; certificate expires tonight" }).expect(200);
    await flushMail();
    const alert = recentMail.find((m) => m.subject.startsWith(`Override used: ${c.ref}`))!;
    expect(alert.to).toEqual(expect.arrayContaining(["yaw.owusu@milifeghana.com", "selorm.dzidzienyo@milifeghana.com"]));
    expect(alert.to).not.toContain("super.admin@milifeghana.com");
    expect(alert.text).toContain("Deputy unreachable; certificate expires tonight");
  });
});

describe("request ids", () => {
  it("every response carries one, and a trusted incoming id is kept", async () => {
    const res = await request(app).get("/api/health").expect(200);
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    const kept = await request(app).get("/api/health").set("X-Request-Id", "edge-abc12345").expect(200);
    expect(kept.headers["x-request-id"]).toBe("edge-abc12345");
    const junk = await request(app).get("/api/health").set("X-Request-Id", "<script>").expect(200);
    expect(junk.headers["x-request-id"]).not.toBe("<script>");
  });
});

describe("virus scanning (clamd INSTREAM protocol)", () => {
  /** A stand-in for clamd: reads the stream, answers FOUND if it contains the EICAR test marker. */
  function fakeClamd(reply?: string) {
    const server = net.createServer((socket) => {
      const parts: Buffer[] = [];
      socket.on("data", (d) => {
        parts.push(d);
        const all = Buffer.concat(parts);
        if (all.length >= 14 && all.subarray(all.length - 4).readUInt32BE() === 0) {
          const infected = all.includes("EICAR-STANDARD-ANTIVIRUS-TEST-FILE");
          socket.end(reply ?? (infected ? "stream: Eicar-Test-Signature FOUND\0" : "stream: OK\0"));
        }
      });
    });
    return new Promise<{ port: number; close: () => void }>((resolve) =>
      server.listen(0, "127.0.0.1", () => resolve({ port: (server.address() as net.AddressInfo).port, close: () => server.close() })),
    );
  }

  it("reports clean and infected files, including large ones sent in chunks", async () => {
    const clamd = await fakeClamd();
    try {
      expect(await scanBuffer(Buffer.alloc(300_000, "a"), "127.0.0.1", clamd.port)).toEqual({ clean: true });
      const eicar = Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
      expect(await scanBuffer(eicar, "127.0.0.1", clamd.port)).toEqual({ clean: false, signature: "Eicar-Test-Signature" });
    } finally {
      clamd.close();
    }
  });

  it("fails loudly when the scanner is unreachable or replies nonsense", async () => {
    await expect(scanBuffer(Buffer.from("x"), "127.0.0.1", 1, 2000)).rejects.toThrow();
    const odd = await fakeClamd("something else\0");
    try {
      await expect(scanBuffer(Buffer.from("x"), "127.0.0.1", odd.port)).rejects.toThrow(/unexpected virus scanner reply/);
    } finally {
      odd.close();
    }
  });
});
