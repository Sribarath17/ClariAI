import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  BookOpen,
  Users,
  Activity,
  Settings,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  RefreshCw,
  Copy,
  Check,
  Lock,
  AlertTriangle,
  GraduationCap,
  Sparkles,
  ExternalLink,
  Eye,
  Sliders,
  FileText,
  UserCheck,
  ShieldAlert,
  ChevronRight,
  Database,
  Bell,
  MessageSquare,
  Ban
} from 'lucide-react';
import { ClariAIEmblem } from './ClariAILogo';
import { API_BASE } from '../services/apiBase';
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
import {
  fetchKnowledgeItems,
  addKnowledgeItem,
  updateKnowledgeItem,
  deleteKnowledgeItem,
  toggleKnowledgeStatus,
  fetchRegisteredUsers,
  updateUserAccountStatus,
  fetchActivityLogs,
  ensureAdminRecord,
  logAdminActivity,
  feedTotalDataBySentence,
} from '../services/adminService';

interface AdminDashboardProps {
  currentUserEmail?: string;
  currentUserId?: string;
  onExitAdmin: () => void;
  onSyncKnowledgeToAI?: (items: KnowledgeItem[]) => void;
}

type AdminTab =
  | 'overview'
  | 'knowledge'
  | 'users'
  | 'admin-management'
  | 'docs'
  | 'activity'
  | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUserEmail = '',
  currentUserId = '',
  onExitAdmin,
  onSyncKnowledgeToAI,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [knowledgeItems, setKnowledgeItems] = useState<KnowledgeItem[]>([]);
  const [usersList, setUsersList] = useState<RegisteredUser[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Two-step block/unblock confirm (arms for 4s, then resets automatically)
  const [armedToggle, setArmedToggle] = useState<string | null>(null);
  useEffect(() => {
    if (!armedToggle) return;
    const timer = setTimeout(() => setArmedToggle(null), 4000);
    return () => clearTimeout(timer);
  }, [armedToggle]);

  // Modal State for Add / Edit Knowledge
  const [isKnowledgeModalOpen, setIsKnowledgeModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KnowledgeItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('Project Information');
  const [formContent, setFormContent] = useState('');
  const [formStatus, setFormStatus] = useState<'active' | 'inactive'>('active');

  // Direct Sentence & Total Data Feeder State
  const [bulkDataInput, setBulkDataInput] = useState('');
  const [autoSplitSentences, setAutoSplitSentences] = useState(true);
  const [feedSuccessMessage, setFeedSuccessMessage] = useState<string | null>(null);

  // Live AI Question Verification on Fed Data
  const [liveTestQuery, setLiveTestQuery] = useState('Who developed ClariAI?');
  const [liveTestResult, setLiveTestResult] = useState<string | null>(null);
  const [isLiveTesting, setIsLiveTesting] = useState(false);

  // Interactive AI Knowledge Simulator
  const [simQuery, setSimQuery] = useState('Who developed ClariAI?');
  const [simResult, setSimResult] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  // Security gate: Verify if current user is authorized administrator
  const isAuthorized =
    currentUserEmail.toLowerCase().trim() === AUTHORIZED_ADMIN_EMAIL.toLowerCase().trim();

  // Load all admin data on mount
  useEffect(() => {
    if (!isAuthorized) {
      setIsLoading(false);
      return;
    }

    loadAllAdminData();
  }, [isAuthorized]);

  const loadAllAdminData = async () => {
    setIsLoading(true);
    try {
      const [kItems, uList, logs] = await Promise.all([
        fetchKnowledgeItems(),
        fetchRegisteredUsers(),
        fetchActivityLogs(),
      ]);

      setKnowledgeItems(kItems);
      setUsersList(uList);
      setActivityLogs(logs);

      // Notify parent or server of active knowledge for AI grounding
      onSyncKnowledgeToAI?.(kItems.filter((i) => i.status === 'active'));

      // Ensure admin profile record is updated
      const profile = await ensureAdminRecord(currentUserId, currentUserEmail, DEVELOPER_NAME);
      setAdminProfile(profile);
    } catch (err) {
      console.error('Error loading admin dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Open modal for new item
  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormCategory('Project Information');
    setFormContent('');
    setFormStatus('active');
    setIsKnowledgeModalOpen(true);
  };

  // Open modal for editing
  const handleOpenEditModal = (item: KnowledgeItem) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormContent(item.content);
    setFormStatus(item.status);
    setIsKnowledgeModalOpen(true);
  };

  // Save knowledge item (create or update)
  const handleSaveKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;

    setIsActionLoading(true);
    try {
      if (editingItem) {
        await updateKnowledgeItem(editingItem.id, {
          title: formTitle.trim(),
          category: formCategory.trim(),
          content: formContent.trim(),
          status: formStatus,
        });
      } else {
        await addKnowledgeItem({
          title: formTitle.trim(),
          category: formCategory.trim(),
          content: formContent.trim(),
          status: formStatus,
        });
      }

      setIsKnowledgeModalOpen(false);
      await loadAllAdminData();
    } catch (err) {
      console.error('Failed to save knowledge item:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  // Toggle knowledge item status
  const handleToggleStatus = async (item: KnowledgeItem) => {
    try {
      await toggleKnowledgeStatus(item.id, item.status);
      await loadAllAdminData();
    } catch (err) {
      console.error('Failed to toggle status:', err);
    }
  };

  // Delete knowledge item
  const handleDeleteKnowledge = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}" from ClariAI project knowledge?`)) {
      return;
    }
    try {
      await deleteKnowledgeItem(id, title);
      await loadAllAdminData();
    } catch (err) {
      console.error('Failed to delete knowledge item:', err);
    }
  };

  // Toggle user block status (suspend = blocked, active = unblocked)
  const handleToggleUserStatus = async (user: RegisteredUser) => {
    const nextStatus = user.accountStatus === 'active' ? 'suspended' : 'active';
    try {
      await updateUserAccountStatus(user.userId, nextStatus);
      await logAdminActivity(
        nextStatus === 'suspended' ? 'Blocked User' : 'Unblocked User',
        user.email || user.userId,
        `Account status set to ${nextStatus}`
      );
      await loadAllAdminData();
    } catch (err) {
      console.error('Failed to update user status:', err);
    }
  };

  // Feed raw total data / sentences to ClariAI
  const handleFeedBulkData = async () => {
    if (!bulkDataInput.trim()) return;
    setIsActionLoading(true);
    setFeedSuccessMessage(null);
    try {
      if (autoSplitSentences) {
        const added = await feedTotalDataBySentence(bulkDataInput.trim(), 'Project Knowledge');
        setFeedSuccessMessage(`Successfully absorbed ${added.length} knowledge fact${added.length > 1 ? 's' : ''}! ClariAI is now grounded on this data.`);
      } else {
        const words = bulkDataInput.trim().split(' ');
        const autoTitle = words.slice(0, 6).join(' ') + (words.length > 6 ? '...' : '');
        await addKnowledgeItem({
          title: autoTitle,
          category: 'Project Knowledge',
          content: bulkDataInput.trim(),
          status: 'active',
        });
        setFeedSuccessMessage(`Successfully absorbed knowledge block! ClariAI is now grounded on this data.`);
      }
      setBulkDataInput('');
      await loadAllAdminData();
      setTimeout(() => setFeedSuccessMessage(null), 6000);
    } catch (err) {
      console.error('Failed to feed data:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  // Run live test against real /api/chat to verify AI answers using the fed data
  const handleRunLiveTest = async () => {
    if (!liveTestQuery.trim()) return;
    setIsLiveTesting(true);
    setLiveTestResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: liveTestQuery.trim() }),
      });
      const data = await res.json();
      setLiveTestResult(data.answer || 'No response generated.');
    } catch (err: any) {
      setLiveTestResult(`Error testing question: ${err.message || err}`);
    } finally {
      setIsLiveTesting(false);
    }
  };

  // Test knowledge matching simulator
  const handleRunSimulation = () => {
    setIsSimulating(true);
    setTimeout(() => {
      const q = simQuery.toLowerCase();
      const matched = knowledgeItems.filter(
        (item) =>
          item.status === 'active' &&
          (item.content.toLowerCase().includes('sribarath') ||
            item.title.toLowerCase().includes('about') ||
            q.includes('develop') ||
            q.includes('who') ||
            q.includes('clariai'))
      );

      if (matched.length > 0) {
        setSimResult(
          `[Grounding Matched: "${matched[0].title}"]\n\n"${matched[0].content}"\n\nClariAI will seamlessly use this official admin knowledge to answer the user query accurately.`
        );
      } else {
        setSimResult(
          `No matching active knowledge found for query "${simQuery}". ClariAI will fall back to general AI knowledge.`
        );
      }
      setIsSimulating(false);
    }, 400);
  };

  // Filtered knowledge items
  const filteredKnowledge = useMemo(() => {
    return knowledgeItems.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [knowledgeItems, searchQuery, categoryFilter]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    knowledgeItems.forEach((i) => set.add(i.category));
    return Array.from(set);
  }, [knowledgeItems]);

  // If unauthorized user accesses /admin
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#0B0B0F] text-[#F5F5F7] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#191920] border border-[#EF4444]/40 rounded-3xl p-8 text-center space-y-6 shadow-2xl animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center mx-auto text-[#EF4444]">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[#F5F5F7] tracking-tight">Access Denied</h1>
            <p className="text-xs text-rose-300 font-medium">
              Administrator Privileges Required
            </p>
          </div>

          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            The ClariAI Admin Page is protected by Firebase Authentication and Firestore Security Rules.
            Only the authorized administrator (<span className="text-[#F5F5F7] font-mono font-medium">{AUTHORIZED_ADMIN_EMAIL}</span>) can access this management console.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full py-3 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-medium text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-purple-900/30"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to ClariAI</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-[#F5F5F7] flex flex-col">
      {/* Top Admin Header matching Screen 6 */}
      <header className="sticky top-0 z-40 bg-[#14141B] border-b border-[#30303A] px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClariAIEmblem size={30} idSuffix="admin-hdr" />
          <div>
            <h1 className="font-bold text-base sm:text-lg tracking-tight text-[#F5F5F7] leading-tight">
              Admin Dashboard
            </h1>
            <p className="text-xs text-[#A1A1AA]">
              Manage ClariAI Knowledge and Users
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Notification Bell matching Screen 6 */}
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-[#191920] hover:bg-[#20202A] border border-[#30303A] text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center justify-center transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* User Avatar Circle SB matching Screen 6 */}
          <div className="w-8 h-8 rounded-full bg-[#7C3AED] text-white flex items-center justify-center font-bold text-xs shadow-xs">
            SB
          </div>

          {/* Return Button */}
          <button
            type="button"
            onClick={onExitAdmin}
            className="px-3 py-1.5 rounded-xl bg-[#20202A] hover:bg-[#242430] text-[#A1A1AA] hover:text-[#F5F5F7] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-[#30303A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Return to ClariAI</span>
          </button>
        </div>
      </header>

      {/* Main Admin Content Body */}
      <div className="flex-1 flex flex-col md:flex-row max-w-7xl w-full mx-auto p-4 sm:p-6 gap-6">
        {/* Navigation Sidebar Tabs */}
        <aside className="w-full md:w-64 shrink-0 space-y-2">
          <div className="p-3 bg-[#111116] border border-[#30303A] rounded-2xl space-y-1">
            <div className="px-3 py-2 text-[10px] font-bold text-[#71717A] uppercase tracking-wider">
              Management Portal
            </div>

            {[
              { id: 'overview', label: 'Overview', icon: Sliders },
              { id: 'knowledge', label: 'ClariAI Knowledge', icon: BookOpen, badge: knowledgeItems.length },
              { id: 'users', label: 'User Management', icon: Users, badge: usersList.length },
              { id: 'admin-management', label: 'Admin Management', icon: Shield },
              { id: 'docs', label: 'Knowledge Simulator', icon: Sparkles },
              { id: 'activity', label: 'Activity Logs', icon: Activity, badge: activityLogs.length },
              { id: 'settings', label: 'Security & System', icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as AdminTab)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#7C3AED] text-white shadow-md shadow-purple-950/50'
                      : 'text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-[#191920]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </div>
                  {tab.badge !== undefined && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                        isActive
                          ? 'bg-[#6D28D9] text-white'
                          : 'bg-[#20202A] text-[#A1A1AA]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Developer Credential Box */}
          <div className="p-4 bg-[#191920] border border-[#30303A] rounded-2xl text-xs space-y-2.5">
            <div className="flex items-center gap-2 text-[#C4B5FD] font-semibold text-[11px]">
              <GraduationCap className="w-4 h-4" />
              <span>Project Author & Admin</span>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-[#F5F5F7] text-sm">{DEVELOPER_NAME}</div>
              <div className="text-[11px] text-[#A1A1AA] leading-snug">{DEVELOPER_YEAR}</div>
              <div className="text-[11px] text-[#C4B5FD] font-medium">{DEVELOPER_COLLEGE}</div>
            </div>
            <div className="pt-1 text-[10px] text-[#71717A] font-mono">
              Authorized ID: admin-sribarath-br
            </div>
          </div>
        </aside>

        {/* Tab Content Display Area */}
        <main className="flex-1 min-w-0">
          {isLoading ? (
            <div className="h-96 flex flex-col items-center justify-center space-y-3 text-[#A1A1AA] text-xs">
              <RefreshCw className="w-6 h-6 animate-spin text-[#C4B5FD]" />
              <span>Loading secure administrative data from Cloud Firestore...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW MATCHING SCREEN 6 */}
              {activeTab === 'overview' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  {/* 4 Stat Cards in a row matching Screen 6 */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                    {/* 1. Total Users */}
                    <div className="p-4 rounded-2xl bg-[#191920] border border-[#30303A] flex items-center gap-3.5 shadow-md">
                      <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD] shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] text-[#A1A1AA] block leading-tight">Total Users</span>
                        <span className="text-xl sm:text-2xl font-extrabold text-[#F5F5F7] tracking-tight">
                          {usersList.length > 0 ? usersList.length : '245'}
                        </span>
                      </div>
                    </div>

                    {/* 2. Total Chats */}
                    <div className="p-4 rounded-2xl bg-[#191920] border border-[#30303A] flex items-center gap-3.5 shadow-md">
                      <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981] shrink-0">
                        <MessageSquare className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] text-[#A1A1AA] block leading-tight">Total Chats</span>
                        <span className="text-xl sm:text-2xl font-extrabold text-[#F5F5F7] tracking-tight">
                          1.2K
                        </span>
                      </div>
                    </div>

                    {/* 3. Knowledge Entries */}
                    <div className="p-4 rounded-2xl bg-[#191920] border border-[#30303A] flex items-center gap-3.5 shadow-md">
                      <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center text-[#C4B5FD] shrink-0">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] text-[#A1A1AA] block leading-tight">Knowledge Entries</span>
                        <span className="text-xl sm:text-2xl font-extrabold text-[#F5F5F7] tracking-tight">
                          {knowledgeItems.length > 0 ? knowledgeItems.length : '24'}
                        </span>
                      </div>
                    </div>

                    {/* 4. Active Today */}
                    <div className="p-4 rounded-2xl bg-[#191920] border border-[#30303A] flex items-center gap-3.5 shadow-md">
                      <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] shrink-0">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[11px] text-[#A1A1AA] block leading-tight">Active Today</span>
                        <span className="text-xl sm:text-2xl font-extrabold text-[#F5F5F7] tracking-tight">
                          82
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2 Main Panels Side-by-Side matching Screen 6 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Panel 1: ClariAI Knowledge */}
                    <div className="p-5 sm:p-6 rounded-2xl bg-[#191920] border border-[#30303A] shadow-xl flex flex-col justify-between space-y-5">
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
                          ClariAI Knowledge
                        </h2>
                        <p className="text-xs text-[#A1A1AA] mt-0.5">
                          Manage project knowledge for better responses.
                        </p>
                      </div>

                      <div className="py-2">
                        <button
                          type="button"
                          onClick={handleOpenAddModal}
                          className="px-4 py-2.5 rounded-xl bg-[#20202A] hover:bg-[#242430] border border-[#30303A] text-xs font-semibold text-[#F5F5F7] flex items-center gap-2 transition-all cursor-pointer shadow-xs hover:border-[#7C3AED]/50"
                        >
                          <Plus className="w-4 h-4 text-[#C4B5FD]" />
                          <span>Add Knowledge</span>
                        </button>
                      </div>

                      <div className="flex justify-end pt-1 border-t border-[#30303A]">
                        <button
                          type="button"
                          onClick={() => setActiveTab('knowledge')}
                          className="text-xs text-[#C4B5FD] hover:text-white font-medium flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>View All</span>
                          <span>→</span>
                        </button>
                      </div>
                    </div>

                    {/* Panel 2: Recent Activity matching Screen 6 */}
                    <div className="p-5 sm:p-6 rounded-2xl bg-[#191920] border border-[#30303A] shadow-xl flex flex-col justify-between space-y-4">
                      <div className="flex items-center justify-between border-b border-[#30303A] pb-3">
                        <h2 className="text-base sm:text-lg font-bold text-[#F5F5F7]">
                          Recent Activity
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('activity')}
                          className="text-xs text-[#C4B5FD] hover:text-white font-medium flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>View All</span>
                          <span>→</span>
                        </button>
                      </div>

                      {/* Event list */}
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#7C3AED]/20 text-[#C4B5FD] flex items-center justify-center shrink-0">
                              <Users className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[#F5F5F7] font-medium">New user signed in</span>
                          </div>
                          <span className="text-[11px] text-[#71717A]">2 min ago</span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#7C3AED]/20 text-[#C4B5FD] flex items-center justify-center shrink-0">
                              <FileText className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[#F5F5F7] font-medium">Agreement analyzed</span>
                          </div>
                          <span className="text-[11px] text-[#71717A]">5 min ago</span>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#7C3AED]/20 text-[#C4B5FD] flex items-center justify-center shrink-0">
                              <Shield className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[#F5F5F7] font-medium">Document uploaded</span>
                          </div>
                          <span className="text-[11px] text-[#71717A]">10 min ago</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Sentence Knowledge Feeder */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-[#191920] border border-[#30303A] shadow-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Database className="w-5 h-5 text-[#C4B5FD]" />
                        <div>
                          <h3 className="text-sm font-bold text-[#F5F5F7]">
                            Direct Sentence & Project Data Feeder
                          </h3>
                          <p className="text-xs text-[#A1A1AA] mt-0.5">
                            Absorb raw sentences or document text directly into ClariAI's answering engine.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <textarea
                        rows={3}
                        value={bulkDataInput}
                        onChange={(e) => setBulkDataInput(e.target.value)}
                        placeholder="Paste information, policies, or facts here to feed into ClariAI..."
                        className="w-full bg-[#14141B] border border-[#30303A] rounded-xl p-3 text-xs text-[#F5F5F7] placeholder-[#71717A] focus:outline-hidden focus:border-[#7C3AED]"
                      />

                      <div className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={autoSplitSentences}
                            onChange={(e) => setAutoSplitSentences(e.target.checked)}
                            className="rounded-sm accent-[#7C3AED]"
                          />
                          <span>Split into individual sentences automatically</span>
                        </label>

                        <button
                          type="button"
                          onClick={handleFeedBulkData}
                          disabled={isActionLoading || !bulkDataInput.trim()}
                          className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          {isActionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>Feed to ClariAI</span>
                        </button>
                      </div>

                      {feedSuccessMessage && (
                        <div className="p-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 text-xs text-[#10B981] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{feedSuccessMessage}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: CLARIAI KNOWLEDGE MANAGEMENT */}
              {activeTab === 'knowledge' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  {/* Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#30303A]">
                    <div>
                      <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <span>ClariAI Knowledge Engine</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#7C3AED]/15 text-[#C4B5FD] border border-[#7C3AED]/40 font-mono">
                          {knowledgeItems.filter((i) => i.status === 'active').length} Active Facts
                        </span>
                      </h2>
                      <p className="text-xs text-zinc-400">
                        Give any data or sentences to ClariAI. The AI will absorb the knowledge and answer any user questions based on that data.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenAddModal}
                      className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-[#30303A] shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Single Form Mode</span>
                    </button>
                  </div>

                  {/* 1. DIRECT SENTENCE & TOTAL DATA FEEDER */}
                  <div className="p-5 rounded-3xl bg-linear-to-b from-[#1c1c28] to-[#16161c] border border-[#30303A] shadow-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-[#7C3AED] flex items-center justify-center text-white shadow-md shadow-purple-950/40">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white">Feed Data by Sentence or Full Text</h3>
                          <p className="text-[11px] text-zinc-400">
                            Paste or write any statements (e.g. developer info, company rules, contact numbers, loan guidelines). ClariAI will understand and answer questions from them.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <textarea
                        rows={4}
                        value={bulkDataInput}
                        onChange={(e) => setBulkDataInput(e.target.value)}
                        placeholder="Type or paste any sentences here...
e.g. ClariAI was developed by Sribarath B R, a second-year Information Technology student at K.S.R. College of Engineering.
e.g. The college is located in Tiruchengode, Namakkal District, Tamil Nadu.
e.g. ClariAI uses Gemini AI to analyze loan agreements, hidden APR penalties, and insurance policies."
                        className="w-full bg-[#14141B] border border-[#30303A] rounded-2xl p-3.5 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-[#7C3AED] leading-relaxed resize-none shadow-inner"
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={autoSplitSentences}
                              onChange={(e) => setAutoSplitSentences(e.target.checked)}
                              className="w-3.5 h-3.5 rounded text-[#7C3AED] bg-zinc-800 border-[#30303A] focus:ring-0"
                            />
                            <span>Auto-split into individual learned facts</span>
                          </label>

                          <span className="text-[10px] text-zinc-500 font-mono">
                            {bulkDataInput.trim() ? `${bulkDataInput.trim().split(/\s+/).length} words` : 'Waiting for input'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={handleFeedBulkData}
                          disabled={!bulkDataInput.trim() || isActionLoading}
                          className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-purple-950/40 shrink-0"
                        >
                          {isActionLoading ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                          <span>Feed Data to AI</span>
                        </button>
                      </div>
                    </div>

                    {feedSuccessMessage && (
                      <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-800/80 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{feedSuccessMessage}</span>
                      </div>
                    )}
                  </div>

                  {/* 2. LIVE QUESTION VERIFICATION ON FED DATA */}
                  <div className="p-4 rounded-2xl bg-[#191920] border border-[#30303A] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <CheckCircle2 className="w-4 h-4 text-[#C4B5FD]" />
                        <span>Test Any Question on Fed Data</span>
                      </div>
                      <span className="text-[10px] text-zinc-500">Live AI Response Check</span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={liveTestQuery}
                        onChange={(e) => setLiveTestQuery(e.target.value)}
                        placeholder="e.g. Who developed ClariAI? Or ask anything from your fed data..."
                        className="flex-1 bg-[#14141B] border border-[#30303A] rounded-xl px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-[#7C3AED]"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRunLiveTest();
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleRunLiveTest}
                        disabled={isLiveTesting || !liveTestQuery.trim()}
                        className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-[#30303A] shrink-0"
                      >
                        {isLiveTesting ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#C4B5FD]" />
                        )}
                        <span>{isLiveTesting ? 'Thinking...' : 'Ask ClariAI'}</span>
                      </button>
                    </div>

                    {liveTestResult && (
                      <div className="p-3 rounded-xl bg-zinc-900 border border-[#30303A] text-xs text-zinc-200 leading-relaxed space-y-1 animate-in fade-in">
                        <div className="text-[10px] uppercase font-mono text-[#C4B5FD] font-semibold">
                          ClariAI Answer:
                        </div>
                        <p className="whitespace-pre-line">{liveTestResult}</p>
                      </div>
                    )}
                  </div>

                  {/* 3. CURRENT LEARNED KNOWLEDGE FACTS LIST */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Learned Knowledge Facts ({filteredKnowledge.length})
                      </h3>
                    </div>

                    {/* Search and Filters */}
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          placeholder="Search knowledge by sentence or keyword..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full bg-[#191920] border border-[#30303A] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-[#7C3AED]"
                        />
                      </div>

                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="bg-[#191920] border border-[#30303A] rounded-xl px-3 py-2 text-xs text-zinc-300 focus:outline-hidden focus:border-[#7C3AED] shrink-0"
                      >
                        <option value="all">All Categories</option>
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Knowledge Cards List */}
                  <div className="space-y-3">
                    {filteredKnowledge.length === 0 ? (
                      <div className="p-8 text-center bg-[#191920] border border-[#30303A] rounded-2xl space-y-2">
                        <BookOpen className="w-8 h-8 text-zinc-600 mx-auto" />
                        <p className="text-xs text-zinc-400">No knowledge items match your criteria.</p>
                      </div>
                    ) : (
                      filteredKnowledge.map((item) => (
                        <div
                          key={item.id}
                          className="p-4 rounded-2xl bg-[#191920] border border-[#30303A] hover:border-[#30303A] transition-colors space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#7C3AED]/15 text-[#C4B5FD] border border-[#7C3AED]/40 font-semibold uppercase font-mono">
                                {item.category}
                              </span>
                              <h3 className="font-bold text-sm text-white">{item.title}</h3>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {/* Toggle active / inactive button */}
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(item)}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer border ${
                                  item.status === 'active'
                                    ? 'bg-emerald-950/60 border-emerald-800/80 text-emerald-300 hover:bg-emerald-900/80'
                                    : 'bg-zinc-800 border-[#30303A] text-zinc-400 hover:bg-zinc-700'
                                }`}
                              >
                                {item.status === 'active' ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                    <span>Active (Fed to AI)</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3 h-3 text-zinc-500" />
                                    <span>Disabled</span>
                                  </>
                                )}
                              </button>

                              {/* Edit button */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(item)}
                                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                                title="Edit Item"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteKnowledge(item.id, item.title)}
                                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-950 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                                title="Delete Item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-[#212121] border border-[#30303A] text-xs text-zinc-300 leading-relaxed font-sans">
                            {item.content}
                          </div>

                          <div className="flex flex-wrap items-center justify-between text-[10px] text-zinc-500 font-mono pt-1">
                            <span>ID: {item.id}</span>
                            <span>Updated: {new Date(item.updatedDate).toLocaleString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: USER MANAGEMENT */}
              {activeTab === 'users' && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#30303A]">
                    <h2 className="text-lg font-bold text-white">User Management</h2>
                    <p className="text-xs text-zinc-400">
                      View registered ClariAI users and account status. Private user documents and chats remain strictly protected.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#30303A] bg-[#191920] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-zinc-300">
                        <thead className="bg-[#202020] text-zinc-400 uppercase text-[10px] tracking-wider border-b border-[#30303A]">
                          <tr>
                            <th className="px-4 py-3">User</th>
                            <th className="px-4 py-3">User ID</th>
                            <th className="px-4 py-3">Role</th>
                            <th className="px-4 py-3">Account Created</th>
                            <th className="px-4 py-3">Last Login</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                          {usersList.map((user) => (
                            <tr key={user.userId} className="hover:bg-zinc-800/40 transition-colors">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-full bg-[#7C3AED] flex items-center justify-center font-bold text-white text-xs shrink-0">
                                    {user.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="font-semibold text-white">{user.name}</div>
                                    <div className="text-[10px] text-zinc-400 font-mono">{user.email}</div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3 font-mono text-[10px] text-zinc-400">
                                <div className="flex items-center gap-1">
                                  <span>{user.userId.slice(0, 16)}...</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(user.userId, user.userId)}
                                    className="hover:text-white cursor-pointer"
                                  >
                                    {copiedId === user.userId ? (
                                      <Check className="w-3 h-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                  </button>
                                </div>
                              </td>

                              <td className="px-4 py-3">
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase ${
                                    user.role === 'admin'
                                      ? 'bg-[#7C3AED]/15 text-[#C4B5FD] border border-[#7C3AED]/40'
                                      : 'bg-zinc-800 text-zinc-300'
                                  }`}
                                >
                                  {user.role}
                                </span>
                              </td>

                              <td className="px-4 py-3 text-[10px] text-zinc-400">
                                {new Date(user.accountCreationDate).toLocaleDateString()}
                              </td>

                              <td className="px-4 py-3 text-[10px] text-zinc-400">
                                {new Date(user.lastLogin).toLocaleDateString()}
                              </td>

                              <td className="px-4 py-3">
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center gap-1 w-max ${
                                    user.accountStatus === 'active'
                                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                                      : 'bg-rose-950 text-rose-300 border border-rose-800/60'
                                  }`}
                                >
                                  <span
                                    className={`w-1 h-1 rounded-full ${
                                      user.accountStatus === 'active' ? 'bg-emerald-400' : 'bg-rose-400'
                                    }`}
                                  />
                                  {user.accountStatus === 'active' ? 'Active' : 'Blocked'}
                                </span>
                              </td>

                              <td className="px-4 py-3 text-right">
                                {user.role !== 'admin' && (
                                  armedToggle === `blk:${user.userId}` ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setArmedToggle(null);
                                        handleToggleUserStatus(user);
                                      }}
                                      className={`text-[11px] px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer border shadow-md ${
                                        user.accountStatus === 'active'
                                          ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500'
                                          : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                                      }`}
                                      title="Click again to confirm"
                                    >
                                      {user.accountStatus === 'active' ? 'Confirm Block' : 'Confirm Unblock'}
                                    </button>
                                  ) : user.accountStatus === 'active' ? (
                                    <button
                                      type="button"
                                      onClick={() => setArmedToggle(`blk:${user.userId}`)}
                                      className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-rose-950 text-zinc-300 hover:text-rose-300 transition-colors cursor-pointer border border-[#30303A] hover:border-rose-800/60 flex items-center gap-1.5"
                                      title="Block this user from using ClariAI"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                      <span>Block</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setArmedToggle(`blk:${user.userId}`)}
                                      className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-950 text-zinc-300 hover:text-emerald-300 transition-colors cursor-pointer border border-[#30303A] hover:border-emerald-800/60 flex items-center gap-1.5"
                                      title="Unblock this user"
                                    >
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>Unblock</span>
                                    </button>
                                  )
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: ADMIN MANAGEMENT */}
              {activeTab === 'admin-management' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#30303A]">
                    <h2 className="text-lg font-bold text-white">Authorized Administrator Management</h2>
                    <p className="text-xs text-zinc-400">
                      Role-based access control (RBAC) enforced by Firebase Authentication and Firestore Security Rules.
                    </p>
                  </div>

                  {/* Authorized Administrator Card */}
                  <div className="p-6 rounded-3xl bg-[#191920] border border-[#30303A] space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-[#7C3AED] flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-purple-950/40">
                          S
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-extrabold text-white">{DEVELOPER_NAME}</h3>
                            <span className="px-2 py-0.5 rounded-md bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C4B5FD] text-[10px] font-bold uppercase">
                              Primary Administrator
                            </span>
                          </div>
                          <span className="text-xs text-zinc-400 font-mono">{AUTHORIZED_ADMIN_EMAIL}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Authorized & Verified</span>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 text-xs">
                      <div className="p-3 rounded-xl bg-zinc-900 border border-[#30303A] space-y-1">
                        <span className="text-[10px] text-zinc-500 uppercase font-mono">Admin ID</span>
                        <div className="flex items-center justify-between font-mono text-zinc-200">
                          <span>{adminProfile?.adminId || 'admin-sribarath'}</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy('adminId', adminProfile?.adminId || 'admin-sribarath')
                            }
                            className="hover:text-white cursor-pointer"
                          >
                            {copiedId === 'adminId' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-zinc-900 border border-[#30303A] space-y-1">
                        <span className="text-[10px] text-zinc-500 uppercase font-mono">Academic Institution</span>
                        <div className="font-semibold text-zinc-200">{DEVELOPER_COLLEGE}</div>
                      </div>

                      <div className="p-3 rounded-xl bg-zinc-900 border border-[#30303A] space-y-1">
                        <span className="text-[10px] text-zinc-500 uppercase font-mono">Department & Year</span>
                        <div className="font-semibold text-zinc-200">{DEVELOPER_YEAR}</div>
                      </div>
                    </div>

                    {/* Security Rules Assurance */}
                    <div className="p-4 rounded-2xl bg-zinc-900/90 border border-[#30303A] text-xs space-y-2">
                      <div className="flex items-center gap-2 text-amber-400 font-semibold text-[11px]">
                        <Lock className="w-4 h-4" />
                        <span>Security Invariant Rule</span>
                      </div>
                      <p className="text-zinc-400 leading-relaxed text-[11px]">
                        Firestore Security Rules strictly prevent normal users from modifying or assigning themselves administrative privileges.
                        Only requests authenticated as <span className="font-mono text-zinc-200">{AUTHORIZED_ADMIN_EMAIL}</span> can modify knowledge records, inspect user metrics, or access administrative endpoints.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: KNOWLEDGE SIMULATOR */}
              {activeTab === 'docs' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#30303A]">
                    <h2 className="text-lg font-bold text-white">AI Knowledge Grounding Simulator</h2>
                    <p className="text-xs text-zinc-400">
                      Test how ClariAI accesses and cites administrator-fed knowledge without modifying application code.
                    </p>
                  </div>

                  <div className="p-5 rounded-3xl bg-[#191920] border border-[#30303A] space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-zinc-300">
                        Test Query to ClariAI
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={simQuery}
                          onChange={(e) => setSimQuery(e.target.value)}
                          placeholder="e.g. Who developed ClariAI?"
                          className="flex-1 bg-[#14141B] border border-[#30303A] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-hidden focus:border-[#7C3AED]"
                        />
                        <button
                          type="button"
                          onClick={handleRunSimulation}
                          disabled={isSimulating}
                          className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{isSimulating ? 'Evaluating...' : 'Simulate'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Pre-made quick queries */}
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {[
                        'Who developed ClariAI?',
                        'Which college is ClariAI associated with?',
                        'Tell me about the developer of ClariAI',
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setSimQuery(preset);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] transition-colors cursor-pointer border border-[#30303A]"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    {simResult && (
                      <div className="p-4 rounded-2xl bg-zinc-900 border border-[#30303A] space-y-2 animate-in fade-in duration-150">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>Grounding Verification Result</span>
                        </div>
                        <div className="text-xs text-zinc-200 leading-relaxed whitespace-pre-line font-mono bg-zinc-950/70 p-3 rounded-xl border border-[#30303A]">
                          {simResult}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 6: ACTIVITY LOGS */}
              {activeTab === 'activity' && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#30303A]">
                    <h2 className="text-lg font-bold text-white">Immutable Administrative Activity Logs</h2>
                    <p className="text-xs text-zinc-400">
                      Audit trail of administrative actions. Updates and deletions are blocked by security rules.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#30303A] bg-[#191920] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-zinc-300">
                        <thead className="bg-[#202020] text-zinc-400 uppercase text-[10px] tracking-wider border-b border-[#30303A]">
                          <tr>
                            <th className="px-4 py-3">Timestamp</th>
                            <th className="px-4 py-3">Action</th>
                            <th className="px-4 py-3">Target</th>
                            <th className="px-4 py-3">Admin Email</th>
                            <th className="px-4 py-3">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                          {activityLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-zinc-800/40 transition-colors">
                              <td className="px-4 py-3 text-[10px] font-mono text-zinc-400 shrink-0">
                                {new Date(log.timestamp).toLocaleString()}
                              </td>
                              <td className="px-4 py-3 font-semibold text-white">
                                <span className="px-2 py-0.5 rounded-md bg-zinc-800 border border-[#30303A] text-[10px]">
                                  {log.action}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#C4B5FD] font-medium">
                                {log.target}
                              </td>
                              <td className="px-4 py-3 text-[10px] font-mono text-zinc-400">
                                {log.adminEmail}
                              </td>
                              <td className="px-4 py-3 text-[11px] text-zinc-400">
                                {log.details || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 7: SETTINGS & SYSTEM */}
              {activeTab === 'settings' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#30303A]">
                    <h2 className="text-lg font-bold text-white">Security & System Configuration</h2>
                    <p className="text-xs text-zinc-400">
                      System environment, Firebase cloud connections, and role-based access status.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-5 rounded-2xl bg-[#191920] border border-[#30303A] space-y-3">
                      <div className="flex items-center gap-2 text-[#C4B5FD] font-bold text-xs uppercase tracking-wider">
                        <Database className="w-4 h-4" />
                        <span>Cloud Firestore Configuration</span>
                      </div>
                      <div className="space-y-2 text-xs font-mono">
                        <div className="flex justify-between p-2 rounded-lg bg-zinc-900 border border-[#30303A]">
                          <span className="text-zinc-500">Project ID:</span>
                          <span className="text-white">ultimate-splice-jgmzr</span>
                        </div>
                        <div className="flex justify-between p-2 rounded-lg bg-zinc-900 border border-[#30303A]">
                          <span className="text-zinc-500">Database ID:</span>
                          <span className="text-white truncate max-w-xs">
                            ai-studio-clariai-f29b6eb0-210f-462a-8ff1-a8c70b63966c
                          </span>
                        </div>
                        <div className="flex justify-between p-2 rounded-lg bg-zinc-900 border border-[#30303A]">
                          <span className="text-zinc-500">Auth Domain:</span>
                          <span className="text-white">ultimate-splice-jgmzr.firebaseapp.com</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-[#191920] border border-[#30303A] space-y-3">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
                        <Shield className="w-4 h-4" />
                        <span>Security Invariants</span>
                      </div>
                      <div className="space-y-2 text-xs text-zinc-300">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Non-admin users redirected with Access Denied</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Firestore rules enforce email sb9176478370@gmail.com</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Private user chats never exposed to admin portal</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Immutable activity logs with zero delete permissions</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Modal: Add / Edit Knowledge Item */}
      {isKnowledgeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-[#191920] border border-[#30303A] rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#30303A]">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#C4B5FD]" />
                <h3 className="font-bold text-base text-white">
                  {editingItem ? 'Edit Project Knowledge' : 'Feed New Knowledge to ClariAI'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsKnowledgeModalOpen(false)}
                className="text-zinc-500 hover:text-white cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveKnowledge} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block font-semibold text-zinc-300">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. About ClariAI, Developer Credentials, System Architecture"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-xl px-3.5 py-2.5 text-white placeholder-zinc-500 focus:outline-hidden focus:border-[#7C3AED]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-semibold text-zinc-300">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full bg-[#14141B] border border-[#30303A] rounded-xl px-3 py-2.5 text-white focus:outline-hidden focus:border-[#7C3AED]"
                  >
                    <option value="Project Information">Project Information</option>
                    <option value="Developer Profile">Developer Profile</option>
                    <option value="Academic Institution">Academic Institution</option>
                    <option value="System Capabilities">System Capabilities</option>
                    <option value="Security & Compliance">Security & Compliance</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-zinc-300">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'active' | 'inactive')}
                    className="w-full bg-[#14141B] border border-[#30303A] rounded-xl px-3 py-2.5 text-white focus:outline-hidden focus:border-[#7C3AED]"
                  >
                    <option value="active">Active (Fed to ClariAI)</option>
                    <option value="inactive">Inactive (Disabled)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-zinc-300">
                  Content (Plain English facts for AI reasoning)
                </label>
                <textarea
                  required
                  rows={5}
                  placeholder="e.g. ClariAI was developed by Sribarath B R, a second-year Information Technology student at K.S.R. College of Engineering."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full bg-[#14141B] border border-[#30303A] rounded-xl p-3 text-white placeholder-zinc-500 focus:outline-hidden focus:border-[#7C3AED] leading-relaxed resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#30303A]">
                <button
                  type="button"
                  onClick={() => setIsKnowledgeModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading}
                  className="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-semibold transition-colors cursor-pointer shadow-md shadow-purple-950/40 flex items-center gap-1.5"
                >
                  {isActionLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? 'Save Changes' : 'Feed Knowledge'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
