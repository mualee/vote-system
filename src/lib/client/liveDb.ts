import { connectDatabaseEmulator, getDatabase, type Database } from "firebase/database";
import { firebaseApp, emulatorEnabled } from "./firebase";

let db: Database | undefined;

/** ໃຊ້ສະເພາະ /live. ໜ້າອື່ນຫ້າມ import ໄຟລ໌ນີ້ ເພາະຈະເປີດ RTDB connection */
export function liveDb(): Database {
  if (!db) {
    db = getDatabase(firebaseApp("live"));
    if (emulatorEnabled) connectDatabaseEmulator(db, "127.0.0.1", 9000);
  }
  return db;
}
