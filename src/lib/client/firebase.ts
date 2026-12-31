import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth } from "firebase/auth";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
export const emulatorEnabled = process.env.NEXT_PUBLIC_USE_EMULATOR === "true";

export function firebaseApp(name: string): FirebaseApp {
  return getApps().find((a) => a.name === name) ?? initializeApp(config, name);
}

function authFor(name: string): Auth {
  const auth = getAuth(firebaseApp(name));
  if (emulatorEnabled && !auth.emulatorConfig) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return auth;
}

export const adminAuth = () => authFor("admin");

/** ໃຊ້ app ແຍກຈາກ admin ເພື່ອບໍ່ໃຫ້ການໂຫວດແບບ anonymous ໄປແທນທີ່ການ login ຂອງ admin */
export async function voterToken(): Promise<string> {
  const auth = authFor("voter");
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return user.getIdToken();
}

export function authErrorMessage(e: unknown): string {
  switch ((e as { code?: string })?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ";
    case "auth/user-disabled":
      return "ບັນຊີນີ້ຖືກປິດໃຊ້ງານ";
    case "auth/too-many-requests":
      return "ມີການລອງຫຼາຍເກີນໄປ, ກະລຸນາລໍຖ້າຈັກໜ້ອຍ ແລ້ວລອງໃໝ່";
    case "auth/network-request-failed":
      return "ເຊື່ອມຕໍ່ບໍ່ໄດ້, ກະລຸນາກວດອິນເຕີເນັດ";
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return "ຍັງບໍ່ໄດ້ເປີດວິທີເຂົ້າລະບົບນີ້ໃນ Firebase Authentication";
    default:
      return "ເຂົ້າລະບົບບໍ່ໄດ້, ກະລຸນາລອງໃໝ່";
  }
}
