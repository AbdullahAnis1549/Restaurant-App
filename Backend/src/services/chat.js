import mongoose from 'mongoose';
import ChatMessage from '../models/ChatMessage.js';
import User from '../models/User.js';
const chatError = message => Object.assign(new Error(message), { status: 400, expose: true });
const presentMessage = message => ({ _id: message._id, customer: message.customer, sender: message.sender, text: message.text, createdAt: message.createdAt, readAt: message.readAt });

export function createChatHandlers(user, publish = () => {}) {
 const admin = user.role === 'admin';
 const customerId = value => { const id = admin ? value : user.id; if (!mongoose.isValidObjectId(id)) throw chatError('Select a customer.'); return id; };
 const handlers = {}; const handle = (name, fn) => { handlers[name] = fn; };
  handle('chat:list', async () => {
   if (!admin) throw chatError('Admin access required.');
   const chats = await ChatMessage.aggregate([
    { $sort: { _id: -1 } },
    { $group: { _id: '$customer', lastText: { $first: '$text' }, updatedAt: { $first: '$createdAt' }, unread: { $sum: { $cond: [{ $and: [{ $eq: ['$sender', 'user'] }, { $eq: ['$readAt', null] }] }, 1, 0] } } } },
    { $sort: { updatedAt: -1 } }, { $limit: 200 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'customer' } },
    { $project: { lastText: 1, updatedAt: 1, unread: 1, name: { $arrayElemAt: ['$customer.name', 0] } } }
   ]); return { chats };
  });
  handle('chat:history', async data => {
   const id = customerId(data.customerId), query = { customer: id };
   if (data.before) { if (!mongoose.isValidObjectId(data.before)) throw chatError('Invalid cursor.'); query._id = { $lt: new mongoose.Types.ObjectId(data.before) }; }
   const messages = await ChatMessage.find(query).sort({ _id: -1 }).limit(60).lean(); return { messages: messages.reverse().map(presentMessage) };
  });
  let lastSent = 0;
  handle('chat:send', async data => {
   const id = customerId(data.customerId), text = typeof data.text === 'string' ? data.text.trim() : '';
   if (!text || text.length > 4000) throw chatError('Write a message of up to 4000 characters.');
   if (Date.now() - lastSent < 500) throw chatError('Please wait a moment before sending.'); lastSent = Date.now();
   if (admin && !await User.exists({ _id: id, role: 'user', isBlocked: { $ne: true } })) throw chatError('Customer unavailable.');
   const message = await ChatMessage.create({ customer: id, sender: admin ? 'admin' : 'user', text });
   publish('chat:message', presentMessage(message)); return { message: presentMessage(message) };
  });
  handle('chat:read', async data => {
   const id = customerId(data.customerId); if (!mongoose.isValidObjectId(data.through)) throw chatError('Invalid read cursor.');
   const readAt = new Date(), sender = admin ? 'user' : 'admin';
   await ChatMessage.updateMany({ customer: id, sender, readAt: null, _id: { $lte: new mongoose.Types.ObjectId(data.through) } }, { $set: { readAt } });
   publish('chat:read', { customerId: id, sender, through: data.through, readAt }); return {};
  });
 return handlers;
}
