import { NextResponse, type NextRequest } from "next/server";

const fallbackBackendUrl = "http://localhost:8000";

export function getBackendBaseUrl() {
  return (
    process.env.BACKEND_URL ??
    process.env.NEXT_PUBLIC_BACKEND_URL ??
    fallbackBackendUrl
  ).replace(/\/$/, "");
}

export function buildBackendUrl(pathname: string, searchParams?: URLSearchParams) {
  const url = new URL(`${getBackendBaseUrl()}${pathname.startsWith("/") ? pathname : `/${pathname}`}`);
  if (searchParams) {
    url.search = searchParams.toString();
  }
  return url;
}

export async function forwardResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? "application/json";
  if (contentType.includes("application/json")) {
    const payload = await response.json();
    return NextResponse.json(payload, { status: response.status });
  }
  const text = await response.text();
  return new NextResponse(text, {
    status: response.status,
    headers: { "content-type": contentType },
  });
}

export async function createForwardInit(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("content-length");

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      headers.delete("content-type");
      init.body = await request.formData();
    } else if (contentType.includes("application/json")) {
      init.body = await request.text();
    } else {
      init.body = await request.arrayBuffer();
    }
  }

  return init;
}
