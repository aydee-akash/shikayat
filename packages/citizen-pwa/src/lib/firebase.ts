import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const auth = getAuth(app);

// Enable test mode on localhost — uses test phone numbers set in Firebase Console
// (Authentication → Phone → Phone numbers for testing)
if (typeof window !== "undefined" && window.location.hostname === "localhost") {
  // @ts-expect-error — Firebase internal settings
  auth.settings.appVerificationDisabledForTesting = true;
}

let confirmationResult: ConfirmationResult | null = null;

export function setupRecaptcha(buttonId: string): RecaptchaVerifier {
  const verifier = new RecaptchaVerifier(auth, buttonId, {
    size: "invisible",
    callback: () => {
      // reCAPTCHA solved
    },
  });
  return verifier;
}

export async function sendOTP(phoneNumber: string, recaptchaVerifier: RecaptchaVerifier): Promise<boolean> {
  try {
    const formattedPhone = phoneNumber.startsWith("+") ? phoneNumber : `+91${phoneNumber}`;
    confirmationResult = await signInWithPhoneNumber(auth, formattedPhone, recaptchaVerifier);
    return true;
  } catch (error) {
    console.error("Error sending OTP:", error);
    return false;
  }
}

export async function verifyOTP(otp: string): Promise<string | null> {
  if (!confirmationResult) return null;
  try {
    const result = await confirmationResult.confirm(otp);
    const idToken = await result.user.getIdToken();
    return idToken;
  } catch (error) {
    console.error("Error verifying OTP:", error);
    return null;
  }
}
