import express from 'express';
import { BorrowRequest } from '../models/BorrowRequest.js';
import { Item } from '../models/Item.js';
import { protect, requireBorrowerCapability } from '../middleware/auth.js';

const router = express.Router();

function formatRequest(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    id: obj._id.toString(),
    item: obj.item ? { ...obj.item, id: obj.item._id?.toString() || obj.item.id } : null,
    borrower: obj.borrower ? { ...obj.borrower, id: obj.borrower._id?.toString() || obj.borrower.id } : null,
    lender: obj.lender ? { ...obj.lender, id: obj.lender._id?.toString() || obj.lender.id } : null,
  };
}

// GET /api/requests (returns separated incoming for Lender & outgoing for Borrower)
router.get('/', protect, async (req, res) => {
  try {
    const [incomingDocs, outgoingDocs] = await Promise.all([
      BorrowRequest.find({ lender: req.user._id })
        .populate('item', 'title itemType category imageUrl location pickupNotes status')
        .populate('borrower', 'name location avatarColor')
        .populate('lender', 'name location avatarColor')
        .sort({ updatedAt: -1 }),
      BorrowRequest.find({ borrower: req.user._id })
        .populate('item', 'title itemType category imageUrl location pickupNotes status')
        .populate('borrower', 'name location avatarColor')
        .populate('lender', 'name location avatarColor')
        .sort({ updatedAt: -1 }),
    ]);

    res.json({
      incoming: incomingDocs.map(formatRequest),
      outgoing: outgoingDocs.map(formatRequest),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load borrowing requests.' });
  }
});

// POST /api/requests (Borrower sends borrowing request)
router.post('/', protect, requireBorrowerCapability, async (req, res) => {
  try {
    const { itemId, requestedDays = 7, message = '' } = req.body || {};
    if (!itemId) return res.status(400).json({ error: 'Item ID is required.' });

    const item = await Item.findById(itemId);
    if (!item || item.status === 'paused') {
      return res.status(404).json({ error: 'Item not found.' });
    }
    if (item.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot borrow your own item.' });
    }
    if (item.status !== 'available') {
      return res.status(400).json({ error: 'This item is currently borrowed by another member.' });
    }

    const existing = await BorrowRequest.findOne({
      item: item._id,
      borrower: req.user._id,
      status: { $in: ['pending', 'accepted', 'borrowed'] },
    });
    if (existing) {
      return res.status(409).json({ error: 'You already have an active request for this item.' });
    }

    const days = Math.min(item.maxLoanDays, Math.max(1, Number(requestedDays) || 7));
    const trimmedMsg = String(message).trim();

    const created = await BorrowRequest.create({
      item: item._id,
      borrower: req.user._id,
      lender: item.owner,
      requestedDays: days,
      message: trimmedMsg,
      status: 'pending',
      messages: trimmedMsg
        ? [{ sender: req.user._id, senderName: req.user.name, body: trimmedMsg }]
        : [],
    });

    await created.populate([
      { path: 'item', select: 'title itemType category imageUrl location pickupNotes status' },
      { path: 'borrower', select: 'name location avatarColor' },
      { path: 'lender', select: 'name location avatarColor' },
    ]);

    res.status(201).json({ request: formatRequest(created) });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not send request.' });
  }
});

// PATCH /api/requests/:id/accept (Lender accepts request)
router.patch('/:id/accept', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    if (reqDoc.lender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the lender can accept this request.' });
    }
    if (reqDoc.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be accepted.' });
    }

    const item = await Item.findById(reqDoc.item);
    if (!item || item.status !== 'available') {
      return res.status(400).json({ error: 'Item is no longer available.' });
    }

    item.status = 'borrowed';
    await item.save();

    reqDoc.status = 'accepted';
    reqDoc.dueDate = new Date(Date.now() + reqDoc.requestedDays * 86400000);
    if (req.body?.lenderNote) reqDoc.lenderNote = String(req.body.lenderNote).trim();
    await reqDoc.save();

    // Auto-reject competing pending requests for the same item
    await BorrowRequest.updateMany(
      { item: item._id, _id: { $ne: reqDoc._id }, status: 'pending' },
      { $set: { status: 'rejected', lenderNote: 'Lent to another neighbor for this period.' } }
    );

    await reqDoc.populate([
      { path: 'item', select: 'title itemType category imageUrl location pickupNotes status' },
      { path: 'borrower', select: 'name location avatarColor' },
      { path: 'lender', select: 'name location avatarColor' },
    ]);

    res.json({ request: formatRequest(reqDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not accept request.' });
  }
});

// PATCH /api/requests/:id/reject (Lender rejects request)
router.patch('/:id/reject', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    if (reqDoc.lender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the lender can reject this request.' });
    }
    if (reqDoc.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be rejected.' });
    }

    reqDoc.status = 'rejected';
    if (req.body?.lenderNote) reqDoc.lenderNote = String(req.body.lenderNote).trim();
    await reqDoc.save();

    await reqDoc.populate([
      { path: 'item', select: 'title itemType category imageUrl location pickupNotes status' },
      { path: 'borrower', select: 'name location avatarColor' },
      { path: 'lender', select: 'name location avatarColor' },
    ]);

    res.json({ request: formatRequest(reqDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not reject request.' });
  }
});

// PATCH /api/requests/:id/mark-borrowed (Lender marks item handed off)
router.patch('/:id/mark-borrowed', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    if (reqDoc.lender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the lender can confirm handoff.' });
    }
    if (reqDoc.status !== 'accepted') {
      return res.status(400).json({ error: 'Request must be accepted before marking as borrowed.' });
    }

    reqDoc.status = 'borrowed';
    reqDoc.borrowedAt = new Date();
    reqDoc.dueDate = new Date(Date.now() + reqDoc.requestedDays * 86400000);
    await reqDoc.save();

    await reqDoc.populate([
      { path: 'item', select: 'title itemType category imageUrl location pickupNotes status' },
      { path: 'borrower', select: 'name location avatarColor' },
      { path: 'lender', select: 'name location avatarColor' },
    ]);

    res.json({ request: formatRequest(reqDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not mark as borrowed.' });
  }
});

// PATCH /api/requests/:id/mark-returned (Lender confirms return -> restores item availability)
router.patch('/:id/mark-returned', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    if (reqDoc.lender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the lender can confirm return.' });
    }
    if (!['accepted', 'borrowed'].includes(reqDoc.status)) {
      return res.status(400).json({ error: 'Only active loans can be marked returned.' });
    }

    reqDoc.status = 'returned';
    reqDoc.returnedAt = new Date();
    await reqDoc.save();

    await Item.findByIdAndUpdate(reqDoc.item, { status: 'available' });

    await reqDoc.populate([
      { path: 'item', select: 'title itemType category imageUrl location pickupNotes status' },
      { path: 'borrower', select: 'name location avatarColor' },
      { path: 'lender', select: 'name location avatarColor' },
    ]);

    res.json({ request: formatRequest(reqDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not mark returned.' });
  }
});

// PATCH /api/requests/:id/cancel (Borrower or Lender cancels pending/accepted request)
router.patch('/:id/cancel', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    const isLender = reqDoc.lender.toString() === req.user._id.toString();
    const isBorrower = reqDoc.borrower.toString() === req.user._id.toString();
    if (!isLender && !isBorrower) {
      return res.status(403).json({ error: 'Not authorized.' });
    }
    if (!['pending', 'accepted'].includes(reqDoc.status)) {
      return res.status(400).json({ error: 'Cannot cancel a request in its current state.' });
    }

    const wasAccepted = reqDoc.status === 'accepted';
    reqDoc.status = 'cancelled';
    await reqDoc.save();

    if (wasAccepted) {
      await Item.findByIdAndUpdate(reqDoc.item, { status: 'available' });
    }

    await reqDoc.populate([
      { path: 'item', select: 'title itemType category imageUrl location pickupNotes status' },
      { path: 'borrower', select: 'name location avatarColor' },
      { path: 'lender', select: 'name location avatarColor' },
    ]);

    res.json({ request: formatRequest(reqDoc) });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not cancel request.' });
  }
});

// POST /api/requests/:id/messages
router.post('/:id/messages', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    const uid = req.user._id.toString();
    if (reqDoc.lender.toString() !== uid && reqDoc.borrower.toString() !== uid) {
      return res.status(403).json({ error: 'Not authorized.' });
    }

    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Message cannot be empty.' });

    reqDoc.messages.push({
      sender: req.user._id,
      senderName: req.user.name,
      body,
    });
    await reqDoc.save();

    res.status(201).json({ message: reqDoc.messages[reqDoc.messages.length - 1] });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not send message.' });
  }
});

// POST /api/requests/:id/review
router.post('/:id/review', protect, async (req, res) => {
  try {
    const reqDoc = await BorrowRequest.findById(req.params.id);
    if (!reqDoc) return res.status(404).json({ error: 'Request not found.' });
    if (reqDoc.borrower.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the borrower can leave a review.' });
    }
    if (reqDoc.status !== 'returned') {
      return res.status(400).json({ error: 'You can review an item once it has been returned.' });
    }
    if (reqDoc.review?.rating) {
      return res.status(409).json({ error: 'You already submitted a review for this loan.' });
    }

    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    }

    reqDoc.review = { rating, comment, createdAt: new Date() };
    await reqDoc.save();

    res.status(201).json({ review: reqDoc.review });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not submit review.' });
  }
});

export default router;
