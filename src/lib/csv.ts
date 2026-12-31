export type Cell = string | number;

/** Excel ຖືວ່າ cell ທີ່ຂຶ້ນຕົ້ນດ້ວຍຕົວເຫຼົ່ານີ້ເປັນສູດ (ລວມທັງແບບ full-width) */
const FORMULA = /^\s*[=+\-@\t\r＝＋－＠]/;

function cell(value: Cell): string {
  if (typeof value === "number") return String(value);
  const safe = FORMULA.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV ແບບ UTF-8 BOM + CRLF ໃຫ້ Excel ອ່ານພາສາລາວໄດ້ */
export function toCsv(rows: Cell[][]): string {
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
