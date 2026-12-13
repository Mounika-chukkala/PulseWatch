const express = require('express');
const notificationController = require('../controllers/notificationController');
const { validate } = require('../middleware/validate');
const validators = require('../validators/notificationValidators');

const router = express.Router();

router.get('/', notificationController.list);
router.post('/read', notificationController.markAllRead);
router.post('/:id/read', validate(validators.idSchema), notificationController.markRead);

module.exports = router;
