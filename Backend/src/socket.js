import { corsOrigin, isAllowedOrigin } from './utils/originPolicy.js';
import { Server } from 'socket.io';
import { createChatHandlers } from './services/chat.js';
import { authVerify, authenticateToken } from './middlewares/authVerify.js';
const chatError = message => Object.assign(new Error(message), { status: 400, expose: true });
let activeIo;
export function disconnectSessionSockets(sessionHash) { activeIo?.in('session-token:' + sessionHash).disconnectSockets(true); }
export function disconnectUserSockets(userId) { activeIo?.in('session-user:' + String(userId)).disconnectSockets(true); }
export function initializeSockets(server) {
 const io = new Server(server, { cors: { origin: corsOrigin }, allowRequest: (req, callback) => callback(null, isAllowedOrigin(req.headers.origin)), maxHttpBufferSize: 20000 });
 activeIo = io;
 io.use(async (socket, next) => {
  const req = { headers: { authorization: 'Bearer ' + (socket.handshake.auth?.token || '') } };
  const res = { status() { return this; }, json() { next(new Error('Please sign in again.')); } };
  await authVerify(req, res, () => { if (req.user.isBlocked) return next(new Error('Account blocked.')); socket.data.user = req.user; socket.data.sessionHash = req.sessionHash; next(); });
 });
 io.on('connection', socket => {
  const user = socket.data.user, admin = user.role === 'admin';
  socket.join('session-user:' + user.id); socket.join('session-token:' + socket.data.sessionHash);
  socket.join(admin ? 'admins' : 'customer:' + user.id);
  let eventWindow = Date.now(), eventCount = 0;
  const handle = (name, fn) => socket.on(name, async (data, ack) => { if (typeof ack !== 'function') return; try { if (Date.now() - eventWindow > 10000) { eventWindow = Date.now(); eventCount = 0; } if (++eventCount > 60) throw chatError('Too many chat requests. Please wait a moment.'); const fresh = await authenticateToken(socket.handshake.auth?.token || ''); if (fresh.user.role !== user.role) throw Object.assign(new Error('Session changed. Reconnect to chat.'), { status: 401 }); ack({ ok: true, ...await fn(data || {}) }); } catch (error) { ack({ ok: false, error: error.expose || [401, 403].includes(error.status) ? error.message : 'Chat request failed. Please try again.' }); if (error.status === 401 || error.status === 403) socket.disconnect(true); } });
  const handlers = createChatHandlers(user, (event, payload) => io.to('admins').to('customer:' + String(payload.customerId || payload.customer)).emit(event, payload));
  for (const [event, handler] of Object.entries(handlers)) handle(event, handler);
 }); return io;
}
