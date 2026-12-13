const { z } = require('zod');
const { objectId } = require('../middleware/validate');

const listSchema = z.object({
  query: z.object({
    status: z.enum(['open', 'resolved']).optional(),
    service: objectId.optional(),
  }),
});

const idSchema = z.object({
  params: z.object({
    id: objectId,
  }),
});

const noteSchema = z.object({
  params: z.object({
    id: objectId,
  }),
  body: z.object({
    text: z.string().trim().min(1).max(1000),
  }),
});

module.exports = { listSchema, idSchema, noteSchema };
