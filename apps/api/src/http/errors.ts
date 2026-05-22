import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';
import { ApiError } from './api-error.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      message: `Route not found: ${req.method} ${req.originalUrl}`
    }
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message
      }
    });
    return;
  }

  if (err instanceof ZodError) {
    const issueSummary = err.issues
      .map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join('.') : 'body';
        return `${path}: ${issue.message}`;
      })
      .join('; ');

    res.status(400).json({
      error: {
        message: issueSummary ? `Validation failed: ${issueSummary}` : 'Validation failed',
        issues: err.issues
      }
    });
    return;
  }

  logger.error({ err }, 'Unhandled API error');
  res.status(500).json({
    error: {
      message: 'Internal server error'
    }
  });
};
