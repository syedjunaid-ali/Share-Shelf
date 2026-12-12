import express from 'express';
import { Item } from '../models/Item.js';
import { BorrowRequest } from '../models/BorrowRequest.js';
import { optionalAuth, protect, requireLenderCapability } from '../middleware/auth.js';
import { uploadImageMiddleware } from '../middleware/upload.js';

const router = express.Router();

// GET /api/stats
router.get('/stats', async (_req, res) => {
  try {
    const [totalItems, availableItems, booksCount, householdCount, completedLoans, activeLoans, locations] =
      await Promise.all([
        Item.countDocuments({ status: { $ne: 'paused' } }),
        Item.countDocuments({ status: 'available' }),
        Item.countDocuments({ itemType: 'book', status: { $ne: 'paused' } }),
        Item.countDocuments({ itemType: 'household', status: { $ne: 'paused' } }),
        BorrowRequest.countDocuments({ status: 'returned' }),
        BorrowRequest.countDocuments({ status: { $in: ['accepted', 'borrowed'] } }),
        Item.distinct('location', { status: { $ne: 'paused' } }),
      ]);

    res.json({
      totalItems,
      availableItems,
      booksCount,
      householdCount,
      completedLoans,
      activeLoans,
      locations: locations.filter(Boolean).sort(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load stats.' });
  }
});

// GET /api/items
router.get('/items', optionalAuth, async (req, res) => {
  try {
    const {
      q = '',
      type = 'all',
      category = 'all',
      location = 'all',
      status = 'all',
      ownerId,
      sort = 'newest',
    } = req.query;

    const filter = {};

    if (ownerId) {
      filter.owner = ownerId;
      if (!req.user || req.user._id.toString() !== String(ownerId)) {
        filter.status = { $ne: 'paused' };
      }
    } else {
      filter.status = { $ne: 'paused' };
    }

    if (type === 'book' || type === 'household') {
      filter.itemType = type;
    }
    if (category && category !== 'all') {
      filter.category = String(category);
    }
    if (location && location !== 'all') {
      filter.location = String(location);
    }
    if (status === 'available' || status === 'borrowed') {
      filter.status = status;
    }
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: regex },
        { authorOrBrand: regex },
        { description: regex },
        { category: regex },
        { location: regex },
      ];
    }

    let items = await Item.find(filter)
      .populate('owner', 'name location avatarColor accountMode')
      .sort({ createdAt: -1 })
      .lean();

    // Attach aggregate ratings & completed borrow counts cleanly
    const itemIds = items.map((i) => i._id);
    const reqStats = await BorrowRequest.aggregate([
      { $match: { item: { $in: itemIds } } },
      {
        $group: {
          _id: '$item',
          completedBorrows: {
            $sum: { $cond: [{ $eq: ['$status', 'returned'] }, 1, 0] },
          },
          avgRating: { $avg: '$review.rating' },
          reviewCount: {
            $sum: { $cond: [{ $ifNull: ['$review.rating', false] }, 1, 0] },
          },
        },
      },
    ]);
    const statsMap = new Map(reqStats.map((r) => [r._id.toString(), r]));

    items = items.map((item) => {
      const st = statsMap.get(item._id.toString());
      return {
        ...item,
        id: item._id.toString(),
        completedBorrows: st?.completedBorrows || 0,
        rating: {
          avg: st?.avgRating ? Number(st.avgRating.toFixed(1)) : null,
          count: st?.reviewCount || 0,
        },
      };
    });

    if (sort === 'available_first') {
      items.sort((a, b) => (a.status === 'available' ? -1 : 1) - (b.status === 'available' ? -1 : 1));
    } else if (sort === 'rating') {
      items.sort((a, b) => (b.rating.avg || 0) - (a.rating.avg || 0));
    } else if (sort === 'popular') {
      items.sort((a, b) => b.completedBorrows - a.completedBorrows);
    }

    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load items.' });
  }
});

// GET /api/items/:id
router.get('/items/:id', optionalAuth, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id)
      .populate('owner', 'name location bio avatarColor accountMode')
      .lean();

    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (item.status === 'paused' && (!req.user || req.user._id.toString() !== item.owner._id.toString())) {
      return res.status(404).json({ error: 'Item is currently unavailable.' });
    }

    const [reviewsDocs, activeLoan, myActiveRequest] = await Promise.all([
      BorrowRequest.find({ item: item._id, 'review.rating': { $exists: true } })
        .populate('borrower', 'name avatarColor')
        .sort({ 'review.createdAt': -1 }),
      BorrowRequest.findOne({ item: item._id, status: { $in: ['accepted', 'borrowed'] } })
        .select('status dueDate')
        .lean(),
      req.user
        ? BorrowRequest.findOne({
            item: item._id,
            borrower: req.user._id,
            status: { $in: ['pending', 'accepted', 'borrowed'] },
          }).lean()
        : null,
    ]);

    const reviews = reviewsDocs.map((r) => ({
      id: r._id.toString(),
      rating: r.review.rating,
      comment: r.review.comment,
      createdAt: r.review.createdAt,
      reviewerName: r.borrower?.name || 'Neighbor',
    }));

    const avgRating =
      reviews.length > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
        : null;

    res.json({
      item: {
        ...item,
        id: item._id.toString(),
        rating: { avg: avgRating, count: reviews.length },
        activeBorrow: activeLoan || null,
      },
      reviews,
      myActiveRequest: myActiveRequest ? { ...myActiveRequest, id: myActiveRequest._id.toString() } : null,
    });
  } catch {
    res.status(404).json({ error: 'Item not found.' });
  }
});

// POST /api/uploads (multipart/form-data image upload)
router.post('/uploads', protect, uploadImageMiddleware.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select an image file to upload.' });
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

// POST /api/items (Lender adds item - supports JSON or multipart/form-data with image)
router.post('/items', protect, requireLenderCapability, uploadImageMiddleware.single('image'), async (req, res) => {
  try {
    const {
      title,
      itemType,
      category,
      authorOrBrand = '',
      condition = 'Good',
      description,
      location,
      pickupNotes = '',
      maxLoanDays = 14,
      imageUrl = '',
    } = req.body || {};

    if (!title || !String(title).trim()) return res.status(400).json({ error: 'Title is required.' });
    if (!['book', 'household'].includes(itemType)) {
      return res.status(400).json({ error: 'Item type must be book or household.' });
    }
    if (!category || !String(category).trim()) return res.status(400).json({ error: 'Category is required.' });
    if (!description || !String(description).trim()) {
      return res.status(400).json({ error: 'Description is required.' });
    }

    const finalImageUrl = req.file ? `/uploads/${req.file.filename}` : String(imageUrl || '').trim();
    const finalLocation = String(location || req.user.location).trim();
    const loanDays = Math.min(60, Math.max(1, Number(maxLoanDays) || 14));

    const item = await Item.create({
      owner: req.user._id,
      title: String(title).trim(),
      itemType,
      category: String(category).trim(),
      authorOrBrand: String(authorOrBrand).trim(),
      condition: ['Like New', 'Good', 'Well-Loved'].includes(condition) ? condition : 'Good',
      description: String(description).trim(),
      location: finalLocation,
      pickupNotes: String(pickupNotes).trim(),
      maxLoanDays: loanDays,
      imageUrl: finalImageUrl,
      status: 'available',
    });

    await item.populate('owner', 'name location avatarColor accountMode');
    res.status(201).json({ item: { ...item.toObject(), id: item._id.toString() } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not create item.' });
  }
});

// PUT /api/items/:id (Lender edits own item)
router.put('/items/:id', protect, uploadImageMiddleware.single('image'), async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (item.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to edit this item.' });
    }

    const {
      title,
      category,
      authorOrBrand,
      condition,
      description,
      location,
      pickupNotes,
      maxLoanDays,
      imageUrl,
      status,
    } = req.body || {};

    if (title !== undefined && String(title).trim()) item.title = String(title).trim();
    if (category !== undefined && String(category).trim()) item.category = String(category).trim();
    if (authorOrBrand !== undefined) item.authorOrBrand = String(authorOrBrand).trim();
    if (condition && ['Like New', 'Good', 'Well-Loved'].includes(condition)) item.condition = condition;
    if (description !== undefined && String(description).trim()) item.description = String(description).trim();
    if (location !== undefined && String(location).trim()) item.location = String(location).trim();
    if (pickupNotes !== undefined) item.pickupNotes = String(pickupNotes).trim();
    if (maxLoanDays !== undefined) item.maxLoanDays = Math.min(60, Math.max(1, Number(maxLoanDays) || 14));

    if (req.file) {
      item.imageUrl = `/uploads/${req.file.filename}`;
    } else if (imageUrl !== undefined) {
      item.imageUrl = String(imageUrl).trim();
    }

    if (status && ['available', 'paused'].includes(status)) {
      if (item.status === 'borrowed') {
        return res.status(400).json({ error: 'Cannot pause or mark available while item is actively borrowed.' });
      }
      item.status = status;
    }

    await item.save();
    await item.populate('owner', 'name location avatarColor accountMode');
    res.json({ item: { ...item.toObject(), id: item._id.toString() } });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not update item.' });
  }
});

// DELETE /api/items/:id
router.delete('/items/:id', protect, async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (item.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this item.' });
    }

    const activeLoan = await BorrowRequest.findOne({
      item: item._id,
      status: { $in: ['accepted', 'borrowed'] },
    });
    if (activeLoan && req.user.role !== 'admin') {
      return res.status(400).json({ error: 'Cannot delete an item with an active loan.' });
    }

    await BorrowRequest.deleteMany({ item: item._id });
    await item.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not delete item.' });
  }
});

export default router;
