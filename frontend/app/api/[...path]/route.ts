import { type NextRequest } from "next/server";

import { buildBackendUrl, createForwardInit, forwardResponse } from "@/lib/backend";

async function proxy(request: NextRequest, segments: string[]) {
  const url = buildBackendUrl(`/${segments.join("/")}`, request.nextUrl.searchParams);
  const init = await createForwardInit(request);
  const backendResponse = await fetch(url, init);
  return forwardResponse(backendResponse);
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}
