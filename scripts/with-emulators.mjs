// ເປີດ Firebase Emulator (Auth + RTDB) ແລ້ວແລ່ນຄຳສັ່ງທີ່ໃຫ້ມາ, ຈົບແລ້ວປິດໃຫ້ເອງ.
// ເອີ້ນ RTDB emulator (.jar) ໂດຍກົງ ເພາະ `firebase emulators:start` ບັງຄັບ Java 21+
// ແຕ່ຕົວ emulator ເອງໃຊ້ໄດ້ຕັ້ງແຕ່ Java 8.
import { execSync, spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { connect } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";

const DB_PORT = 9000;
const AUTH_PORT = 9099;
const PROJECT = "demo-vote";
const NAMESPACE = `${PROJECT}-default-rtdb`;
const ADMIN = { uid: "emulator-admin", email: "admin@example.test", password: "emulator-only" };

const env = {
  ...process.env,
  FIREBASE_DATABASE_EMULATOR_HOST: `127.0.0.1:${DB_PORT}`,
  FIREBASE_AUTH_EMULATOR_HOST: `127.0.0.1:${AUTH_PORT}`,
  NEXT_PUBLIC_USE_EMULATOR: "true",
  NEXT_PUBLIC_FIREBASE_API_KEY: "emulator",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "localhost",
  NEXT_PUBLIC_FIREBASE_DATABASE_URL: `http://127.0.0.1:${DB_PORT}?ns=${NAMESPACE}`,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT,
  NEXT_PUBLIC_FIREBASE_APP_ID: "emulator",
  ADMIN_UIDS: ADMIN.uid,
  SESSION_SECRET: "emulator-only-secret-emulator-only-secret",
};

const children = [];
function start(command, options = {}) {
  const child = spawn(command, { shell: true, stdio: "ignore", env, detached: process.platform !== "win32", ...options });
  children.push(child);
  return child;
}
function stopAll() {
  for (const child of children.splice(0)) {
    if (child.exitCode !== null) continue;
    try {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(-child.pid, "SIGTERM");
    } catch {}
  }
}

const isUp = (port) =>
  new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => (socket.destroy(), resolve(true)));
    socket.once("error", () => resolve(false));
  });
async function waitFor(port, name) {
  for (let i = 0; i < 240; i++) {
    if (await isUp(port)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${name} ບໍ່ເປີດພາຍໃນ 60 ວິນາທີ`);
}

function databaseJar() {
  const dir = process.env.FIREBASE_EMULATORS_PATH ?? join(homedir(), ".cache", "firebase", "emulators");
  const find = () =>
    existsSync(dir) ? readdirSync(dir).filter((f) => /^firebase-database-emulator-.*\.jar$/.test(f)).sort().at(-1) : undefined;
  if (!find()) execSync("firebase setup:emulators:database", { stdio: "inherit" });
  const jar = find();
  if (!jar) throw new Error("ບໍ່ພົບ Realtime Database emulator");
  return join(dir, jar);
}

async function main() {
  for (const port of [DB_PORT, AUTH_PORT]) {
    if (await isUp(port)) throw new Error(`port ${port} ຖືກໃຊ້ຢູ່ແລ້ວ. ປິດ emulator ໂຕເກົ່າກ່ອນ.`);
  }
  start(`java -jar "${databaseJar()}" --host 127.0.0.1 --port ${DB_PORT}`);
  start(`firebase emulators:start --only auth --project ${PROJECT}`);
  await Promise.all([waitFor(DB_PORT, "RTDB emulator"), waitFor(AUTH_PORT, "Auth emulator")]);

  const rules = await fetch(`http://127.0.0.1:${DB_PORT}/.settings/rules.json?ns=${NAMESPACE}`, {
    method: "PUT",
    headers: { Authorization: "Bearer owner" },
    body: readFileSync("database.rules.json"),
  });
  if (!rules.ok) throw new Error(`ໂຫຼດ rules ບໍ່ໄດ້: ${await rules.text()}`);

  Object.assign(process.env, env);
  const { initializeApp } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  await getAuth(initializeApp({ projectId: PROJECT })).createUser(ADMIN);
  console.log(`Emulator ພ້ອມ. admin: ${ADMIN.email} / ${ADMIN.password}`);

  const command = process.argv.slice(2).join(" ");
  const child = start(command, { stdio: "inherit" });
  return new Promise((resolve) => child.once("exit", (code) => resolve(code ?? 1)));
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (stopAll(), process.exit(130)));
let code = 1;
try {
  code = await main();
} catch (e) {
  console.error(e.message);
}
stopAll();
process.exit(code);
