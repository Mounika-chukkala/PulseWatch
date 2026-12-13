const { z } = require('zod');

const slugSchema = z.object({
  params: z.object({
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid status page'),
  }),
});

module.exports = { slugSchema };
