/**
 * apiClient is the one module whose tests mock `fetch`, because it is the boundary itself.
 * Every other test mocks `@/lib/apiClient` instead (FE-16).
 */
import { apiClient } from "@/lib/apiClient";
import { TOKEN_COOKIE } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { anHourAgo, clearCookies, fakeJwt, inOneHour } from "../helpers/jwt";

const BASE = "https://api.example.test";

function reply(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  };
}

const fetchMock = jest.fn();

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_BASE_URL = `${BASE}/`;
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  clearCookies();
});

afterAll(() => {
  delete process.env.NEXT_PUBLIC_API_BASE_URL;
});

describe("apiClient", () => {
  it("returns the data field of the envelope", async () => {
    fetchMock.mockResolvedValue(reply(200, { data: { id: "b1", name: "Website" } }));

    await expect(apiClient("/api/boards/b1")).resolves.toEqual({ id: "b1", name: "Website" });
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/api/boards/b1`, expect.objectContaining({ method: "GET" }));
  });

  it("sends the cookie token as a Bearer header and the body as JSON", async () => {
    const token = fakeJwt(inOneHour());
    document.cookie = `${TOKEN_COOKIE}=${token}; Path=/`;
    fetchMock.mockResolvedValue(reply(201, { data: { id: "c1" } }));

    await apiClient("/api/cards", { method: "POST", body: { title: "Fix login" } });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe(`Bearer ${token}`);
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ title: "Fix login" }));
  });

  it("sends no token when the cookie token has expired", async () => {
    document.cookie = `${TOKEN_COOKIE}=${fakeJwt(anHourAgo())}; Path=/`;
    fetchMock.mockResolvedValue(reply(200, { data: [] }));

    await apiClient("/api/boards");

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it("uses an explicit token over the cookie, and null sends none", async () => {
    document.cookie = `${TOKEN_COOKIE}=${fakeJwt(inOneHour())}; Path=/`;
    fetchMock.mockResolvedValue(reply(200, { data: null }));

    await apiClient("/api/boards", { token: "explicit" });
    await apiClient("/api/boards", { token: null });

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer explicit");
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBeUndefined();
  });

  it("throws ApiError with the server's message, status, and field details", async () => {
    fetchMock.mockResolvedValue(
      reply(400, { error: "Validation failed", details: { email: ["Not a valid email address."] } }),
    );

    const error = await apiClient("/api/auth/register", { method: "POST", body: {} }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      statusCode: 400,
      message: "Validation failed",
      details: { email: ["Not a valid email address."] },
    });
  });

  it("falls back to a generic message when the error body isn't JSON", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, text: async () => "<html>Bad gateway</html>" });

    await expect(apiClient("/api/boards")).rejects.toMatchObject({ statusCode: 502, message: "Request failed (502)" });
  });

  it("turns a network failure into ApiError with status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(apiClient("/api/boards")).rejects.toMatchObject({ statusCode: 0, message: "Network error" });
  });

  it("rethrows an abort so callers can ignore it", async () => {
    fetchMock.mockRejectedValue(new DOMException("Aborted", "AbortError"));

    await expect(apiClient("/api/search?q=a")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("rejects a 2xx response without the data envelope", async () => {
    fetchMock.mockResolvedValue(reply(200, { boards: [] }));

    await expect(apiClient("/api/boards")).rejects.toMatchObject({
      message: "The server sent an unexpected response",
    });
  });

  it("fails clearly when the base URL isn't configured", async () => {
    delete process.env.NEXT_PUBLIC_API_BASE_URL;

    await expect(apiClient("/api/boards")).rejects.toMatchObject({
      statusCode: 0,
      message: "NEXT_PUBLIC_API_BASE_URL is not set",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
