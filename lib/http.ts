type BoundedBodyResult =
  | { type: "body"; text: string }
  | { type: "too_large" };

export function hasJsonContentType(request: Request): boolean {
  const contentType = request.headers.get("content-type");
  return contentType
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase() === "application/json";
}

export async function readBoundedRequestBody(
  request: Request,
  maxBytes: number,
): Promise<BoundedBodyResult> {
  const reader = request.body?.getReader();
  if (!reader) {
    return { type: "body", text: "" };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        void reader.cancel("Request body exceeds the allowed size.").catch(
          (error: unknown) => {
            console.error("Could not cancel oversized request body.", error);
          },
        );
        return { type: "too_large" };
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { type: "body", text: new TextDecoder().decode(bytes) };
}
