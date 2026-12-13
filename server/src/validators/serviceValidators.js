const { z } = require('zod');
const { objectId } = require('../middleware/validate');

const serviceBody = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).max(2048),
  method: z.enum(['GET', 'HEAD']).default('GET'),
  intervalSec: z.coerce.number().int().min(30).max(3600).default(60),
  timeoutMs: z.coerce.number().int().min(1000).max(30000).default(5000),
  expectedStatus: z.coerce.number().int().min(100).max(599).default(200),
  isPublic: z.boolean().default(false),
});

const idParams = z.object({
  id: objectId,
});

const createServiceSchema = z.object({
  body: serviceBody,
});

const updateServiceSchema = z.object({
  params: idParams,
  body: serviceBody,
});

const idSchema = z.object({
  params: idParams,
});

const rangeQuery = z.object({
  range: z.enum(['1h', '24h', '7d']).default('24h'),
});

const checksSchema = z.object({
  params: idParams,
  query: rangeQuery,
});

const statsSchema = checksSchema;

module.exports = {
  createServiceSchema,
  updateServiceSchema,
  idSchema,
  checksSchema,
  statsSchema,
};
