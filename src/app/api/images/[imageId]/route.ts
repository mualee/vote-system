import { ApiError } from "@/lib/server/errors";
import { route } from "@/lib/server/http";
import { readImage } from "@/lib/server/images";

export const runtime = "nodejs";

// id ສຸ່ມ 20 ຕົວ ແລະ ເນື້ອໃນບໍ່ເຄີຍປ່ຽນ: ໃຫ້ CDN ຂອງ Vercel ເກັບໄວ້ ຈຶ່ງອ່ານ database ພຽງຄັ້ງດຽວ
export const GET = route<{ imageId: string }>(async ({ db, params }) => {
  const image = await readImage(db, params.imageId);
  if (!image) throw new ApiError(404, "not_found", "ບໍ່ພົບຮູບ");
  return new Response(new Uint8Array(image.bytes), {
    headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable" },
  });
});
