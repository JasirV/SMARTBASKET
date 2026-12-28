import { connection } from "next/server";
import { apiOk } from "@/lib/auth/api";
import { EMIRATE_OPTIONS } from "@/lib/emirates";
import { loadPublicBranches } from "@/features/indoor/data/store-directory";

export const GET = async (request: Request) => {
  await connection();
  const url = new URL(request.url);
  const city = url.searchParams.get("city")?.trim().toLowerCase() ?? "";
  const emirate = EMIRATE_OPTIONS.find((option) => option.id === city)?.value;

  const { items, demo } = await loadPublicBranches();
  const filtered = emirate
    ? items.filter(
        (branch) => branch.emirate.toLowerCase() === emirate.toLowerCase(),
      )
    : items;

  return apiOk({ items: filtered, demo });
};
