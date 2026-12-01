import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true, enum: ['security', 'email', 'account', 'system'], index: true },
  title: { type: String, required: true, maxlength: 200 },
  message: { type: String, required: true, maxlength: 2000 },
  read: { type: Boolean, default: false, index: true }
}, { timestamps: { createdAt: true, updatedAt: false } });

notificationSchema.index({ userId: 1, createdAt: -1 });

export function createNotificationModel(connection) {
  if (connection.models.Notification) return connection.models.Notification;
  return connection.model('Notification', notificationSchema);
}
