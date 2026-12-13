export function toTeacherDto(user) {
  return {
    id: String(user._id ?? user.id),
    fullName: user.fullName,
    email: user.email,
    subject: user.subject,
    specialization: user.specialization,
    educationLevel: user.educationLevel,
    createdAt: new Date(user.createdAt).toISOString(),
    updatedAt: new Date(user.updatedAt).toISOString(),
  };
}
