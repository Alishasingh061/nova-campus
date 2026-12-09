import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import type { Database } from "./database";

const ALLOWED_ATTACHMENT_MIMES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export type SavedComplaintAttachment = {
  mime: string;
  path: string;
};

export async function saveComplaintAttachment(
  database: Database,
  dataUrl: string,
): Promise<SavedComplaintAttachment | null> {
  const match = dataUrl.match(
    /^data:(image\/png|image\/jpeg|image\/webp|application\/pdf);base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) {
    return null;
  }

  const mime = match[1];
  const extension = ALLOWED_ATTACHMENT_MIMES[mime];
  if (!extension) {
    return null;
  }

  const bytes = Buffer.from(match[2], "base64");
  if (bytes.byteLength === 0 || bytes.byteLength > 1024 * 1024) {
    return null;
  }

  const fileName = `${randomUUID()}.${extension}`;
  if (database.dialect === "postgres") {
    const blob = await put(`complaints/${fileName}`, bytes, {
      access: "private",
      addRandomSuffix: false,
      contentType: mime,
    });
    return { mime, path: blob.pathname };
  }

  const uploadsDirectory = path.resolve(process.cwd(), "data", "uploads");
  await mkdir(uploadsDirectory, { recursive: true });
  await writeFile(path.join(uploadsDirectory, fileName), bytes, { flag: "wx" });
  return { mime, path: fileName };
}

export async function deleteComplaintAttachment(
  database: Database,
  attachmentPath: string,
): Promise<void> {
  if (database.dialect === "postgres") {
    await del(attachmentPath);
    return;
  }

  const safeFileName = path.basename(attachmentPath);
  if (safeFileName !== attachmentPath) {
    throw new Error("Stored local complaint attachment path is invalid.");
  }
  await rm(path.resolve(process.cwd(), "data", "uploads", safeFileName), {
    force: true,
  });
}

export async function getPrivateComplaintAttachment(
  attachmentPath: string,
): Promise<ReadableStream<Uint8Array> | null> {
  const blob = await get(attachmentPath, { access: "private" });
  if (!blob || blob.statusCode !== 200) {
    return null;
  }
  return blob.stream;
}
