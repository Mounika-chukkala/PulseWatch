const express = require('express');
const serviceController = require('../controllers/serviceController');
const { validate } = require('../middleware/validate');
const validators = require('../validators/serviceValidators');

const router = express.Router();

router.get('/', serviceController.list);
router.post('/', validate(validators.createServiceSchema), serviceController.create);
router.get('/:id/checks', validate(validators.checksSchema), serviceController.checks);
router.get('/:id/stats', validate(validators.statsSchema), serviceController.stats);
router.patch('/:id/pause', validate(validators.idSchema), serviceController.pause);
router.get('/:id', validate(validators.idSchema), serviceController.get);
router.put('/:id', validate(validators.updateServiceSchema), serviceController.update);
router.delete('/:id', validate(validators.idSchema), serviceController.remove);

module.exports = router;
