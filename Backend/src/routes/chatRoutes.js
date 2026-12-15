import { Router } from 'express';
import { authVerify } from '../middlewares/authVerify.js';
import { createChatHandlers } from '../services/chat.js';
const router = Router();
router.use(authVerify);
router.post('/:action', async (req, res) => {
 try {
  const handlers = createChatHandlers(req.user);
  const event = 'chat:' + req.params.action;
  const handler = Object.hasOwn(handlers, event) ? handlers[event] : null;
  if (!handler) return res.status(404).json({ ok: false, error: 'Chat endpoint not found.' });
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, ...await handler(req.body || {}) });
 } catch (error) {
  res.status(error.status || 500).json({ ok: false, error: error.expose ? error.message : 'Chat request failed. Please try again.' });
 }
});
export default router;
