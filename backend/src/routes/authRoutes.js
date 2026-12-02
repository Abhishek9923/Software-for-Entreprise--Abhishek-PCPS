/**
 * Authentication & Virtual Identity Routes
 */
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/logout', optionalAuthMiddleware, authController.logout);
router.get('/me', authMiddleware, authController.getMe);
router.get('/session', authMiddleware, authController.getSessionInfo);
router.put('/profile', authMiddleware, authController.updateProfile);
router.post('/change-password', authMiddleware, authController.changePassword);

module.exports = router;
