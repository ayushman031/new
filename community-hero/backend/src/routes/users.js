const express = require('express');
const router = express.Router();

// Placeholder user routes
// To be implemented: registration, login, profile management

router.get('/profile', (req, res) => {
  res.json({ message: 'User profile endpoint - to be implemented' });
});

module.exports = router;
