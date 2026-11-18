// sanitize.js — Input sanitization helper for preventing XSS
import mongoose from 'mongoose';

// Input sanitization helpers — validate ObjectIds and reject unexpected types.
// Checks whether a value is a valid MongoDB ObjectId string
export const isValidObjectId = (value) =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);

// Converts a valid ObjectId string to a Mongoose ObjectId, or returns null
export const sanitizeObjectId = (value) =>
  isValidObjectId(value) ? new mongoose.Types.ObjectId(value) : null;

// Throws a 400 error if value is neither null/undefined nor a string
export const rejectNonString = (value) => {
  if (value !== null && value !== undefined && typeof value !== 'string') {
    throw Object.assign(new Error('Invalid input type'), { status: 400 });
  }
  return value;
};

// Throws a 400 error if value is not a valid ObjectId, otherwise returns the ObjectId
export const rejectNonObjectId = (value) => {
  if (!isValidObjectId(value)) {
    throw Object.assign(new Error('Invalid ID'), { status: 400 });
  }
  return sanitizeObjectId(value);
};
