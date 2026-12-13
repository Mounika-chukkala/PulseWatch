const express = require('express');
const incidentController = require('../controllers/incidentController');
const { validate } = require('../middleware/validate');
const validators = require('../validators/incidentValidators');

const router = express.Router();

router.get('/', validate(validators.listSchema), incidentController.list);
router.post('/:id/notes', validate(validators.noteSchema), incidentController.addNote);
router.get('/:id', validate(validators.idSchema), incidentController.get);

module.exports = router;
