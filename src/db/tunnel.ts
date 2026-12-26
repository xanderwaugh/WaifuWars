import { Duplex } from "node:stream";
import type { WebSocket } from "ws";

/**
 * Reach PostgreSQL through a Cloudflare Tunnel instead of a public port.
 *
 * The database has no public address. This opens a WebSocket to a Cloudflare
 * hostname, Cloudflare Access checks the service token, and the tunnel carries
 * the bytes to PgBouncer. PostgreSQL's own TLS and login still run inside it,
 * so the host in the database URL is used only to check the certificate.
 *
 * Off unless all three variables are set:
 *   DATABASE_TUNNEL_HOST, DATABASE_TUNNEL_CLIENT_ID, DATABASE_TUNNEL_CLIENT_SECRET
 */
export interface TunnelConfig {
  host: string;
  clientId: string;
  clientSecret: string;
}

export function readTunnelConfig(
  env: Record<string, string | undefined> = process.env,
): TunnelConfig | undefined {
  const host = env.DATABASE_TUNNEL_HOST?.trim();
  const clientId = env.DATABASE_TUNNEL_CLIENT_ID?.trim();
  const clientSecret = env.DATABASE_TUNNEL_CLIENT_SECRET?.trim();
  if (!host && !clientId && !clientSecret) return undefined;
  if (!host || !clientId || !clientSecret) {
    // Never fall back to a direct connection because of a typo.
    throw new Error(
      "Set all of DATABASE_TUNNEL_HOST, DATABASE_TUNNEL_CLIENT_ID and DATABASE_TUNNEL_CLIENT_SECRET, or none of them.",
    );
  }
  return { host, clientId, clientSecret };
}

const HANDSHAKE_TIMEOUT_MS = 10_000;

/** Loaded on first use, so nothing changes for apps that do not use a tunnel. */
async function loadWebSocket() {
  // webpack replaces ws's optional native add-ons with empty stubs, which
  // crashes the first send. ws reads these when it loads.
  process.env.WS_NO_BUFFER_UTIL = "1";
  process.env.WS_NO_UTF_8_VALIDATE = "1";
  return (await import("ws")).WebSocket;
}

/** The parts of net.Socket that `pg` and `postgres` use, over a WebSocket. */
export class TunnelSocket extends Duplex {
  /** Read by postgres.js to choose the TLS server name. */
  host?: string;
  private ws?: WebSocket;

  constructor(private readonly config: TunnelConfig) {
    super();
  }

  connect(_port?: unknown, host?: string): this {
    this.host ??= host;
    this.open().catch((error: Error) => this.destroy(error));
    return this;
  }

  private async open(): Promise<void> {
    const WebSocketClient = await loadWebSocket();
    if (this.destroyed) return;
    const { host, clientId, clientSecret } = this.config;
    const url = /^wss?:\/\//.test(host) ? host : `wss://${host}`;
    const ws = new WebSocketClient(url, {
      handshakeTimeout: HANDSHAKE_TIMEOUT_MS,
      perMessageDeflate: false,
      headers: {
        "CF-Access-Client-Id": clientId,
        "CF-Access-Client-Secret": clientSecret,
      },
    });
    this.ws = ws;
    ws.on("open", () => this.emit("connect"));
    ws.on("message", (data) => {
      if (!this.push(data as Buffer)) ws.pause();
    });
    ws.on("unexpected-response", (_request, response) => {
      response.resume();
      this.destroy(
        new Error(
          `Database tunnel refused the connection (HTTP ${response.statusCode}).`,
        ),
      );
    });
    ws.on("error", (error) => this.destroy(error));
    ws.on("close", () => {
      this.push(null);
      this.destroy();
    });
  }

  override _read(): void {
    if (this.ws?.isPaused) this.ws.resume();
  }

  override _write(
    chunk: Buffer,
    _encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ): void {
    if (!this.ws || this.ws.readyState !== this.ws.OPEN) {
      callback(new Error("Database tunnel is not open."));
      return;
    }
    this.ws.send(chunk, { binary: true }, (error) => callback(error));
  }

  override _final(callback: (error?: Error | null) => void): void {
    this.ws?.close();
    callback();
  }

  override _destroy(
    error: Error | null,
    callback: (error?: Error | null) => void,
  ): void {
    this.ws?.terminate();
    // Let a TLS or login error surface before "close", or drivers report only
    // "connection terminated".
    setImmediate(callback, error);
  }

  // The WebSocket owns the TCP connection, so these have nothing to do here.
  setNoDelay(): this {
    return this;
  }
  setKeepAlive(): this {
    return this;
  }
  ref(): this {
    return this;
  }
  unref(): this {
    return this;
  }
}

/**
 * Local databases are always reached directly. Otherwise a test or script given
 * a localhost URL would run against production whenever the tunnel is on.
 */
export function isLocalDatabase(url: string): boolean {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    !/[.:]/.test(host) || // localhost, or a Docker service name
    host === "::1" ||
    /^(127|10)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

/** For `new Pool({ connectionString: url, ...pgTunnelOptions(url) })`. */
export function pgTunnelOptions(url: string, config = readTunnelConfig()) {
  if (!config || isLocalDatabase(url)) return {};
  return { stream: () => new TunnelSocket(config) as never };
}

/** For `postgres(url, { ...postgresTunnelOptions(url) })`. */
export function postgresTunnelOptions(
  url: string,
  config = readTunnelConfig(),
): Record<string, never> {
  if (!config || isLocalDatabase(url)) return {};
  // `socket` is supported by postgres.js 3 but missing from its types.
  return {
    socket: ({ host }: { host: string[] }) =>
      new Promise((resolve, reject) => {
        const socket = new TunnelSocket(config);
        socket.once("error", reject);
        socket.once("connect", () => {
          socket.off("error", reject);
          resolve(socket);
        });
        socket.connect(undefined, host[0]);
      }),
  } as unknown as Record<string, never>;
}
