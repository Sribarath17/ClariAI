import { UserProfile } from '../types/document';
import { AUTHORIZED_ADMIN_EMAIL } from '../types/admin';

/** Minimal structural shape of a verified Google user (Firebase `User` matches it). */
export interface GoogleUserInfo {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
}

/**
 * Shared post-authentication user resolution for ClariAI.
 *
 * Used by BOTH sign-in flows (popup in LoginPage and redirect restore in App)
 * so that a Google sign-in always results in the same profile shape:
 * - Verified Google user data (uid / email / name / photo) is required.
 * - If the account already completed its one-time onboarding on this browser,
 *   the stored profile wins (never overwrite personalized settings).
 * - Fresh accounts get a minimal profile (profileCompleted: false) that the
 *   existing onboarding step finalizes.
 *
 * Note: this deliberately mirrors the Firestore `users/{uid}` sync performed by
 * adminService.syncUserProfile; profile syncing is a soft-fail there and never
 * blocks sign-in.
 */
export function buildStoredUserProfile(fbUser: GoogleUserInfo): UserProfile {
  const email = fbUser.email || '';
  const uid = fbUser.uid;
  const googleName = fbUser.displayName || (email ? email.split('@')[0] : 'User');
  const photoURL = fbUser.photoURL || '';
  const isAdminEmail = email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL;

  // Existing completed profile takes precedence — never reset personalization.
  try {
    const storedProfileRaw = localStorage.getItem('clari_ai_profile_' + email);
    if (storedProfileRaw) {
      const parsed = JSON.parse(storedProfileRaw);
      if (parsed && parsed.profileCompleted) {
        return {
          uid: parsed.uid || uid,
          email,
          displayName: parsed.displayName || googleName,
          photoURL: parsed.photoURL || photoURL,
          preferredLanguage: parsed.preferredLanguage || 'English',
          primaryGoal: parsed.primaryGoal || 'Loans & Mortgages',
          role: parsed.role || (isAdminEmail ? 'Administrator' : 'Individual / Borrower'),
          profileCompleted: true,
          createdAt: parsed.createdAt || new Date().toISOString(),
        };
      }
    }
  } catch {
    // Corrupt stored profile falls through to a fresh one-time setup.
  }

  // New account → onboarding step will collect preferences exactly once.
  const cleanName =
    googleName ||
    (email ? email.split('@')[0].charAt(0).toUpperCase() + email.split('@')[0].slice(1) : 'User');

  return {
    uid,
    email,
    displayName: cleanName,
    photoURL,
    preferredLanguage: 'English',
    primaryGoal: 'Loans & Mortgages',
    role: isAdminEmail ? 'Administrator' : 'Individual / Borrower',
    profileCompleted: false,
    createdAt: new Date().toISOString(),
  };
}
