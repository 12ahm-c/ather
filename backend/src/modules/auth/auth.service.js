import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  credentialInvalidError,
  duplicateEmailError,
  invalidCredentialsError,
} from '../../shared/errors/app-error.js';
import { UserModel } from '../users/user.model.js';
import { toTeacherDto } from '../users/user.dto.js';
import { AuthSessionModel } from './auth-session.model.js';
import { PasswordResetTokenModel } from './password-reset-token.model.js';

function hashOpaqueToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function createAuthService({ config, recoveryDelivery, logger }) {
  return {
    async register({ fullName, email, password, subject, specialization, educationLevel }) {
      const normalizedEmail = email.trim().toLowerCase();

      const existing = await UserModel.exists({ email: normalizedEmail });
      if (existing) {
        throw duplicateEmailError();
      }

      const passwordHash = await bcrypt.hash(password, config.auth.bcryptRounds);

      try {
        const created = await UserModel.create({
          fullName,
          email: normalizedEmail,
          passwordHash,
          subject,
          specialization,
          educationLevel,
        });

        return {
          user: toTeacherDto(created),
        };
      } catch (error) {
        if (error?.code === 11000) {
          throw duplicateEmailError();
        }
        throw error;
      }
    },

    async login({ email, password }) {
      const normalizedEmail = email.trim().toLowerCase();
      const user = await UserModel.findOne({ email: normalizedEmail }).select('+passwordHash');

      if (!user) {
        throw invalidCredentialsError();
      }

      const matches = await bcrypt.compare(password, user.passwordHash);
      if (!matches) {
        throw invalidCredentialsError();
      }

      const jti = crypto.randomUUID();
      const credential = jwt.sign(
        { sub: String(user._id), jti },
        config.auth.jwtSecret,
        {
          algorithm: 'HS256',
          expiresIn: config.auth.tokenTtl,
        }
      );

      const decoded = jwt.decode(credential);
      const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000)
        : new Date(Date.now() + 24 * 60 * 60 * 1000);

      await AuthSessionModel.create({
        jti,
        userId: user._id,
        expiresAt,
      });

      return {
        user: toTeacherDto(user),
        credential,
      };
    },

    async verifyCredential(credential) {
      let payload;
      try {
        payload = jwt.verify(credential, config.auth.jwtSecret, {
          algorithms: ['HS256'],
        });
      } catch {
        throw credentialInvalidError();
      }

      if (!payload || typeof payload !== 'object' || !payload.sub || !payload.jti) {
        throw credentialInvalidError();
      }

      const session = await AuthSessionModel.findOne({
        jti: payload.jti,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean();

      if (!session) {
        throw credentialInvalidError();
      }

      const user = await UserModel.findById(payload.sub).lean();
      if (!user) {
        throw credentialInvalidError();
      }

      return {
        user: toTeacherDto(user),
        sessionId: payload.jti,
      };
    },

    async logout({ sessionId, userId }) {
      if (!sessionId) {
        return;
      }
      await AuthSessionModel.updateOne(
        { jti: sessionId, userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    },

    async requestPasswordRecovery({ email }) {
      const normalizedEmail = email.trim().toLowerCase();
      const user = await UserModel.findOne({ email: normalizedEmail }).lean();

      if (user) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = hashOpaqueToken(rawToken);
        const expiresAt = new Date(
          Date.now() + config.auth.resetTokenTtlMinutes * 60 * 1000
        );

        await PasswordResetTokenModel.create({
          tokenHash,
          userId: user._id,
          expiresAt,
        });

        await recoveryDelivery.sendPasswordReset({
          email: user.email,
          token: rawToken,
          expiresAt,
        });
      } else {
        logger?.info('auth.recovery.unknown_email_ignored');
      }

      return {
        message:
          'If an account with that email exists, password recovery instructions have been initiated.',
      };
    },

    async resetPassword({ token, newPassword }) {
      const tokenHash = hashOpaqueToken(token);
      const now = new Date();

      const consumedRecord = await PasswordResetTokenModel.findOneAndUpdate(
        {
          tokenHash,
          usedAt: null,
          expiresAt: { $gt: now },
        },
        {
          $set: { usedAt: now },
        },
        { new: true }
      );

      if (!consumedRecord) {
        throw credentialInvalidError('Recovery token is invalid or expired.');
      }

      const passwordHash = await bcrypt.hash(newPassword, config.auth.bcryptRounds);

      const updatedUser = await UserModel.findByIdAndUpdate(
        consumedRecord.userId,
        { $set: { passwordHash } },
        { new: true }
      );

      if (!updatedUser) {
        throw credentialInvalidError('Recovery token is invalid or expired.');
      }

      // Invalidate any other unused reset tokens and revoke active sessions
      await Promise.all([
        PasswordResetTokenModel.updateMany(
          { userId: consumedRecord.userId, usedAt: null },
          { $set: { usedAt: now } }
        ),
        AuthSessionModel.updateMany(
          { userId: consumedRecord.userId, revokedAt: null },
          { $set: { revokedAt: now } }
        ),
      ]);

      return {
        message: 'Password updated.',
      };
    },
  };
}
