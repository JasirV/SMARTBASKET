import { z } from "zod";
import { connection } from "next/server";
import { apiError, apiOk } from "@/lib/auth/api";
import { loadPublicBranchMap } from "@/features/indoor/data/store-directory";

const uuidSchema = z.uuid();

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ branchId: string }> },
) => {
  await connection();
  const { branchId } = await params;
  if (!uuidSchema.safeParse(branchId).success) {
    return apiError(400, "invalid_input", "Invalid branch id.");
  }

  const { branch, map, demo } = await loadPublicBranchMap(branchId);
  if (!branch) {
    return apiError(404, "not_found", "Branch not found.");
  }
  return apiOk({ branch, map, demo });
};
