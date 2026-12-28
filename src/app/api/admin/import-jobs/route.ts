import { z } from "zod";
import { apiError, apiOk, dbErrorToResponse, readJsonBody, requireApiPermission, requireSameOrigin } from "@/lib/auth/api";
import { writeAuditLog } from "@/lib/auth/audit";

const bodySchema = z.object({
  sourceId: z.uuid(),
  jobType: z.enum(["flyers","prices","products","supermarkets","other"]),
});

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const auth = await requireApiPermission("imports.manage");
  if (!auth.ok) return auth.response;
  const parsed = bodySchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "invalid_input", "Invalid import job data.");
  const v = parsed.data;
  const { data, error } = await auth.session.supabase.from("data_import_jobs").insert({
    source_id: v.sourceId,
    job_type: v.jobType,
    status: "pending",
    triggered_by: auth.session.user.id,
  }).select().single();
  if (error) return dbErrorToResponse(error);
  await writeAuditLog({ actorUserId: auth.session.user.id, action: "admin.import_job_created", tableName: "data_import_jobs", recordPk: data.id, newData: data });
  return apiOk({ item: data }, 201);
}