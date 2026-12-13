const { z } = require('zod');
const { objectId } = require('../middleware/validate');

const idSchema = z.object({
  params: z.object({
    id: objectId,
  }),
});

module.exports = { idSchema };
