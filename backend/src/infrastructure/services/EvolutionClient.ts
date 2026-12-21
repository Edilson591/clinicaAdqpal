import axios, { type AxiosRequestConfig } from "axios";
import type { EvolutionConfig } from "../../config/evolution";

export type EvolutionConnectionState = "open" | "connecting" | "close" | "unknown";

export interface EvolutionInstance {
  instanceName: string;
  connectionStatus?: string;
  ownerJid?: string;
  number?: string;
}

export interface EvolutionConnectResult {
  state: EvolutionConnectionState;
  qrCode: string | null;
}

export type EvolutionClientErrorKind =
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "UNAVAILABLE"
  | "INVALID_RESPONSE";

export class EvolutionClientError extends Error {
  constructor(public readonly kind: EvolutionClientErrorKind) {
    super("Falha na comunicação com a Evolution API.");
    this.name = "EvolutionClientError";
  }
}

export class EvolutionClient {
  private readonly encodedInstance: string;

  constructor(private readonly config: EvolutionConfig) {
    this.encodedInstance = encodeURIComponent(config.instance);
  }

  async fetchInstance(): Promise<EvolutionInstance | null> {
    const data = await this.request<unknown>({
      method: "GET",
      url: "/instance/fetchInstances",
      params: { instanceName: this.config.instance },
    });
    if (!Array.isArray(data)) throw new EvolutionClientError("INVALID_RESPONSE");

    const match = data.find((value) => readInstanceName(value) === this.config.instance);
    if (!match) return null;
    return parseInstance(match);
  }

  async getConnectionState(): Promise<EvolutionConnectionState> {
    const data = await this.request<unknown>({
      method: "GET",
      url: `/instance/connectionState/${this.encodedInstance}`,
    });
    const state = readNestedString(data, "instance", "state");
    if (state === undefined) throw new EvolutionClientError("INVALID_RESPONSE");
    return normalizeProviderState(state);
  }

  async connect(): Promise<EvolutionConnectResult> {
    const data = await this.request<unknown>({
      method: "GET",
      url: `/instance/connect/${this.encodedInstance}`,
    });
    const state = normalizeProviderState(
      readNestedString(data, "instance", "state") ??
        readNestedString(data, "instance", "status") ??
        readString(data, "status"),
    );
    const qrCode = extractQrCode(data);
    if (state === "unknown" && !qrCode) throw new EvolutionClientError("INVALID_RESPONSE");
    return { state, qrCode };
  }

  async logout(): Promise<void> {
    const data = await this.request<unknown>({
      method: "DELETE",
      url: `/instance/logout/${this.encodedInstance}`,
    });
    if (!isRecord(data) || data.error === true) throw new EvolutionClientError("INVALID_RESPONSE");
  }

  async sendText(number: string, text: string): Promise<void> {
    await this.request<unknown>({
      method: "POST",
      url: `/message/sendText/${this.encodedInstance}`,
      data: { number, text, delay: 1200, linkPreview: false },
    });
  }

  private async request<T>(request: AxiosRequestConfig): Promise<T> {
    try {
      const response = await axios.request<T>({
        ...request,
        baseURL: this.config.apiUrl,
        headers: {
          apikey: this.config.apiKey,
          "Content-Type": "application/json",
          "skip-browser-warning": "true",
        },
        timeout: 15_000,
      });
      if (isProviderError(response.data)) throw new EvolutionClientError("INVALID_RESPONSE");
      return response.data;
    } catch (error) {
      const status = isRecord(error) && isRecord(error.response) ? error.response.status : undefined;
      const kind = error instanceof EvolutionClientError
        ? error.kind
        : status === 401 || status === 403 ? "UNAUTHORIZED"
          : status === 404 ? "NOT_FOUND" : "UNAVAILABLE";
      const safeCodes = ["ECONNABORTED", "ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "ETIMEDOUT", "EAI_AGAIN", "ERR_TLS_CERT_ALTNAME_INVALID", "CERT_HAS_EXPIRED", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"];
      const code = isRecord(error) && typeof error.code === "string" && safeCodes.includes(error.code)
        ? error.code : undefined;
      console.error("[Evolution] Falha na requisição", {
        operation: operationName(request.url),
        kind,
        ...(typeof status === "number" ? { httpStatus: status } : {}),
        ...(code ? { code } : {}),
      });
      throw new EvolutionClientError(kind);
    }
  }
}

function operationName(url: string | undefined): string {
  if (url === "/instance/fetchInstances") return "fetchInstances";
  if (url?.startsWith("/instance/connectionState/")) return "connectionState";
  if (url?.startsWith("/instance/connect/")) return "connect";
  if (url?.startsWith("/instance/logout/")) return "logout";
  if (url?.startsWith("/message/sendText/")) return "sendText";
  return "unknown";
}

function parseInstance(value: unknown): EvolutionInstance {
  const instanceName = readInstanceName(value);
  if (!instanceName) throw new EvolutionClientError("INVALID_RESPONSE");
  const instance = isRecord(value) && isRecord(value.instance) ? value.instance : value;
  return {
    instanceName,
    ...(readString(instance, "connectionStatus") ? { connectionStatus: readString(instance, "connectionStatus") } : {}),
    ...(readString(instance, "ownerJid") ? { ownerJid: readString(instance, "ownerJid") } : {}),
    ...(readString(instance, "number") ? { number: readString(instance, "number") } : {}),
  };
}

function readInstanceName(value: unknown): string | undefined {
  return readString(value, "instanceName") ?? readNestedString(value, "instance", "instanceName") ?? readString(value, "name");
}

function normalizeProviderState(value: string | undefined): EvolutionConnectionState {
  const state = value?.toLowerCase();
  if (state === "open" || state === "connected") return "open";
  if (state === "connecting") return "connecting";
  if (state === "close" || state === "closed" || state === "disconnected") return "close";
  return "unknown";
}

function extractQrCode(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const qrcode = isRecord(value.qrcode) ? value.qrcode : value;
  const candidate = readString(qrcode, "base64") ?? readString(qrcode, "code");
  if (!candidate || candidate.length > 1_000_000) return null;
  if (candidate.startsWith("data:image/") || /^[A-Za-z0-9+/=_-]{20,}$/.test(candidate)) return candidate;
  return null;
}

function isProviderError(value: unknown): boolean {
  return isRecord(value) && (value.error === true || (typeof value.status === "number" && value.status >= 400));
}

function readNestedString(value: unknown, parent: string, key: string): string | undefined {
  return isRecord(value) && isRecord(value[parent]) ? readString(value[parent], key) : undefined;
}

function readString(value: unknown, key: string): string | undefined {
  return isRecord(value) && typeof value[key] === "string" ? value[key] : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
