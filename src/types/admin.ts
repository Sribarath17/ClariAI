export interface KnowledgeItem {
  id: string;
  title: string;
  category: string;
  content: string;
  status: 'active' | 'inactive';
  createdDate: string;
  updatedDate: string;
  authorId?: string;
  authorEmail?: string;
}

export interface RegisteredUser {
  userId: string;
  name: string;
  email: string;
  photoURL?: string;
  accountCreationDate: string;
  lastLogin: string;
  accountStatus: 'active' | 'suspended';
  role: 'user' | 'admin';
}

export interface AdminProfile {
  adminId: string;
  email: string;
  name: string;
  role: 'Administrator';
  lastLogin: string;
  createdAt: string;
  status: 'active' | 'inactive';
}

export interface ActivityLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  target: string;
  timestamp: string;
  details?: string;
}

export const AUTHORIZED_ADMIN_EMAIL = 'sb9176478370@gmail.com';
export const DEVELOPER_NAME = 'Sribarath B R';
export const DEVELOPER_COLLEGE = 'K.S.R. College of Engineering';
export const DEVELOPER_YEAR = 'Second-year Information Technology student';
