const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth');
const { listNotifications, markRead, unreadCount } = require('../controllers/notificationController');

// A notification belongs to one customer, so every route here is behind requireAuth and
// every query underneath re-asserts `user_id = ?` in its WHERE clause.
router.get('/notifications', requireAuth, listNotifications);
// State-changing -> POST, never GET (project rule).
router.post('/notifications/:id/read', requireAuth, markRead);
router.get('/api/notifications/unread-count', requireAuth, unreadCount);

module.exports = router;
