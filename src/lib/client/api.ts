export class RequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const NETWORK = "ເຊື່ອມຕໍ່ບໍ່ໄດ້, ກະລຸນາກວດອິນເຕີເນັດ ແລ້ວລອງໃໝ່";

export interface ApiOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
}

export async function apiRaw(path: string, { method = "GET", body, token }: ApiOptions = {}): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new RequestError("network", NETWORK);
  }
  if (!res.ok) {
    const error = (await res.json().catch(() => null))?.error;
    throw new RequestError(error?.code ?? "internal", error?.message ?? "ລະບົບຂັດຂ້ອງ, ກະລຸນາລອງໃໝ່");
  }
  return res;
}

export async function api<T = { ok: true }>(path: string, options?: ApiOptions): Promise<T> {
  const res = await apiRaw(path, options);
  try {
    return (await res.json()) as T;
  } catch {
    throw new RequestError("network", NETWORK);
  }
}

export function errorMessage(e: unknown): string {
  return e instanceof RequestError ? e.message : "ເກີດຂໍ້ຜິດພາດ, ກະລຸນາລອງໃໝ່";
}
