import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

// Vercel ໂຫຼດ function ໂດຍບໍ່ຮອງຮັບ require() ຂອງ ES module.
// jwks-rsa 4 ໃຊ້ jose 6 (ESM ຢ່າງດຽວ) ຈຶ່ງລົ້ມເປັນ 500 ຫວ່າງ: ລັອກ jwks-rsa 3 ໄວ້ໃນ package.json "overrides"
it("firebase-admin loads without require(esm), as on Vercel", () => {
  const script = `for (const m of ["app", "auth", "database"]) require("firebase-admin/" + m)`;
  const { status, stderr } = spawnSync(process.execPath, ["--no-experimental-require-module", "-e", script], { encoding: "utf8" });
  expect(stderr).not.toContain("ERR_REQUIRE_ESM");
  expect(status).toBe(0);
});
