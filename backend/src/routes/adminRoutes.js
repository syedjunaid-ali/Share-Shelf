import express from 'express';
import { User } from '../models/User.js';
import { Item } from '../models/Item.js';
import { BorrowRequest } from '../models/BorrowRequest.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.use(protect, requireAdmin);

// GET /api/admin/overview
router.get('/overview', async (_req, res) => {
  try {
    const [totalUsers, suspendedUsers, totalItems, availableItems, activeLoans, completedLoans, pendingRequests] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ isSuspended: true }),
        Item.countDocuments(),
        Item.countDocuments({ status: 'available' }),
        BorrowRequest.countDocuments({ status: { $in: ['accepted', 'borrowed'] } }),
        BorrowRequest.countDocuments({ status: 'returned' }),
        BorrowRequest.countDocuments({ status: 'pending' }),
      ]);

    res.json({
      totalUsers,
      suspendedUsers,
      totalItems,
      availableItems,
      activeLoans,
      completedLoans,
      pendingRequests,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load admin overview.' });
  }
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const filter = q
      ? {
          $or: [
            { name: new RegExp(q, 'i') },
            { email: new RegExp(q, 'i') },
            { location: new RegExp(q, 'i') },
          ],
        }
      : {};

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    const itemCounts = await Item.aggregate([
      { $group: { _id: '$owner', count: { $sum: 1 } } },
    ]);
    const itemMap = new Map(itemCounts.map((c) => [c._id.toString(), c.count]));

    res.json({
      users: users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        role: u.role,
        accountMode: u.accountMode,
        location: u.location,
        avatarColor: u.avatarColor,
        isSuspended: u.isSuspended,
        itemsCount: itemMap.get(u._id.toString()) || 0,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load users.' });
  }
});

// PATCH /api/admin/users/:id (toggle suspend, role, or accountMode)
router.patch('/users/:id', async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });

    if (target._id.toString() === req.user._id.toString() && req.body.isSuspended === true) {
      return res.status(400).json({ error: 'You cannot suspend your own admin account.' });
    }

    if (typeof req.body.isSuspended === 'boolean') target.isSuspended = req.body.isSuspended;
    if (req.body.role && ['user', 'admin'].includes(req.body.role)) {
      if (target._id.toString() === req.user._id.toString() && req.body.role !== 'admin') {
        return res.status(400).json({ error: 'You cannot demote yourself.' });
      }
      target.role = req.body.role;
    }
    if (req.body.accountMode && ['both', 'lender', 'borrower'].includes(req.body.accountMode)) {
      target.accountMode = req.body.accountMode;
    }

    await target.save();
    res.json({
      user: {
        id: target._id.toString(),
        name: target.name,
        email: target.email,
        role: target.role,
        accountMode: target.accountMode,
        location: target.location,
        isSuspended: target.isSuspended,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not update user.' });
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot delete your own admin account.' });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const userItems = await Item.find({ owner: target._id }).select('_id');
    const itemIds = userItems.map((i) => i._id);
    await BorrowRequest.deleteMany({
      $or: [{ borrower: target._id }, { lender: target._id }, { item: { $in: itemIds } }],
    });
    await Item.deleteMany({ owner: target._id });
    await target.deleteOne();

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not delete user.' });
  }
});

// GET /api/admin/items
router.get('/items', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const filter = q
      ? {
          $or: [
            { title: new RegExp(q, 'i') },
            { category: new RegExp(q, 'i') },
            { location: new RegExp(q, 'i') },
          ],
        }
      : {};

    const items = await Item.find(filter)
      .populate('owner', 'name email location')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      items: items.map((i) => ({
        ...i,
        id: i._id.toString(),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load items.' });
  }
});

// DELETE /api/admin/items/:id
router.delete('/items/:id', async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    await BorrowRequest.deleteMany({ item: item._id });
    await item.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not delete item.' });
  }
});

// GET /api/admin/requests
router.get('/requests', async (_req, res) => {
  try {
    const requests = await BorrowRequest.find()
      .populate('item', 'title itemType')
      .populate('borrower', 'name email')
      .populate('lender', 'name email')
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    res.json({
      requests: requests.map((r) => ({ ...r, id: r._id.toString() })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to load requests.' });
  }
});

export default router;
