import mongoose from 'mongoose';

const authSessionSchema = new mongoose.Schema(
  {
    jti: {
      type: String,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'AuthSessions',
  }
);

authSessionSchema.index({ jti: 1 }, { unique: true });
authSessionSchema.index({ userId: 1, revokedAt: 1 });
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSessionModel =
  mongoose.models.AuthSession || mongoose.model('AuthSession', authSessionSchema);
