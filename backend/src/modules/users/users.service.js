import { notFoundError } from '../../shared/errors/app-error.js';
import { UserModel } from './user.model.js';
import { toTeacherDto } from './user.dto.js';

export function createUsersService() {
  return {
    async getProfile(userId) {
      const user = await UserModel.findById(userId).lean();
      if (!user) {
        throw notFoundError('Teacher profile not found.');
      }
      return toTeacherDto(user);
    },

    async updateProfile(userId, updates) {
      const allowedUpdates = {};
      for (const key of ['fullName', 'subject', 'specialization', 'educationLevel']) {
        if (updates[key] !== undefined) {
          allowedUpdates[key] = updates[key];
        }
      }

      const user =
        Object.keys(allowedUpdates).length === 0
          ? await UserModel.findById(userId).lean()
          : await UserModel.findByIdAndUpdate(
              userId,
              { $set: allowedUpdates },
              { new: true, runValidators: true }
            ).lean();

      if (!user) {
        throw notFoundError('Teacher profile not found.');
      }

      return toTeacherDto(user);
    },
  };
}
