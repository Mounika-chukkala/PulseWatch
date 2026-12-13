const { z } = require('zod');

const credentials = {
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
};

const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(80),
    ...credentials,
  }),
});

const loginSchema = z.object({
  body: z.object(credentials),
});

const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().trim().min(20).max(200),
  }),
});

module.exports = { registerSchema, loginSchema, refreshSchema };
