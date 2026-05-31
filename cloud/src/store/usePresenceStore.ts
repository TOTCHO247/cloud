import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';

export interface PresenceUser {
  user_id: string;
  username: string;
  full_name: string;
  avatar_url: string;
  color: string;
  x: number;
  y: number;
  current_view: string;
  is_typing: boolean;
  last_active: number;
}

interface PresenceState {
  activeUsers: Record<string, PresenceUser>;
  currentChannel: any | null;
  _ownState: any | null;
  _profile: any | null;
  showOtherCursors: boolean;

  // Actions
  joinWorkspacePresence: (workspaceId: string, profile: any, currentView: string) => void;
  leaveWorkspacePresence: () => void;
  updateCursor: (x: number, y: number) => void;
  updateView: (viewName: string) => void;
  updateTypingStatus: (isTyping: boolean) => void;
  toggleShowCursors: () => void;
}

// Helper to assign a unique aesthetic color to each user
const PRESET_COLORS = [
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#06b6d4', // cyan
];

const getUserColor = (userId: string) => {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PRESET_COLORS.length;
  return PRESET_COLORS[index];
};

export const usePresenceStore = create<PresenceState>((set, get) => ({
  activeUsers: {},
  currentChannel: null,
  _ownState: null,
  _profile: null,
  showOtherCursors: typeof window !== 'undefined'
    ? localStorage.getItem('__show_cursors') !== 'false'
    : true,

  joinWorkspacePresence: (workspaceId: string, profile: any, currentView: string) => {
    // If there is an existing channel, unsubscribe first
    const existingChannel = get().currentChannel;
    if (existingChannel) {
      existingChannel.unsubscribe();
    }

    if (!profile) return;

    const userColor = getUserColor(profile.id);

    const channel = supabase.channel(`presence-ws-${workspaceId}`);

    // Store own presence state locally to avoid reading wrong user from presenceState()
    let ownState: any = {
      user_id: profile.id,
      username: profile.username,
      full_name: profile.full_name,
      avatar_url: profile.avatar_url,
      color: userColor,
      x: 0,
      y: 0,
      current_view: currentView,
      is_typing: false,
      last_active: Date.now()
    };

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const formattedUsers: Record<string, PresenceUser> = {};

        Object.keys(state).forEach((key) => {
          const userPresences = state[key] as any[];
          if (userPresences && userPresences.length > 0) {
            const latest = userPresences[0];
            // Filter out current user from rendering in their own multiplayer cursor overlay
            if (latest.user_id !== profile.id) {
              formattedUsers[latest.user_id] = {
                user_id: latest.user_id,
                username: latest.username || 'Collaborator',
                full_name: latest.full_name || 'Team Member',
                avatar_url: latest.avatar_url || '',
                color: latest.color || '#6366f1',
                x: latest.x || 0,
                y: latest.y || 0,
                current_view: latest.current_view || '',
                is_typing: latest.is_typing || false,
                last_active: latest.last_active || Date.now()
              };
            }
          }
        });

        set({ activeUsers: formattedUsers });
      })
      .on('presence', { event: 'join' }, ({ newPresences }: { newPresences: any }) => {
        // Optional joining animation triggers could be hooked up here
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }: { leftPresences: any }) => {
        // Optional leaving triggers
      })
      .subscribe(async (status: any) => {
        if (status === 'SUBSCRIBED') {
          // Track initial status
          await channel.track(ownState);
        }
      });

    set({ currentChannel: channel, _ownState: ownState, _profile: profile });
  },

  leaveWorkspacePresence: () => {
    const channel = get().currentChannel;
    if (channel) {
      channel.unsubscribe();
      set({ currentChannel: null, activeUsers: {} });
    }
  },

  updateCursor: (x: number, y: number) => {
    const channel = get().currentChannel;
    if (!channel) return;
    const ownState = get()._ownState;
    if (!ownState) return;

    const updated = { ...ownState, x, y, last_active: Date.now() };
    set({ _ownState: updated });
    channel.track(updated);
  },

  updateView: (viewName: string) => {
    const channel = get().currentChannel;
    if (!channel) return;
    const ownState = get()._ownState;
    if (!ownState) return;

    const updated = { ...ownState, current_view: viewName, last_active: Date.now() };
    set({ _ownState: updated });
    channel.track(updated);
  },

  updateTypingStatus: (isTyping: boolean) => {
    const channel = get().currentChannel;
    if (!channel) return;
    const ownState = get()._ownState;
    if (!ownState) return;

    const updated = { ...ownState, is_typing: isTyping, last_active: Date.now() };
    set({ _ownState: updated });
    channel.track(updated);
  },

  toggleShowCursors: () => {
    const next = !get().showOtherCursors;
    if (typeof window !== 'undefined') {
      localStorage.setItem('__show_cursors', String(next));
    }
    set({ showOtherCursors: next });
  }
}));
