import "server-only";
import type { Database } from "firebase-admin/database";
import { ApiError } from "./errors";
import { newId } from "./ids";

/**
 * ຮູບເກັບແຍກຈາກ events ເພື່ອບໍ່ໃຫ້ໜ້າ live ແລະ ການ poll ຂອງ admin ດຶງຮູບຊ້ຳໆ.
 *   images/{imageId}        type, data (base64)
 *   imagePending/{imageId}  ເວລາ upload; ລຶບອອກເມື່ອງານບັນທຶກຮູບນັ້ນແລ້ວ
 */
const PENDING_MS = 24 * 60 * 60 * 1000;

/** ກວດຈາກ byte ແທ້, ບໍ່ເຊື່ອຊະນິດໄຟລ໌ທີ່ client ບອກ. ບໍ່ຮັບ SVG ເພາະມີ script ໄດ້ */
export function imageType(bytes: Buffer): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function saveImage(db: Database, base64: string): Promise<string> {
  const bytes = Buffer.from(base64, "base64");
  const type = imageType(bytes);
  if (!type) throw new ApiError(400, "invalid_image", "ໄຟລ໌ນີ້ບໍ່ແມ່ນຮູບ JPG, PNG ຫຼື WebP");

  const now = Date.now();
  const id = newId("i", 20);
  const update: Record<string, unknown> = {
    [`images/${id}`]: { type, data: bytes.toString("base64") },
    [`imagePending/${id}`]: now,
  };
  // ເກັບກວາດຮູບທີ່ upload ແລ້ວບໍ່ໄດ້ບັນທຶກ
  const pending = ((await db.ref("imagePending").get()).val() ?? {}) as Record<string, number>;
  for (const [old, at] of Object.entries(pending)) {
    if (at < now - PENDING_MS) {
      update[`images/${old}`] = null;
      update[`imagePending/${old}`] = null;
    }
  }
  await db.ref().update(update);
  return id;
}

export async function readImage(db: Database, id: string): Promise<{ type: string; bytes: Buffer } | null> {
  const value = (await db.ref(`images/${id}`).get()).val() as { type: string; data: string } | null;
  return value && { type: value.type, bytes: Buffer.from(value.data, "base64") };
}

const imageIds = (candidates: { image: string }[]) => new Set(candidates.map((c) => c.image).filter(Boolean));

/** ການປ່ຽນແປງ multi-path ທີ່ຕ້ອງຂຽນພ້ອມງານ: ຮັບຮູບໃໝ່, ລຶບຮູບທີ່ບໍ່ໃຊ້ແລ້ວ */
export async function imageChanges(db: Database, before: { image: string }[], after: { image: string }[]) {
  const [old, next] = [imageIds(before), imageIds(after)];
  const update: Record<string, null> = {};
  const added = [...next].filter((id) => !old.has(id));
  // ຮູບໃໝ່ຕ້ອງເປັນຮູບທີ່ຫາກໍ upload ແລະ ຍັງບໍ່ເປັນຂອງງານອື່ນ
  const found = await Promise.all(added.map(async (id) => (await db.ref(`imagePending/${id}`).get()).exists()));
  if (found.includes(false)) throw new ApiError(400, "invalid_image", "ບໍ່ພົບຮູບທີ່ upload, ກະລຸນາເລືອກຮູບໃໝ່");
  for (const id of added) update[`imagePending/${id}`] = null;
  for (const id of old) if (!next.has(id)) update[`images/${id}`] = null;
  return update;
}
