import mongoose from "mongoose";

export class ServiceError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}

export const requireObjectId = (value, label) => {
  if (!mongoose.isValidObjectId(value)) {
    throw new ServiceError(400, `${label} is invalid`);
  }
  return value;
};

export const requirePayloadObject = (payload) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ServiceError(400, "Request body must be a JSON object");
  }
  return payload;
};

export const sendControllerError = (res, error, fallbackMessage) => {
  const statusCode = error.statusCode
    || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 0)
    || (error.code === 11000 ? 409 : 500);

  return res.status(statusCode).json({
    message: statusCode >= 500 ? fallbackMessage : error.message,
  });
};
