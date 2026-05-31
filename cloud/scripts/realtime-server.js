const { WebSocketServer } = require('ws');

const wss = new WebSocketServer({ port: 3001, host: '0.0.0.0' });
console.log('WebSocket Realtime Server is listening on ws://0.0.0.0:3001');

// Map of roomId -> Set of client sockets
const rooms = new Map();

// Map of roomId -> Map of ws -> presenceState
const roomPresence = new Map();

wss.on('connection', (ws) => {
  let clientRooms = new Set();

  ws.on('message', (messageStr) => {
    try {
      const data = JSON.parse(messageStr);
      const { action, room, payload } = data;

      if (action === 'subscribe') {
        if (!rooms.has(room)) {
          rooms.set(room, new Set());
        }
        rooms.get(room).add(ws);
        clientRooms.add(room);
      } else if (action === 'unsubscribe') {
        if (rooms.has(room)) {
          rooms.get(room).delete(ws);
          if (rooms.get(room).size === 0) {
            rooms.delete(room);
          }
        }
        if (roomPresence.has(room)) {
          roomPresence.get(room).delete(ws);
          broadcastRoomPresence(room);
        }
        clientRooms.delete(room);
      } else if (action === 'broadcast') {
        // Aggregated Presence Sync Handling
        if (room.includes('presence') && payload && payload.event === 'sync') {
          if (!roomPresence.has(room)) {
            roomPresence.set(room, new Map());
          }
          roomPresence.get(room).set(ws, payload.state);
          broadcastRoomPresence(room);
        } else {
          // Regular broadcast to all other sockets in room
          if (rooms.has(room)) {
            const clientsInRoom = rooms.get(room);
            const broadcastPayload = JSON.stringify({
              room,
              payload
            });
            for (const client of clientsInRoom) {
              if (client !== ws && client.readyState === 1) { // 1 = OPEN
                client.send(broadcastPayload);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('Error handling WebSocket message:', err);
    }
  });

  ws.on('close', () => {
    for (const room of clientRooms) {
      if (rooms.has(room)) {
        rooms.get(room).delete(ws);
        if (rooms.get(room).size === 0) {
          rooms.delete(room);
        }
      }
      if (roomPresence.has(room)) {
        roomPresence.get(room).delete(ws);
        broadcastRoomPresence(room);
      }
    }
  });

  ws.on('error', (err) => {
    // Suppress connection errors
  });
});

function broadcastRoomPresence(room) {
  if (!rooms.has(room) || !roomPresence.has(room)) return;
  
  const clientsInRoom = rooms.get(room);
  const presenceMap = roomPresence.get(room);
  
  const aggregatedState = {};
  for (const [clientWs, clientPresence] of presenceMap.entries()) {
    if (clientWs.readyState === 1 && clientsInRoom.has(clientWs)) {
      const userId = clientPresence.user_id || 'unknown';
      aggregatedState[userId] = [{
        presence_ref: Math.random().toString(36).substr(2, 9),
        ...clientPresence
      }];
    } else {
      presenceMap.delete(clientWs);
    }
  }
  
  const broadcastPayload = JSON.stringify({
    room,
    payload: {
      event: 'sync',
      state: aggregatedState
    }
  });
  
  for (const client of clientsInRoom) {
    if (client.readyState === 1) {
      client.send(broadcastPayload);
    }
  }
}
