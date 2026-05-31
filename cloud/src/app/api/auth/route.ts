import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { queryTable, insertIntoTable, LocalDbSchema } from '@/lib/db/localDb';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, email, username, fullName, inviteWorkspaceId, userId } = body;
    const cookieStore = await cookies();

    if (action === 'signup') {
      if (!email) {
        return NextResponse.json({ data: null, error: { message: 'Email is required' } }, { status: 400 });
      }

      const existing = queryTable('profiles', { email });
      if (existing.length > 0) {
        return NextResponse.json({ data: null, error: { message: 'User with this email already exists' } }, { status: 400 });
      }

      const generatedUsername = username || email.split('@')[0];
      const generatedFullName = fullName || generatedUsername;
      const newProfile = insertIntoTable('profiles', {
        email,
        username: generatedUsername,
        full_name: generatedFullName,
        avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'
      });

      const session = {
        user: {
          id: newProfile.id,
          email: newProfile.email,
          user_metadata: {
            username: newProfile.username,
            full_name: newProfile.full_name,
            avatar_url: newProfile.avatar_url
          }
        }
      };

      cookieStore.set('__workspace_userId', newProfile.id, { path: '/', httpOnly: false });
      cookieStore.set('__workspace_session', JSON.stringify(session), { path: '/', httpOnly: false });

      const userWorkspaces = queryTable('workspaces', { owner_id: newProfile.id });
      if (userWorkspaces.length === 0) {
        insertIntoTable('workspaces', {
          name: `${generatedFullName}'s Workspace`,
          slug: `${generatedUsername}-workspace`,
          owner_id: newProfile.id
        });
      }

      if (inviteWorkspaceId) {
        const existingMembership = queryTable('workspace_members', { workspace_id: inviteWorkspaceId, user_id: newProfile.id });
        if (existingMembership.length === 0) {
          const wsExists = queryTable('workspaces', { id: inviteWorkspaceId });
          if (wsExists.length > 0) {
            insertIntoTable('workspace_members', {
              workspace_id: inviteWorkspaceId,
              user_id: newProfile.id,
              role: 'member',
              joined_at: new Date().toISOString()
            });
          }
        }
      }

      return NextResponse.json({ data: { session, user: session.user }, error: null });
    }

    if (action === 'signin') {
      if (!email) {
        return NextResponse.json({ data: null, error: { message: 'Email is required' } }, { status: 400 });
      }

      let profile = queryTable('profiles', { email })[0];
      let isNew = false;
      if (!profile) {
        isNew = true;
        const generatedUsername = email.split('@')[0];
        profile = insertIntoTable('profiles', {
          email,
          username: generatedUsername,
          full_name: generatedUsername,
          avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'
        });
      }

      const session = {
        user: {
          id: profile.id,
          email: profile.email,
          user_metadata: {
            username: profile.username,
            full_name: profile.full_name,
            avatar_url: profile.avatar_url
          }
        }
      };

      cookieStore.set('__workspace_userId', profile.id, { path: '/', httpOnly: false });
      cookieStore.set('__workspace_session', JSON.stringify(session), { path: '/', httpOnly: false });

      const allWorkspaces = queryTable('workspaces');
      const memberships = queryTable('workspace_members', { user_id: profile.id });
      const wsIds = memberships.map((m: any) => m.workspace_id);
      const joinedWorkspaces = allWorkspaces.filter((w: any) => w.owner_id === profile.id || wsIds.includes(w.id));

      if (joinedWorkspaces.length === 0) {
        insertIntoTable('workspaces', {
          name: `Рабочее пространство ${profile.full_name}`,
          slug: `${profile.username}-workspace`,
          owner_id: profile.id
        });
      }

      if (inviteWorkspaceId) {
        const existingMembership = queryTable('workspace_members', { workspace_id: inviteWorkspaceId, user_id: profile.id });
        if (existingMembership.length === 0) {
          const wsExists = queryTable('workspaces', { id: inviteWorkspaceId });
          if (wsExists.length > 0) {
            insertIntoTable('workspace_members', {
              workspace_id: inviteWorkspaceId,
              user_id: profile.id,
              role: 'member',
              joined_at: new Date().toISOString()
            });
          }
        }
      }

      return NextResponse.json({ data: { session, user: session.user, isNew }, error: null });
    }

    if (action === 'join_workspace') {
      if (!inviteWorkspaceId || !userId) {
        return NextResponse.json({ data: null, error: { message: 'inviteWorkspaceId and userId are required' } }, { status: 400 });
      }
      const wsExists = queryTable('workspaces', { id: inviteWorkspaceId });
      if (wsExists.length === 0) {
        return NextResponse.json({ data: null, error: { message: 'Рабочее пространство не найдено' } }, { status: 404 });
      }
      const existingMembership = queryTable('workspace_members', { workspace_id: inviteWorkspaceId, user_id: userId });
      if (existingMembership.length === 0) {
        insertIntoTable('workspace_members', {
          workspace_id: inviteWorkspaceId,
          user_id: userId,
          role: 'member',
          joined_at: new Date().toISOString()
        });
      }
      return NextResponse.json({ data: { joined: true }, error: null });
    }

    if (action === 'signout') {
      cookieStore.delete('__workspace_userId');
      cookieStore.delete('__workspace_session');
      return NextResponse.json({ data: null, error: null });
    }

    return NextResponse.json({ data: null, error: { message: 'Invalid auth action' } }, { status: 400 });
  } catch (error: any) {
    console.error('API auth error:', error);
    return NextResponse.json({ data: null, error: { message: error.message || 'Unknown auth error' } }, { status: 500 });
  }
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('__workspace_session')?.value;
    if (sessionCookie) {
      const session = JSON.parse(sessionCookie);
      return NextResponse.json({ data: { session, user: session.user }, error: null });
    }
    return NextResponse.json({ data: { session: null, user: null }, error: null });
  } catch (error: any) {
    return NextResponse.json({ data: null, error: { message: error.message || 'Failed to parse session' } });
  }
}
