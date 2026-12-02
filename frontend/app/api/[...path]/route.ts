// Proxy to the Python API. The API token stays on the server, and the browser needs no CORS.
const BACKEND = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

export const dynamic = "force-dynamic";

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (path.some((p) => p === "." || p === "..")) return new Response(null, { status: 400 });

  const headers = new Headers();
  for (const name of ["content-type", "last-event-id"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (process.env.API_TOKEN) headers.set("authorization", `Bearer ${process.env.API_TOKEN}`);

  try {
    const upstream = await fetch(
      `${BACKEND}/api/${path.map(encodeURIComponent).join("/")}${new URL(request.url).search}`,
      {
        method: request.method,
        headers,
        body: request.method === "POST" ? await request.text() : undefined,
        signal: request.signal,
        cache: "no-store",
      },
    );
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
        "cache-control": "no-cache, no-transform", // no-transform stops gzip from buffering SSE
        "x-accel-buffering": "no",
      },
    });
  } catch {
    return Response.json({ detail: "Backend is unreachable" }, { status: 502 });
  }
}

export { proxy as GET, proxy as POST };
