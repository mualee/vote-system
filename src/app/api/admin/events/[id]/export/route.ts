import { ballotsCsv, resultsCsv } from "@/lib/server/export";
import { adminRoute } from "@/lib/server/http";

export const runtime = "nodejs";

export const GET = adminRoute<{ id: string }>(async ({ req, db, params }) => {
  const type = req.nextUrl.searchParams.get("type") === "ballots" ? "ballots" : "results";
  const csv = await (type === "ballots" ? ballotsCsv : resultsCsv)(db, params.id);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${params.id}-${type}.csv"`,
    },
  });
});
