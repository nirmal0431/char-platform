import { NextRequest, NextResponse } from "next/server";
import { uploadMenuImageWebP } from "@/lib/adapters/media";
import { requireRole } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Attach an image file in the 'file' form field." },
        { status: 400 }
      );
    }

    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Image must be smaller than 8 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadMenuImageWebP(buffer, file.name || "dish.png");
    return NextResponse.json(uploaded, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/upload]", err);
    return NextResponse.json(
      { error: "Could not process and upload WebP image." },
      { status: 500 }
    );
  }
}
