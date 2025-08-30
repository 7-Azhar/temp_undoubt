const mongoose = require('mongoose');

const doubtSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
  },
  id: {
    type: String,
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
  user: {
    type: String,
    required: true,
  },
  upvotes: {
    type: Number,
    default: 0,
  },
  upvotedBy: [{
    type: String,
  }],
  answered: {
    type: Boolean,
    default: false,
  },
  // New fields for post-session answering
  answer: {
    type: String,
    default: null,
  },
  answeredAt: {
    type: Date,
    default: null,
  },
  answeredBy: {
    type: String,
    default: null,
  },
  // Track if doubt was answered during live session or post-session
  answerType: {
    type: String,
    enum: ['live', 'post-session', null],
    default: null,
  }
});

module.exports = mongoose.model('Doubt', doubtSchema);

