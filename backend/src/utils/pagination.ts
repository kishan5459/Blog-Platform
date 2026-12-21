import config from '@/config';

import type { Request } from 'express';

/** Page size and offset; the route has already validated the range. */
export const pagination = (req: Request) => ({
  limit: Number(req.query.limit) || config.defaultResLimit,
  offset: Number(req.query.offset) || config.defaultResOffset,
});
