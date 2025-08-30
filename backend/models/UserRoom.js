const mongoose = require('mongoose');

const userRoomSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
  },
  roomId: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ['host', 'participant'],
    required: true,
  },
  joinedAt: {
    type: Date,
    default: Date.now,
  },
  lastActivity: {
    type: Date,
    default: Date.now,
  },
});

// Compound index to ensure unique user-room combinations
userRoomSchema.index({ userId: 1, roomId: 1 }, { unique: true });

const UserRoom = mongoose.model('UserRoom', userRoomSchema);

module.exports = UserRoom;