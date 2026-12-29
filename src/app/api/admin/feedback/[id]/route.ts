import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/db";
import { requireRole } from "@/lib/auth";

const patchFeedbackSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved"]).optional(),
  manager_notes: z.string().trim().max(1000).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireRole(["admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const parsed = patchFeedbackSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feedback update." }, { status: 400 });
  }

  const nextStatus = parsed.data.status;
  const resolvedAtExpr =
    nextStatus === "resolved"
      ? "COALESCE(resolved_at, NOW())"
      : nextStatus
        ? "NULL"
        : "resolved_at";

  const res = await query(
    `UPDATE private_feedback
     SET status = COALESCE($2, status),
         manager_notes = COALESCE($3, manager_notes),
         resolved_at = ${resolvedAtExpr}
     WHERE id = $1
     RETURNING *`,
    [id, nextStatus ?? null, parsed.data.manager_notes ?? null]
  );

  if (!res.rows[0]) {
    return NextResponse.json({ error: "Feedback ticket not found." }, { status: 404 });
  }
  return NextResponse.json({ feedback: res.rows[0] });
}
