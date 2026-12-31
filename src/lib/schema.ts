import { z } from "zod";
import { SCREENS } from "./types";

export const LIMITS = {
  title: 150,
  name: 120,
  detail: 500,
  candidates: 100,
  criteria: 20,
  maxScore: 1000,
  voters: 2000,
  /** ຕົວອັກສອນ base64 (≈ 300 KB). ຮູບຖືກຫຍໍ້ໃນ browser ກ່ອນ ຈຶ່ງປົກກະຕິນ້ອຍກວ່ານີ້ຫຼາຍ */
  imageBase64: 400_000,
} as const;

/** ບໍ່ມີ 0 O 1 I L */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 8;
const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "");
}
export function isCodeShape(code: string): boolean {
  return CODE_RE.test(code);
}

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
export function isId(value: string): boolean {
  return ID_RE.test(value);
}
const id = z.string().regex(ID_RE);

const name = z.string().trim().min(1, "ກະລຸນາໃສ່ຊື່").max(LIMITS.name, `ຊື່ຍາວເກີນ ${LIMITS.name} ຕົວ`);

export const settingsSchema = z.strictObject({
  title: z.string().trim().min(1, "ກະລຸນາໃສ່ຊື່ງານ").max(LIMITS.title, `ຊື່ງານຍາວເກີນ ${LIMITS.title} ຕົວ`),
  access: z.enum(["list", "open"]),
  useScore: z.boolean(),
  useVote: z.boolean(),
  // ບໍ່ໃຊ້ .default(): partial() ຈະຕື່ມຄ່າ "" ໃສ່ທຸກ PATCH ແລ້ວລຶບຫົວຂໍ້ເກົ່າ
  voteTitle: z.string().trim().max(LIMITS.title, `ຫົວຂໍ້ໂຫວດຍາວເກີນ ${LIMITS.title} ຕົວ`).optional(),
  maxPicks: z
    .number("ຈຳນວນທີ່ໂຫວດໄດ້ບໍ່ຖືກຕ້ອງ")
    .int("ຈຳນວນທີ່ໂຫວດໄດ້ຕ້ອງເປັນຈຳນວນເຕັມ")
    .min(1, "ຈຳນວນທີ່ໂຫວດໄດ້ຕ້ອງຢ່າງໜ້ອຍ 1")
    .max(LIMITS.candidates, `ຈຳນວນທີ່ໂຫວດໄດ້ສູງສຸດ ${LIMITS.candidates}`),
  allowEdit: z.boolean(),
  showResults: z.boolean(),
  candidates: z
    .array(
      z.strictObject({
        id: id.optional(),
        name,
        detail: z.string().trim().max(LIMITS.detail, `ລາຍລະອຽດຍາວເກີນ ${LIMITS.detail} ຕົວ`).default(""),
        image: z.union([z.literal(""), id]).default(""),
      }),
    )
    .max(LIMITS.candidates, `ຜູ້ເຂົ້າແຂ່ງສູງສຸດ ${LIMITS.candidates}`),
  criteria: z
    .array(
      z.strictObject({
        id: id.optional(),
        name,
        max: z
          .number("ຄະແນນເຕັມບໍ່ຖືກຕ້ອງ")
          .int("ຄະແນນເຕັມຕ້ອງເປັນຈຳນວນເຕັມ")
          .min(1, "ຄະແນນເຕັມຕ້ອງຢູ່ລະຫວ່າງ 1–1000")
          .max(LIMITS.maxScore, "ຄະແນນເຕັມຕ້ອງຢູ່ລະຫວ່າງ 1–1000"),
      }),
    )
    .max(LIMITS.criteria, `ເກນຄະແນນສູງສຸດ ${LIMITS.criteria}`),
});
export type SettingsInput = z.input<typeof settingsSchema>;
export type SettingsParsed = z.output<typeof settingsSchema>;

export const settingsPatchSchema = settingsSchema.partial();
export const statusSchema = z.strictObject({ status: z.enum(["open", "closed"]) });
export const screenSchema = z.strictObject({ screen: z.enum(SCREENS) });
export const votersSchema = z.strictObject({
  names: z.array(name).min(1, "ກະລຸນາໃສ່ຢ່າງໜ້ອຍ 1 ຊື່").max(LIMITS.voters, `ສູງສຸດ ${LIMITS.voters} ຄົນ`),
});
export const imageSchema = z.strictObject({
  data: z.string().min(1).max(LIMITS.imageBase64, "ຮູບໃຫຍ່ເກີນໄປ"),
});
export const codeSchema = z.strictObject({ code: z.string().max(40) });
export const ballotSchema = z.strictObject({
  scores: z.record(z.string(), z.record(z.string(), z.number())).default({}),
  picks: z.array(z.string()).max(LIMITS.candidates).default([]),
});
export type BallotInput = z.output<typeof ballotSchema>;
