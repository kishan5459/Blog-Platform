import { body, param, query } from 'express-validator';

import User from '@/models/user';

import type { Meta } from 'express-validator';

export const pageRules = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be 0 or more'),
];

export const mongoId = (name: string) =>
  param(name).isMongoId().withMessage(`Invalid ${name}`);

export const emailRule = () =>
  body('email')
    .isString()
    .withMessage('Email is required')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isLength({ max: 50 })
    .withMessage('Email must be less than 50 characters')
    .isEmail()
    .withMessage('Invalid email address');

// bcrypt only reads the first 72 bytes
export const passwordRule = (field = 'password') =>
  body(field)
    .isString()
    .withMessage('Password is required')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .isLength({ max: 72 })
    .withMessage('Password must be at most 72 characters long');

/** Reject a value that belongs to another account. */
export const isFree =
  (field: 'email' | 'username') =>
  async (value: string, { req }: Meta) => {
    const { userId } = req as Express.Request;
    const search = field === 'email' ? value.toLowerCase() : value;
    const taken = await User.exists({
      [field]: search,
      // set when a signed-in user edits their own profile
      ...(userId && { _id: { $ne: userId } }),
    });
    if (taken) throw new Error(`This ${field} is already in use`);
  };
