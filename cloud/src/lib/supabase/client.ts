// Always enable local mock client in this setup to run purely offline
export const isMockEnabled = true;

const makeQueryBuilder = (table: string) => {
  let filters: Record<string, any> = {};
  let action = 'select';
  let record: any = null;
  let updates: any = null;
  let singleRow = false;
  let orderCol: string | null = null;
  let orderAsc = true;

  const builder = {
    select: (_columns?: string) => {
      action = 'select';
      return builder;
    },
    insert: (data: any) => {
      action = 'insert';
      record = data;
      const selectChain = {
        select: () => ({
          single: () => {
            singleRow = true;
            return builder;
          },
          then: (resolve: any) => builder.then(resolve)
        }),
        then: (resolve: any) => builder.then(resolve)
      };
      return selectChain;
    },
    upsert: (data: any, _opts?: any) => {
      action = 'insert';
      record = data;
      return builder;
    },
    update: (data: any) => {
      action = 'update';
      updates = data;
      return builder;
    },
    delete: () => {
      action = 'delete';
      return builder;
    },
    eq: (col: string, val: any) => {
      filters[col] = val;
      return builder;
    },
    order: (col: string, { ascending = true } = {}) => {
      orderCol = col;
      orderAsc = ascending;
      return builder;
    },
    single: () => {
      singleRow = true;
      return builder;
    },
    then: async (resolve: any) => {
      try {
        const res = await fetch('/api/db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, table, filters, record, updates })
        });
        const { data, error } = await res.json();

        let processedData = data;
        if (processedData && Array.isArray(processedData)) {
          if (orderCol) {
            processedData.sort((a: any, b: any) => {
              if (a[orderCol!] < b[orderCol!]) return orderAsc ? -1 : 1;
              if (a[orderCol!] > b[orderCol!]) return orderAsc ? 1 : -1;
              return 0;
            });
          }
          if (singleRow) {
            processedData = processedData[0] || null;
          }
        }

        return resolve({ data: processedData, error });
      } catch (err: any) {
        return resolve({ data: null, error: { message: err.message || 'Сетевая ошибка базы данных' } });
      }
    }
  };
  return builder;
};

const createLocalMockSupabase = () => {
  const authCallbacks: any[] = [];
  const channelCache = new Map<string, any>();

  const triggerAuthChange = (event: string, sessionData: any) => {
    authCallbacks.forEach(cb => cb(event, sessionData));
  };

  const mockSupabase = {
    auth: {
      signUp: async ({ email, username, options }: any) => {
        try {
          const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'signup',
              email,
              username: options?.data?.username || username,
              fullName: options?.data?.full_name
            })
          });
          const { data, error } = await res.json();
          if (error) return { data: null, error };

          if (data?.session) {
            localStorage.setItem('__workspace_session', JSON.stringify(data.session));
            localStorage.setItem('__workspace_userId', data.session.user.id);
            setTimeout(() => triggerAuthChange('SIGNED_IN', data.session), 50);
          }

          return { data: { user: data?.user }, error: null };
        } catch (err: any) {
          return { data: null, error: { message: err.message || 'Ошибка регистрации' } };
        }
      },
      signInWithOtp: async ({ email }: any) => {
        return mockSupabase.auth.signInWithPassword({ email });
      },
      signInWithPassword: async ({ email, inviteWorkspaceId }: any) => {
        try {
          const res = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'signin', email, inviteWorkspaceId })
          });
          const { data, error } = await res.json();
          if (error) return { data: null, error };

          if (data?.session) {
            localStorage.setItem('__workspace_session', JSON.stringify(data.session));
            localStorage.setItem('__workspace_userId', data.session.user.id);
            setTimeout(() => triggerAuthChange('SIGNED_IN', data.session), 50);
          }

          return { data: { session: data?.session, user: data?.user, isNew: data?.isNew }, error: null };
        } catch (err: any) {
          return { data: null, error: { message: err.message || 'Ошибка авторизации' } };
        }
      },
      signOut: async () => {
        try {
          await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'signout' })
          });
        } catch (e) {
          console.error(e);
        }
        localStorage.removeItem('__workspace_session');
        localStorage.removeItem('__workspace_userId');
        setTimeout(() => triggerAuthChange('SIGNED_OUT', null), 50);
        return { error: null };
      },
      getSession: async () => {
        if (typeof window === 'undefined') return { data: { session: null }, error: null };
        const sessionStr = localStorage.getItem('__workspace_session');
        const session = sessionStr ? JSON.parse(sessionStr) : null;
        return { data: { session }, error: null };
      },
      getUser: async () => {
        if (typeof window === 'undefined') return { data: { user: null }, error: null };
        const sessionStr = localStorage.getItem('__workspace_session');
        const session = sessionStr ? JSON.parse(sessionStr) : null;
        return { data: { user: session?.user || null }, error: null };
      },
      onAuthStateChange: (callback: any) => {
        authCallbacks.push(callback);
        if (typeof window !== 'undefined') {
          const sessionStr = localStorage.getItem('__workspace_session');
          const session = sessionStr ? JSON.parse(sessionStr) : null;
          setTimeout(() => callback('INITIAL_SESSION', session), 0);
        }
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                const idx = authCallbacks.indexOf(callback);
                if (idx !== -1) authCallbacks.splice(idx, 1);
              }
            }
          }
        };
      }
    },
    from: (table: string) => {
      return makeQueryBuilder(table);
    },
    storage: {
      from: (_bucket: string) => ({
        upload: (pathStr: string, file: File, _options?: any): Promise<{ data: any; error: any }> => {
          return new Promise((resolve) => {
            const xhr = new XMLHttpRequest();
            const url = `/api/storage/upload?path=${encodeURIComponent(pathStr)}`;
            xhr.open('POST', url);
            xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

            xhr.onload = () => {
              try {
                const json = JSON.parse(xhr.responseText);
                if (json.error) resolve({ data: null, error: json.error });
                else resolve({ data: json.data, error: null });
              } catch (_e) {
                resolve({ data: null, error: { message: `HTTP ${xhr.status}` } });
              }
            };

            xhr.onerror = () => resolve({ data: null, error: { message: 'Сетевая ошибка загрузки' } });
            xhr.ontimeout = () => resolve({ data: null, error: { message: 'Превышено время загрузки' } });
            xhr.timeout = 0; // no timeout — large videos can take a while

            xhr.send(file);
          });
        },
        getPublicUrl: (pathStr: string) => {
          if (pathStr.startsWith('blob:') || pathStr.startsWith('http')) {
            return { data: { publicUrl: pathStr } };
          }
          return { data: { publicUrl: `/api/storage/file/${pathStr}` } };
        }
      })
    },
    channel: (channelName: string) => {
      if (channelCache.has(channelName)) {
        return channelCache.get(channelName)!;
      }

      const callbacks: { type: string; filter: any; callback: any }[] = [];
      let ws: WebSocket | null = null;
      let currentPresenceState: Record<string, any> = {};

      const channelObj = {
        on: (type: string, filter: any, cb: any) => {
          const callbackFn = typeof cb === 'function' ? cb : filter;
          const filterObj = typeof cb === 'function' ? filter : {};
          callbacks.push({ type, filter: filterObj, callback: callbackFn });
          return channelObj;
        },
        subscribe: (statusCallback?: any) => {
          if (typeof window === 'undefined') {
            if (statusCallback) statusCallback('SUBSCRIBED');
            return channelObj;
          }

          try {
            const wsUrl = `ws://${window.location.hostname}:3001`;
            const connectedWs = new WebSocket(wsUrl);
            ws = connectedWs;

            connectedWs.onopen = () => {
              if (connectedWs.readyState === WebSocket.OPEN) {
                connectedWs.send(JSON.stringify({ action: 'subscribe', room: channelName }));
              }
              if (statusCallback) statusCallback('SUBSCRIBED');
            };

            connectedWs.onmessage = (event) => {
              try {
                const data = JSON.parse(event.data);
                const { room, payload } = data;
                if (room === channelName) {
                  if (channelName.includes('presence')) {
                    currentPresenceState = payload.state || {};
                    const presenceSyncCb = callbacks.find(c => c.type === 'presence');
                    if (presenceSyncCb) {
                      presenceSyncCb.callback({ event: 'sync', state: payload.state });
                    }
                  } else if (payload.event === 'postgres_changes') {
                    const dbCbs = callbacks.filter(c => c.type === 'postgres_changes');
                    dbCbs.forEach(c => {
                      if (c.filter && c.filter.table === payload.table) {
                        c.callback(payload);
                      }
                    });
                  } else {
                    const broadcastCbs = callbacks.filter(c => c.type === 'broadcast');
                    broadcastCbs.forEach(c => {
                      if (c.filter?.event && c.filter.event !== payload.event) return;
                      if (c.callback) c.callback(payload);
                    });
                  }
                }
              } catch (err) {
                console.error('Error parsing WebSocket message:', err);
              }
            };

            connectedWs.onerror = () => {};
          } catch (e) {
            console.warn('WebSocket connection failed:', e);
          }

          channelObj.unsubscribe = () => {
            if (ws) {
              try {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ action: 'unsubscribe', room: channelName }));
                }
                ws.close();
              } catch (e) {}
              ws = null;
            }
            channelCache.delete(channelName);
            return Promise.resolve();
          };

          return channelObj;
        },
        track: (state: any) => {
          if (ws && ws.readyState === 1) {
            try {
              ws.send(JSON.stringify({ action: 'broadcast', room: channelName, payload: { event: 'sync', state } }));
            } catch (_err) {}
          }
          return Promise.resolve('ok');
        },
        send: (payload: any) => {
          if (ws && ws.readyState === 1) {
            try {
              ws.send(JSON.stringify({ action: 'broadcast', room: channelName, payload }));
            } catch (_err) {}
          }
          const broadcastCbs = callbacks.filter(c => c.type === 'broadcast');
          broadcastCbs.forEach(c => {
            if (c.filter?.event && c.filter.event !== payload.event) return;
            if (c.callback) c.callback(payload);
          });
          return Promise.resolve('ok');
        },
        presenceState: () => currentPresenceState,
        unsubscribe: () => {
          if (ws) {
            try {
              ws.send(JSON.stringify({ action: 'unsubscribe', room: channelName }));
              ws.close();
            } catch (e) {}
            ws = null;
          }
          channelCache.delete(channelName);
          return Promise.resolve();
        }
      };
      channelCache.set(channelName, channelObj);
      return channelObj;
    }
  };

  return mockSupabase as any;
};

export const supabase = createLocalMockSupabase();
export default supabase;
