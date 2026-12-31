import "server-only";
import { randomInt } from "node:crypto";

const ID_CHARS = "23456789abcdefghjkmnpqrstuvwxyz";
/** ມີ prefix ເປັນຕົວອັກສອນສະເໝີ ເພື່ອບໍ່ໃຫ້ RTDB ແປງ key ຕົວເລກເປັນ array */
export function newId(prefix: string, length: number): string {
  let out = prefix;
  for (let i = 0; i < length; i++) out += ID_CHARS[randomInt(ID_CHARS.length)];
  return out;
}
