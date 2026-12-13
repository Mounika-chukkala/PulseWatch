const express = require('express');
const statusController = require('../controllers/statusController');
const { validate } = require('../middleware/validate');
const { slugSchema } = require('../validators/statusValidators');

const router = express.Router();

router.get('/:slug', validate(slugSchema), statusController.get);

module.exports = router;
