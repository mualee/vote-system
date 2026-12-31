/** ອ່ານລາຍຊື່ຈາກໄຟລ໌ Excel (.xlsx), CSV ຫຼື TXT */
export interface ListRow {
  name: string;
  detail: string;
}

export const LIST_ACCEPT = ".xlsx,.csv,.tsv,.txt";
const MAX_BYTES = 5 * 1024 * 1024;

const NAME_HEADER = /^(ຊື່|ລາຍຊື່|ຊື່ ?(ແລະ|ຜູ້|ທີມ|ກຸ່ມ|ນາມ|ເຕັມ).*|ລາຍຊື່ຜູ້.*|ຜູ້ເຂົ້າແຂ່ງ|ທີມ|ກຸ່ມ|name|full ?name|candidate|contestant|team)$/i;
const DETAIL_HEADER = /^(ລາຍລະອຽດ.*|ໝາຍເຫດ|ຄຳອະທິບາຍ|details?|description|notes?)$/i;
const INDEX_HEADER = /^(ລ\/ດ|ລຳດັບ|ທີ|ເລກທີ|no\.?|#|id)$/i;

/** CSV ຕາມ RFC 4180: ຮອງຮັບ "" ແລະ ການຂຶ້ນແຖວໃໝ່ພາຍໃນເຄື່ອງໝາຍຄຳເວົ້າ */
export function parseDelimited(text: string): string[][] {
  const firstLine = text.slice(0, text.search(/[\r\n]|$/));
  const delimiter = ["\t", ";", ","].find((d) => firstLine.includes(d)) ?? ",";
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      rows.at(-1)!.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      rows.at(-1)!.push(cell);
      cell = "";
      rows.push([]);
    } else cell += ch;
  }
  rows.at(-1)!.push(cell);
  return rows;
}

/** ຖ້າມີຫົວຖັນໃຫ້ໃຊ້ຕາມນັ້ນ; ຖ້າບໍ່ມີ: ຖັນທຳອິດ = ຊື່, ຖັດໄປ = ລາຍລະອຽດ (ຂ້າມຖັນລຳດັບ) */
export function toListRows(table: unknown[][]): ListRow[] {
  const rows = table.map((r) => r.map((c) => String(c ?? "").trim())).filter((r) => r.some(Boolean));
  if (!rows.length) return [];
  const header = rows[0];
  let nameCol = header.findIndex((c) => NAME_HEADER.test(c));
  let detailCol = header.findIndex((c) => DETAIL_HEADER.test(c));
  // "ທີມ A" ໃນແຖວທຳອິດບໍ່ແມ່ນຫົວຖັນ: ຕ້ອງກົງທັງຄຳ ຫຼື ມີຫົວຖັນອື່ນຢືນຢັນ
  const hasHeader = nameCol >= 0 && (rows.length > 1 || detailCol >= 0);
  const body = hasHeader ? rows.slice(1) : rows;
  if (!hasHeader) {
    const numbered = rows.every((r) => /^\d+[.)]?$/.test(r[0] ?? "")) && rows.some((r) => r[1]);
    nameCol = numbered ? 1 : 0;
    detailCol = nameCol + 1;
  } else if (detailCol < 0) {
    const next = header[nameCol + 1];
    detailCol = next !== undefined && !INDEX_HEADER.test(next) ? nameCol + 1 : -1;
  }
  return body
    .map((r) => ({ name: r[nameCol] ?? "", detail: detailCol >= 0 ? (r[detailCol] ?? "") : "" }))
    .filter((r) => r.name);
}

export function decodeText(bytes: Uint8Array): string {
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new Error("ໄຟລ໌ນີ້ບໍ່ແມ່ນ UTF-8. ໃຫ້ໃຊ້ .xlsx ຫຼື ບັນທຶກເປັນ “CSV UTF-8”");
  }
}

export async function readListFile(file: File): Promise<ListRow[]> {
  if (file.size > MAX_BYTES) throw new Error("ໄຟລ໌ໃຫຍ່ເກີນ 5 MB");
  let table: unknown[][];
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    try {
      table = await readSheet(file);
    } catch {
      throw new Error("ເປີດໄຟລ໌ Excel ນີ້ບໍ່ໄດ້");
    }
  } else if (/\.(csv|tsv|txt)$/i.test(file.name)) {
    table = parseDelimited(decodeText(new Uint8Array(await file.arrayBuffer())));
  } else {
    throw new Error("ຮອງຮັບສະເພາະໄຟລ໌ .xlsx, .csv ແລະ .txt");
  }
  const rows = toListRows(table);
  if (!rows.length) throw new Error("ບໍ່ພົບລາຍຊື່ໃນໄຟລ໌");
  return rows;
}
