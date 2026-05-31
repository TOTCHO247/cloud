import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  logo_url: string | null;
  created_at: string;
}

export interface Folder {
  id: string;
  name: string;
  workspace_id: string;
  parent_id: string | null;
  created_by: string;
  is_pinned: boolean;
  created_at: string;
}

export interface FileItem {
  id: string;
  name: string;
  workspace_id: string;
  folder_id: string | null;
  size: number;
  mime_type: string;
  storage_path: string;
  is_public: boolean;
  is_favorite: boolean;
  is_deleted: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  content: string;
  workspace_id: string;
  folder_id: string | null;
  created_by: string;
  is_favorite: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommentItem {
  id: string;
  file_id: string | null;
  document_id: string | null;
  user_id: string;
  content: string;
  x_position: number | null;
  y_position: number | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  workspace_id: string;
  type: 'invite' | 'mention' | 'comment' | 'file_upload';
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  workspace_id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  entity_name: string;
  created_at: string;
}

interface WorkspaceState {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  folders: Folder[];
  files: FileItem[];
  documents: DocumentItem[];
  comments: CommentItem[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
  activeFolderId: string | null;
  loading: boolean;
  trashView: boolean;
  favoritesOnly: boolean;
  sharedOnly: boolean;
  searchFilter: string;
  previewFile: FileItem | null;
  setPreviewFile: (file: FileItem | null) => void;
  
  // Actions
  loadWorkspaces: (userId: string) => Promise<void>;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (name: string, userId: string) => Promise<void>;
  loadWorkspaceData: (workspaceId: string) => Promise<void>;
  
  // Folder Actions
  createFolder: (name: string, parentId?: string | null) => Promise<void>;
  deleteFolder: (folderId: string) => Promise<void>;
  togglePinFolder: (folderId: string) => Promise<void>;
  
  // File Actions
  deleteFile: (fileId: string) => Promise<void>;
  restoreFile: (fileId: string) => Promise<void>;
  toggleFavoriteFile: (fileId: string) => Promise<void>;
  toggleFilePublicLink: (fileId: string) => Promise<void>;
  renameFile: (fileId: string, newName: string) => Promise<void>;
  moveFile: (fileId: string, targetFolderId: string | null) => Promise<void>;
  
  // Document Actions
  createDocument: (title: string, content?: string, workspaceId?: string, createdBy?: string, folderId?: string | null) => Promise<DocumentItem | null>;
  updateDocument: (docId: string, title: string, content: string) => Promise<void>;
  deleteDocument: (docId: string) => Promise<void>;
  restoreDocument: (docId: string) => Promise<void>;
  toggleFavoriteDocument: (docId: string) => Promise<void>;

  // Comment Actions
  loadComments: (fileId?: string | null, docId?: string | null) => Promise<void>;
  addComment: (content: string, fileId?: string | null, docId?: string | null, x?: number | null, y?: number | null) => Promise<void>;

  // Navigation
  setActiveFolderId: (folderId: string | null) => void;
  setTrashView: (val: boolean) => void;
  setFavoritesOnly: (val: boolean) => void;
  setSharedOnly: (val: boolean) => void;
  setSearchFilter: (val: string) => void;

  // Realtime Listeners
  setupRealtimeListeners: (workspaceId: string) => any;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeWorkspace: null,
  folders: [],
  files: [],
  documents: [],
  comments: [],
  notifications: [],
  activityLogs: [],
  activeFolderId: null,
  loading: false,
  trashView: false,
  favoritesOnly: false,
  sharedOnly: false,
  searchFilter: '',
  previewFile: null,
  setPreviewFile: (file) => set({ previewFile: file }),

  loadWorkspaces: async (userId: string) => {
    set({ loading: true });
    // First query user workspaces via members relation
    const { data: memberRelations } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', userId);

    if (memberRelations && memberRelations.length > 0) {
      const workspaceIds = memberRelations.map((mr: any) => mr.workspace_id);
      const { data: workspaces } = await supabase
        .from('workspaces')
        .select('*')
        .order('name');

      if (workspaces) {
        // filter workspaces locally to match memberships
        const userWorkspaces = workspaces.filter((w: any) => workspaceIds.includes(w.id));
        set({ workspaces: userWorkspaces, loading: false });
        if (userWorkspaces.length > 0 && !get().activeWorkspace) {
          const savedActiveId = typeof window !== 'undefined' ? localStorage.getItem('__workspace_active_id') : null;
          const activeWs = userWorkspaces.find((w: any) => w.id === savedActiveId) || userWorkspaces[0];
          get().selectWorkspace(activeWs.id);
        }
      }
    } else {
      // In mock mode or if fresh user without workspace, query all (mock returns default workspace)
      const { data: workspaces } = await supabase
        .from('workspaces')
        .select('*');
      if (workspaces) {
        set({ workspaces, loading: false });
        if (workspaces.length > 0) {
          const savedActiveId = typeof window !== 'undefined' ? localStorage.getItem('__workspace_active_id') : null;
          const activeWs = workspaces.find((w: any) => w.id === savedActiveId) || workspaces[0];
          get().selectWorkspace(activeWs.id);
        }
      }
    }
  },

  selectWorkspace: async (workspaceId: string) => {
    const ws = get().workspaces.find(w => w.id === workspaceId);
    if (ws) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('__workspace_active_id', workspaceId);
      }
      set({ activeWorkspace: ws, activeFolderId: null, trashView: false, favoritesOnly: false, sharedOnly: false });
      await get().loadWorkspaceData(workspaceId);
    }
  },

  createWorkspace: async (name: string, userId: string) => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const { data } = await supabase
      .from('workspaces')
      .insert({ name, slug, owner_id: userId })
      .select()
      .single();

    if (data) {
      set(state => ({ workspaces: [...state.workspaces, data] }));
      get().selectWorkspace(data.id);
    }
  },

  loadWorkspaceData: async (workspaceId: string) => {
    set({ loading: true });
    
    // Parallel queries
    const [foldersRes, filesRes, docsRes, activityRes, notificationRes] = await Promise.all([
      supabase.from('folders').select('*').eq('workspace_id', workspaceId),
      supabase.from('files').select('*').eq('workspace_id', workspaceId),
      supabase.from('documents').select('*').eq('workspace_id', workspaceId),
      supabase.from('activity_logs').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
      supabase.from('notifications').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false })
    ]);

    set({
      folders: foldersRes.data || [],
      files: filesRes.data || [],
      documents: docsRes.data || [],
      activityLogs: activityRes.data || [],
      notifications: notificationRes.data || [],
      loading: false
    });
  },

  // Folder Actions
  createFolder: async (name: string, parentId: string | null = null) => {
    const ws = get().activeWorkspace;
    if (!ws) return;

    const { data } = await supabase
      .from('folders')
      .insert({
        name,
        workspace_id: ws.id,
        parent_id: parentId,
        is_pinned: false
      })
      .select()
      .single();

    if (data) {
      set(state => ({ folders: [...state.folders, data] }));
    }
  },

  deleteFolder: async (folderId: string) => {
    // Delete folders deletes items inside too (handled by DB cascade, let's update client state)
    const { error } = await supabase.from('folders').delete().eq('id', folderId);
    if (!error) {
      set(state => ({
        folders: state.folders.filter(f => f.id !== folderId && f.parent_id !== folderId),
        files: state.files.filter(fi => fi.folder_id !== folderId),
        documents: state.documents.filter(d => d.folder_id !== folderId)
      }));
    }
  },

  togglePinFolder: async (folderId: string) => {
    const folder = get().folders.find(f => f.id === folderId);
    if (!folder) return;

    // Optimistic Update
    set(state => ({
      folders: state.folders.map(f => f.id === folderId ? { ...f, is_pinned: !f.is_pinned } : f)
    }));

    await supabase.from('folders').update({ is_pinned: !folder.is_pinned }).eq('id', folderId);
  },

  // File Actions
  deleteFile: async (fileId: string) => {
    // Soft delete to trash bin
    set(state => ({
      files: state.files.map(f => f.id === fileId ? { ...f, is_deleted: true } : f)
    }));

    await supabase.from('files').update({ is_deleted: true }).eq('id', fileId);

    // Save activity and immediately show in audit log
    const file = get().files.find(f => f.id === fileId);
    if (file && get().activeWorkspace) {
      const { data: logEntry } = await supabase.from('activity_logs').insert({
        workspace_id: get().activeWorkspace!.id,
        user_id: file.created_by,
        action: 'delete',
        entity_type: 'file',
        entity_id: file.id,
        entity_name: file.name
      });
      if (logEntry) {
        set(state => ({ activityLogs: [logEntry, ...state.activityLogs] }));
      }
    }
  },

  restoreFile: async (fileId: string) => {
    set(state => ({
      files: state.files.map(f => f.id === fileId ? { ...f, is_deleted: false } : f)
    }));

    await supabase.from('files').update({ is_deleted: false }).eq('id', fileId);
  },

  toggleFavoriteFile: async (fileId: string) => {
    const file = get().files.find(f => f.id === fileId);
    if (!file) return;

    set(state => ({
      files: state.files.map(f => f.id === fileId ? { ...f, is_favorite: !f.is_favorite } : f)
    }));

    await supabase.from('files').update({ is_favorite: !file.is_favorite }).eq('id', fileId);
  },

  toggleFilePublicLink: async (fileId: string) => {
    const file = get().files.find(f => f.id === fileId);
    if (!file) return;

    set(state => ({
      files: state.files.map(f => f.id === fileId ? { ...f, is_public: !f.is_public } : f)
    }));

    await supabase.from('files').update({ is_public: !file.is_public }).eq('id', fileId);
  },

  renameFile: async (fileId: string, newName: string) => {
    set(state => ({
      files: state.files.map(f => f.id === fileId ? { ...f, name: newName } : f)
    }));
    await supabase.from('files').update({ name: newName }).eq('id', fileId);
  },

  moveFile: async (fileId: string, targetFolderId: string | null) => {
    set(state => ({
      files: state.files.map(f => f.id === fileId ? { ...f, folder_id: targetFolderId } : f)
    }));
    await supabase.from('files').update({ folder_id: targetFolderId }).eq('id', fileId);
  },

  // Document Actions
  createDocument: async (title: string, content?: string, _workspaceId?: string, _createdBy?: string, folderId: string | null = null) => {
    const ws = get().activeWorkspace;
    if (!ws) return null;

    const { data } = await supabase
      .from('documents')
      .insert({
        title,
        content: content || `# ${title}\n\nStart writing notes here...`,
        workspace_id: ws.id,
        folder_id: folderId
      })
      .select()
      .single();

    if (data) {
      set(state => ({ documents: [data, ...state.documents] }));
      return data;
    }
    return null;
  },

  updateDocument: async (docId: string, title: string, content: string) => {
    // Optimistic Update
    set(state => ({
      documents: state.documents.map(d => d.id === docId ? { ...d, title, content, updated_at: new Date().toISOString() } : d)
    }));

    await supabase.from('documents').update({ title, content }).eq('id', docId);
  },

  deleteDocument: async (docId: string) => {
    set(state => ({
      documents: state.documents.map(d => d.id === docId ? { ...d, is_deleted: true } : d)
    }));

    await supabase.from('documents').update({ is_deleted: true }).eq('id', docId);
  },

  restoreDocument: async (docId: string) => {
    set(state => ({
      documents: state.documents.map(d => d.id === docId ? { ...d, is_deleted: false } : d)
    }));

    await supabase.from('documents').update({ is_deleted: false }).eq('id', docId);
  },

  toggleFavoriteDocument: async (docId: string) => {
    const doc = get().documents.find(d => d.id === docId);
    if (!doc) return;

    set(state => ({
      documents: state.documents.map(d => d.id === docId ? { ...d, is_favorite: !d.is_favorite } : d)
    }));

    await supabase.from('documents').update({ is_favorite: !doc.is_favorite }).eq('id', docId);
  },

  // Comments Actions
  loadComments: async (fileId: string | null = null, docId: string | null = null) => {
    let query = supabase.from('comments').select('*');
    if (fileId) query = query.eq('file_id', fileId);
    if (docId) query = query.eq('document_id', docId);

    const { data } = await query.order('created_at', { ascending: true });
    if (data) {
      set({ comments: data });
    }
  },

  addComment: async (content: string, fileId: string | null = null, docId: string | null = null, x: number | null = null, y: number | null = null) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    const { data } = await supabase
      .from('comments')
      .insert({
        file_id: fileId,
        document_id: docId,
        user_id: session.user.id,
        content,
        x_position: x,
        y_position: y
      })
      .select()
      .single();

    if (data) {
      set(state => ({ comments: [...state.comments, data] }));
      
      // Auto add activity log and immediately show in audit log
      if (get().activeWorkspace) {
        const { data: logEntry } = await supabase.from('activity_logs').insert({
          workspace_id: get().activeWorkspace!.id,
          user_id: session.user.id,
          action: 'comment',
          entity_type: fileId ? 'file' : 'document',
          entity_id: (fileId || docId)!,
          entity_name: fileId ? 'File Review' : 'Document Edit'
        });
        if (logEntry) {
          set(state => ({ activityLogs: [logEntry, ...state.activityLogs] }));
        }
      }
    }
  },

  // Navigation Setters
  setActiveFolderId: (folderId: string | null) => set({ activeFolderId: folderId, trashView: false, favoritesOnly: false, sharedOnly: false }),
  setTrashView: (val: boolean) => set({ trashView: val, activeFolderId: null, favoritesOnly: false, sharedOnly: false }),
  setFavoritesOnly: (val: boolean) => set({ favoritesOnly: val, activeFolderId: null, trashView: false, sharedOnly: false }),
  setSharedOnly: (val: boolean) => set({ sharedOnly: val, activeFolderId: null, trashView: false, favoritesOnly: false }),
  setSearchFilter: (val: string) => set({ searchFilter: val }),

  // Realtime Database listeners setup
  setupRealtimeListeners: (workspaceId: string) => {
    // Build listeners to pull dynamic DB insertions/updates on files, folders, documents
    const channel = supabase
      .channel(`db-changes-${workspaceId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'files', filter: `workspace_id=eq.${workspaceId}` }, (payload: any) => {
        const { eventType, new: newRec, old: oldRec } = payload;
        
        if (eventType === 'INSERT') {
          set(state => {
            if (state.files.find(f => f.id === newRec.id)) return state;
            return { files: [...state.files, newRec as FileItem] };
          });
        } else if (eventType === 'UPDATE') {
          set(state => ({
            files: state.files.map(f => f.id === newRec.id ? (newRec as FileItem) : f)
          }));
        } else if (eventType === 'DELETE') {
          set(state => ({
            files: state.files.filter(f => f.id !== oldRec.id)
          }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'folders', filter: `workspace_id=eq.${workspaceId}` }, (payload: any) => {
        const { eventType, new: newRec, old: oldRec } = payload;

        if (eventType === 'INSERT') {
          set(state => {
            if (state.folders.find(f => f.id === newRec.id)) return state;
            return { folders: [...state.folders, newRec as Folder] };
          });
        } else if (eventType === 'UPDATE') {
          set(state => ({
            folders: state.folders.map(f => f.id === newRec.id ? (newRec as Folder) : f)
          }));
        } else if (eventType === 'DELETE') {
          set(state => ({
            folders: state.folders.filter(f => f.id !== oldRec.id)
          }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'documents', filter: `workspace_id=eq.${workspaceId}` }, (payload: any) => {
        const { eventType, new: newRec, old: oldRec } = payload;

        if (eventType === 'INSERT') {
          set(state => {
            if (state.documents.find(d => d.id === newRec.id)) return state;
            return { documents: [newRec as DocumentItem, ...state.documents] };
          });
        } else if (eventType === 'UPDATE') {
          set(state => ({
            documents: state.documents.map(d => d.id === newRec.id ? (newRec as DocumentItem) : d)
          }));
        } else if (eventType === 'DELETE') {
          set(state => ({
            documents: state.documents.filter(d => d.id !== oldRec.id)
          }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, (payload: any) => {
        const { eventType, new: newRec, old: oldRec } = payload;

        if (eventType === 'INSERT') {
          set(state => {
            if (state.comments.find(c => c.id === newRec.id)) return state;
            return { comments: [...state.comments, newRec as CommentItem] };
          });
        } else if (eventType === 'DELETE') {
          set(state => ({
            comments: state.comments.filter(c => c.id !== oldRec.id)
          }));
        }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_logs', filter: `workspace_id=eq.${workspaceId}` }, (payload: any) => {
        const { new: newRec } = payload;
        set(state => {
          if (state.activityLogs.find(l => l.id === newRec.id)) return state;
          return { activityLogs: [newRec, ...state.activityLogs] };
        });
      })
      .subscribe();

    return channel;
  }
}));
