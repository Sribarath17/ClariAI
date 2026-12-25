import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase/config';
import { getApiBase } from './apiBase';
import {
  KnowledgeItem,
  RegisteredUser,
  AdminProfile,
  ActivityLog,
  AUTHORIZED_ADMIN_EMAIL,
  DEVELOPER_NAME,
  DEVELOPER_COLLEGE,
  DEVELOPER_YEAR,
} from '../types/admin';

export const INITIAL_KNOWLEDGE_SEED: Omit<KnowledgeItem, 'id' | 'createdDate' | 'updatedDate'> = {
  title: 'About ClariAI',
  category: 'Project Information',
  content: `ClariAI was developed by ${DEVELOPER_NAME}, a ${DEVELOPER_YEAR} at ${DEVELOPER_COLLEGE}.`,
  status: 'active',
  authorEmail: AUTHORIZED_ADMIN_EMAIL,
};

/**
 * Checks whether the current user is the authorized administrator.
 * Validates against both email and Firestore record.
 */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.email) return false;

  const email = user.email.toLowerCase().trim();
  if (email !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return false;
  }

  try {
    const adminDocRef = doc(db, 'admins', user.uid);
    const snap = await getDoc(adminDocRef);
    if (snap.exists() && snap.data().role === 'Administrator') {
      return true;
    }
    // Also check email-keyed doc if needed
    const emailDocRef = doc(db, 'admins', email);
    const emailSnap = await getDoc(emailDocRef);
    if (emailSnap.exists() && emailSnap.data().role === 'Administrator') {
      return true;
    }
    return false;
  } catch (error) {
    // If the Firestore read fails we cannot verify the record role — deny
    // rather than silently granting admin. (Defense-in-depth only; the UI
    // email gate is secondary to firestore.rules and server verification.)
    console.warn('Admin role lookup failed; denying admin check:', error);
    return false;
  }
}

/**
 * Initializes or updates the Admin document in Firestore upon login
 */
export async function ensureAdminRecord(uid: string, email: string, name?: string): Promise<AdminProfile> {
  const now = new Date().toISOString();
  const adminId = uid || 'admin-' + email;

  const adminProfile: AdminProfile = {
    adminId,
    email,
    name: name || DEVELOPER_NAME,
    role: 'Administrator',
    lastLogin: now,
    createdAt: now,
    status: 'active',
  };

  try {
    const adminRef = doc(db, 'admins', adminId);
    const snap = await getDoc(adminRef);
    if (snap.exists()) {
      const existing = snap.data() as AdminProfile;
      await updateDoc(adminRef, {
        lastLogin: now,
        status: 'active',
      });
      return { ...existing, lastLogin: now };
    } else {
      await setDoc(adminRef, adminProfile);
      return adminProfile;
    }
  } catch (error) {
    console.warn('Could not write admin record directly, returning computed profile:', error);
    return adminProfile;
  }
}

/**
 * Records an immutable entry in the activity log
 */
export async function logAdminActivity(action: string, target: string, details?: string): Promise<void> {
  const user = auth.currentUser;
  const adminId = user?.uid || 'admin-system';
  const adminEmail = user?.email || AUTHORIZED_ADMIN_EMAIL;
  const logId = 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);

  const logEntry: ActivityLog = {
    id: logId,
    adminId,
    adminEmail,
    action,
    target,
    timestamp: new Date().toISOString(),
    details: details || '',
  };

  try {
    await setDoc(doc(db, 'activity_logs', logId), logEntry);
  } catch (error) {
    console.warn('Activity log write error:', error);
    // Non-blocking log persistence fallback
  }
}

/**
 * Pushes the administrator's active knowledge into the server-side grounding
 * cache. The server verifies the caller's Firebase ID token and admin email, so
 * the token is required — this is not a client-side secret.
 */
export async function syncKnowledgeToServer(
  items: KnowledgeItem[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  const user = auth.currentUser;
  if (!user) {
    return { success: false, error: 'Administrator sign-in is required to sync knowledge.' };
  }

  try {
    const idToken = await user.getIdToken();
    const response = await fetch(`${getApiBase()}/api/admin/sync-knowledge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ items }),
    });

    if (!response.ok) {
      let message = `Knowledge sync failed (HTTP ${response.status}).`;
      try {
        const body = await response.json();
        if (body?.error) message = body.error;
      } catch {
        /* keep default message */
      }
      return { success: false, error: message };
    }

    const body = await response.json().catch(() => ({}));
    return { success: true, count: typeof body?.count === 'number' ? body.count : undefined };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Knowledge sync failed.',
    };
  }
}

/**
 * Fetches all knowledge items (seeds default "About ClariAI" if none exist)
 */
export async function fetchKnowledgeItems(): Promise<KnowledgeItem[]> {
  const path = 'knowledge';
  try {
    const snap = await getDocs(collection(db, path));
    const items: KnowledgeItem[] = [];
    snap.forEach((d) => {
      items.push(d.data() as KnowledgeItem);
    });

    if (items.length === 0) {
      // Seed initial knowledge item
      const seeded = await addKnowledgeItem(INITIAL_KNOWLEDGE_SEED);
      return [seeded];
    }

    // Sort by updatedDate descending
    return items.sort((a, b) => new Date(b.updatedDate).getTime() - new Date(a.updatedDate).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Adds a new knowledge item to feed ClariAI
 */
export async function addKnowledgeItem(
  item: Omit<KnowledgeItem, 'id' | 'createdDate' | 'updatedDate'>
): Promise<KnowledgeItem> {
  const path = 'knowledge';
  const id = 'kn_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const now = new Date().toISOString();
  const newItem: KnowledgeItem = {
    ...item,
    id,
    createdDate: now,
    updatedDate: now,
    authorId: auth.currentUser?.uid || 'admin',
    authorEmail: auth.currentUser?.email || AUTHORIZED_ADMIN_EMAIL,
  };

  try {
    await setDoc(doc(db, path, id), newItem);
    await logAdminActivity('Added Knowledge Item', newItem.title, `Category: ${newItem.category}`);
    return newItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Takes total knowledge data (one or more sentences, paragraphs, or bullet points),
 * parses each sentence/fact, adds it to Firestore, and returns all created items.
 */
export async function feedTotalDataBySentence(
  rawText: string,
  category = 'Project Information'
): Promise<KnowledgeItem[]> {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Parse lines or sentences
  const rawSegments = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^[-*•\d.]+\s*/, ''))
    .filter((l) => l.length > 5);

  let sentenceList: string[] = [];
  if (rawSegments.length > 1) {
    sentenceList = rawSegments;
  } else {
    // Split single paragraph by sentence boundaries (. ! ?)
    const split = trimmed
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 5);
    sentenceList = split.length > 0 ? split : [trimmed];
  }

  const createdItems: KnowledgeItem[] = [];

  for (const sentence of sentenceList) {
    const words = sentence.split(' ');
    const autoTitle = words.slice(0, 6).join(' ') + (words.length > 6 ? '...' : '');

    const newItem = await addKnowledgeItem({
      title: autoTitle,
      category,
      content: sentence,
      status: 'active',
    });
    createdItems.push(newItem);
  }

  return createdItems;
}

/**
 * Updates an existing knowledge item
 */
export async function updateKnowledgeItem(
  id: string,
  updates: Partial<Omit<KnowledgeItem, 'id' | 'createdDate'>>
): Promise<void> {
  const path = `knowledge/${id}`;
  const now = new Date().toISOString();
  const payload = {
    ...updates,
    updatedDate: now,
  };

  try {
    await updateDoc(doc(db, 'knowledge', id), payload);
    await logAdminActivity('Updated Knowledge Item', updates.title || id, `Updated fields`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Toggles status between 'active' and 'inactive'
 */
export async function toggleKnowledgeStatus(id: string, currentStatus: 'active' | 'inactive'): Promise<void> {
  const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
  const path = `knowledge/${id}`;
  try {
    await updateDoc(doc(db, 'knowledge', id), {
      status: newStatus,
      updatedDate: new Date().toISOString(),
    });
    await logAdminActivity(
      newStatus === 'active' ? 'Enabled Knowledge' : 'Disabled Knowledge',
      id,
      `Changed status to ${newStatus}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Deletes a knowledge item
 */
export async function deleteKnowledgeItem(id: string, title?: string): Promise<void> {
  const path = `knowledge/${id}`;
  try {
    await deleteDoc(doc(db, 'knowledge', id));
    await logAdminActivity('Deleted Knowledge Item', title || id, `Item removed from project knowledge`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Fetches all registered users for admin view
 */
export async function fetchRegisteredUsers(): Promise<RegisteredUser[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, path));
    const users: RegisteredUser[] = [];
    snap.forEach((d) => {
      users.push(d.data() as RegisteredUser);
    });

    if (users.length === 0) {
      // Add administrator's own account so table is never empty
      const adminEntry: RegisteredUser = {
        userId: 'usr-admin-sribarath',
        name: DEVELOPER_NAME,
        email: AUTHORIZED_ADMIN_EMAIL,
        accountCreationDate: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        accountStatus: 'active',
        role: 'admin',
      };
      await setDoc(doc(db, 'users', adminEntry.userId), adminEntry);
      return [adminEntry];
    }

    return users.sort((a, b) => new Date(b.lastLogin).getTime() - new Date(a.lastLogin).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Updates a user's account status (active / suspended)
 */
export async function updateUserAccountStatus(userId: string, status: 'active' | 'suspended'): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      accountStatus: status,
    });
    await logAdminActivity('Updated User Status', userId, `Changed account status to ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Returns true when the given account is blocked ('suspended') in Firestore.
 * Used by the app shell to sign out and deny access to blocked accounts.
 */
export async function isUserBlocked(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() && snap.data().accountStatus === 'suspended';
  } catch (error) {
    console.warn('User block status lookup failed; defaulting to not blocked:', error);
    return false;
  }
}

/**
 * Records or updates user profile metadata upon login
 */
export async function syncUserProfile(user: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
}): Promise<void> {
  const path = `users/${user.uid}`;
  const now = new Date().toISOString();
  const isAdmin = user.email.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL.toLowerCase();

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      await updateDoc(userRef, {
        lastLogin: now,
        name: user.displayName || snap.data().name || user.email.split('@')[0],
        photoURL: user.photoURL || snap.data().photoURL || '',
      });
    } else {
      const newUser: RegisteredUser = {
        userId: user.uid,
        name: user.displayName || user.email.split('@')[0],
        email: user.email,
        photoURL: user.photoURL || '',
        accountCreationDate: now,
        lastLogin: now,
        accountStatus: 'active',
        role: isAdmin ? 'admin' : 'user',
      };
      await setDoc(userRef, newUser);
    }
  } catch (error) {
    console.warn('User profile sync skipped:', error);
  }
}

/**
 * Fetches recent activity logs
 */
export async function fetchActivityLogs(): Promise<ActivityLog[]> {
  const path = 'activity_logs';
  try {
    const snap = await getDocs(collection(db, path));
    const logs: ActivityLog[] = [];
    snap.forEach((d) => {
      logs.push(d.data() as ActivityLog);
    });

    if (logs.length === 0) {
      return [
        {
          id: 'log_init',
          adminId: 'admin-sribarath',
          adminEmail: AUTHORIZED_ADMIN_EMAIL,
          action: 'System Initialized',
          target: 'ClariAI Admin Core',
          timestamp: new Date().toISOString(),
          details: 'Secure Admin overlay configured and active.',
        },
      ];
    }

    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
