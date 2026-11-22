import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api/handler";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import { uuidSchema } from "@/lib/validation/assistants";
import { createFileSource } from "@/server/services/knowledge";

type Params = { assistantId: string };

// leave room for multipart framing around the file itself
const MAX_BODY = LIMITS.file.maxBytes + 256 * 1024;

export const POST = apiRoute<Params>(async ({ req, ctx, params }) => {
  const assistantId = uuidSchema.parse(params.assistantId);

  // refuse oversized bodies before reading them into memory
  const declared = Number(req.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) {
    throw new AppError("bad_request", "Upload requests must declare their size.");
  }
  if (declared > MAX_BODY) {
    throw new AppError(
      "bad_request",
      `That file is too large. The limit is ${LIMITS.file.maxBytes / (1024 * 1024)} MB.`,
    );
  }
  if (
    !(req.headers.get("content-type") ?? "")
      .toLowerCase()
      .startsWith("multipart/form-data")
  ) {
    throw new AppError("bad_request", "Send the file as multipart/form-data.");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new AppError("bad_request", "We couldn't read that upload.");
  }
  const file = form.get("file");
  if (!(file instanceof File))
    throw new AppError("bad_request", "Choose a file to upload.");

  const source = await createFileSource(ctx, assistantId, file);
  return NextResponse.json({ data: source }, { status: 201 });
});
