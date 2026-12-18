import "server-only";
import { checkFetchTarget } from "@defworker/core";
import { connect } from "node:tls";
import { resolveHost } from "@/lib/net/resolve-host";

const TIMEOUT_MS = 10_000;

// Connects to an address checked as public, so a site whose DNS now points inside cannot be reached through us.
export async function readCertificate(url: string): Promise<Date | null> {
  const target = await checkFetchTarget(resolveHost, url);
  if (!target.ok) return null;
  const { hostname, port } = new URL(url);

  return new Promise((resolve) => {
    const socket = connect({ host: target.addresses[0], port: Number(port || 443), servername: hostname, rejectUnauthorized: false, timeout: TIMEOUT_MS });
    const finish = (expiresAt: Date | null) => {
      socket.destroy();
      resolve(expiresAt);
    };
    socket.once("secureConnect", () => {
      const validTo = socket.getPeerCertificate().valid_to;
      const expiresAt = validTo ? new Date(validTo) : null;
      finish(expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null);
    });
    socket.once("timeout", () => finish(null));
    socket.once("error", () => finish(null));
  });
}
