const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/authMiddleware');

// Public routes (no authentication required)
router.get('/nearby', reportController.getNearbyReports);
router.get('/heatmap', reportController.getHeatmapData);
router.get('/:id', reportController.getReportById);

// Protected routes (authentication required)
router.post(
  '/',
  authMiddleware.optional, // Optional auth for reporting
  (req, res, next) => {
    req.upload.array('images', 5)(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: 'Upload failed', message: err.message });
      }
      next();
    });
  },
  reportController.createReport
);

// Routes requiring authentication
router.post('/:id/verify', authMiddleware.required, reportController.verifyReport);
router.patch('/:id/status', authMiddleware.required, reportController.updateReportStatus);
router.delete('/:id', authMiddleware.required, reportController.deleteReport);

module.exports = router;
