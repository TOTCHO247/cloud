import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';

interface AuthProfile {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string;
  email: string;
}

interface AuthState {
  user: any | null;
  profile: AuthProfile | null;
  loading: boolean;
  initialized: boolean;
  initialize: () => Promise<void>;
  signIn: (email: string, inviteWorkspaceId?: string) => Promise<{ error: any; isNew: boolean }>;
  signOut: () => Promise<void>;
  updateProfile: (profileData: Partial<AuthProfile>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  loading: true,
  initialized: false,

  initialize: async () => {
    if (get().initialized) return;

    const { data: { session } } = await supabase.auth.getSession();

    if (session?.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      set({ user: session.user, profile, loading: false, initialized: true });
    } else {
      set({ user: null, profile: null, loading: false, initialized: true });
    }

    supabase.auth.onAuthStateChange(async (_event: any, session: any) => {
      if (session?.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();
        set({ user: session.user, profile, loading: false });
      } else {
        set({ user: null, profile: null, loading: false });
      }
    });
  },

  signIn: async (email: string, inviteWorkspaceId?: string) => {
    set({ loading: true });
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: 'dummy-password-not-used-by-mock',
      inviteWorkspaceId
    } as any);

    if (error) {
      set({ loading: false });
      return { error, isNew: false };
    }

    return { error: null, isNew: (data as any)?.isNew || false };
  },

  signOut: async () => {
    set({ loading: true });
    await supabase.auth.signOut();
    set({ user: null, profile: null, loading: false });
  },

  updateProfile: async (profileData: Partial<AuthProfile>) => {
    const profile = get().profile;
    if (!profile) return;

    const { error } = await supabase
      .from('profiles')
      .update(profileData)
      .eq('id', profile.id);

    if (!error) {
      set({ profile: { ...profile, ...profileData } });
    }
  },
}));
