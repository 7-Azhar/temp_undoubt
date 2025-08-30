const express = require('express');
const Doubt = require('../models/Doubt');
const Room = require('../models/Room'); // Import Room model
const UserRoom = require('../models/UserRoom'); // Import UserRoom model

console.log('🔧 Routes file is loading...');
console.log('📦 Models imported:', { Doubt: !!Doubt, Room: !!Room, UserRoom: !!UserRoom });

const router = express.Router();

console.log('🚀 Router created, registering routes...');

// room create karne ke liye route
router.post('/rooms', async (req, res) => {
  console.log('📝 POST /rooms called');
  const { roomId, hostId, hostEmail, topic } = req.body;
  
  console.log('Backend: Creating room with data', { roomId, hostId, hostEmail, topic });
  
  if (!roomId || !hostId || !hostEmail) {
    console.log('Backend: Missing required fields', { roomId: !!roomId, hostId: !!hostId, hostEmail: !!hostEmail });
    return res.status(400).send({ message: 'Room ID, host ID, and host email are required' });
  }
  
  try {
    const room = new Room({ roomId, hostId, hostEmail, topic });
    await room.save();
    
    // Add host to UserRoom model so they appear in their profile
    const userRoom = new UserRoom({
      userId: hostId,
      roomId: roomId,
      role: 'host',
      joinedAt: new Date(),
      lastActivity: new Date()
    });
    await userRoom.save();
    
    console.log('Backend: Room created successfully', room);
    res.status(201).send({ message: 'Room created', room });
  } catch (error) {
    console.error('Backend: Failed to create room:', error);
    res.status(500).send({ message: 'Failed to create room', error: error.message });
  }
});

// doubt submit karne ke liye route
router.post('/doubts', async (req, res) => {
  console.log('📝 POST /doubts called');
  const { roomId, text, user } = req.body;
  const doubt = new Doubt({ roomId, text, user, upvotes: 0, upvotedBy: [], answered: false });
  await doubt.save();
  res.status(201).send(doubt);
});

// room se doubts ko lane ke liye route
router.get('/rooms/:roomId/doubts', async (req, res) => {
  console.log('📖 GET /rooms/:roomId/doubts called');
  const { roomId } = req.params;
  const doubts = await Doubt.find({ roomId });
  res.status(200).send(doubts);
});

// Check if user is host of a room
router.get('/rooms/:roomId/host/:userId', async (req, res) => {
  console.log('🔍 GET /rooms/:roomId/host/:userId called');
  const { roomId, userId } = req.params;
  
  console.log('Backend: Checking host status', { roomId, userId });
  
  try {
    const room = await Room.findOne({ roomId });
    console.log('Backend: Found room', room);
    
    if (!room) {
      console.log('Backend: Room not found');
      return res.status(404).send({ message: 'Room not found' });
    }
    
    const isHost = room.hostId === userId;
    console.log('Backend: Host comparison', { roomHostId: room.hostId, userId, isHost });
    
    res.status(200).send({ isHost, room });
  } catch (error) {
    console.error('Backend: Error checking host status:', error);
    res.status(500).send({ message: 'Failed to check host status', error: error.message });
  }
});

// room close karne ke liye route
router.delete('/rooms/:roomId', async (req, res) => {
  console.log('🔒 DELETE /rooms/:roomId called');
  const { roomId } = req.params;
  try {
    // Mark room as closed instead of deleting to preserve history
    await Room.findOneAndUpdate(
      { roomId },
      { closed: true, closedAt: new Date() }
    );
    // Keep doubts for history
    res.status(200).send({ message: 'Room closed successfully' });
  } catch (error) {
    res.status(500).send({ message: 'Failed to close room', error: error.message });
  }
});

// fetch all doubts
router.get('/doubts', async (req, res) => {
  console.log('📚 GET /doubts called');
  const doubts = await Doubt.find();
  res.status(200).send(doubts);
});

// Check if room exists
router.get('/rooms/:roomId', async (req, res) => {
  console.log('🔍 GET /rooms/:roomId called');
  const { roomId } = req.params;
  try {
    const room = await Room.findOne({ roomId });
    if (!room) {
      return res.status(404).send({ exists: false });
    }
    res.status(200).send({ exists: true, room });
  } catch (e) {
    res.status(500).send({ message: 'Failed to fetch room', error: e.message });
  }
});

// Get rooms hosted by a user
router.get('/rooms/user/:userId/hosted', async (req, res) => {
  console.log('👑 GET /rooms/user/:userId/hosted called');
  const { userId } = req.params;
  try {
    const rooms = await Room.find({ hostId: userId }).sort({ createdAt: -1 });
    res.status(200).send(rooms);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch hosted rooms', error: error.message });
  }
});

// Get rooms where user participated (using UserRoom model)
router.get('/rooms/user/:userId/participated', async (req, res) => {
  console.log('👥 GET /rooms/user/:userId/participated called');
  const { userId } = req.params;
  try {
    // Find all rooms where user participated as participant
    const userRooms = await UserRoom.find({ 
      userId, 
      role: 'participant' 
    }).sort({ lastActivity: -1 });
    
    // Get room details for these rooms
    const roomIds = userRooms.map(ur => ur.roomId);
    const rooms = await Room.find({
      roomId: { $in: roomIds }
    }).sort({ createdAt: -1 });
    
    res.status(200).send(rooms);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch participated rooms', error: error.message });
  }
});

// Get all rooms for a user (both hosted and participated)
router.get('/rooms/user/:userId/all', async (req, res) => {
  console.log('🏠 GET /rooms/user/:userId/all called');
  const { userId } = req.params;
  try {
    // Get all user rooms with roles
    const userRooms = await UserRoom.find({ userId }).sort({ lastActivity: -1 });
    
    // Get room details for all rooms
    const roomIds = userRooms.map(ur => ur.roomId);
    const rooms = await Room.find({
      roomId: { $in: roomIds }
    }).sort({ createdAt: -1 });
    
    // Combine room data with user role information and doubt counts
    const roomsWithRoles = await Promise.all(rooms.map(async (room) => {
      const userRoom = userRooms.find(ur => ur.roomId === room.roomId);
      
      // Get detailed doubt statistics for this room
      const [totalDoubts, answeredDoubts, unansweredDoubts] = await Promise.all([
        Doubt.countDocuments({ roomId: room.roomId }),
        Doubt.countDocuments({ roomId: room.roomId, answered: true }),
        Doubt.countDocuments({ roomId: room.roomId, answered: false })
      ]);
      
      return {
        ...room.toObject(),
        userRole: userRoom.role,
        joinedAt: userRoom.joinedAt,
        lastActivity: userRoom.lastActivity,
        doubtCount: totalDoubts,
        answeredCount: answeredDoubts,
        unansweredCount: unansweredDoubts
      };
    }));
    
    res.status(200).send(roomsWithRoles);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch user rooms', error: error.message });
  }
});

// Get unanswered doubts for a room (for host to answer post-session)
router.get('/rooms/:roomId/unanswered-doubts', async (req, res) => {
  console.log('❓ GET /rooms/:roomId/unanswered-doubts called');
  const { roomId } = req.params;
  const { hostId } = req.query;
  
  try {
    // Verify the user is the host of this room
    const room = await Room.findOne({ roomId });
    if (!room) {
      return res.status(404).send({ message: 'Room not found' });
    }
    
    if (room.hostId !== hostId) {
      return res.status(403).send({ message: 'Only the host can view unanswered doubts' });
    }
    
    // Get all unanswered doubts for this room
    const unansweredDoubts = await Doubt.find({ 
      roomId, 
      answered: false 
    }).sort({ upvotes: -1, createdAt: 1 }); // Sort by upvotes (most popular first) then by creation time
    
    res.status(200).send(unansweredDoubts);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch unanswered doubts', error: error.message });
  }
});

// Answer a doubt (can be done during or after session)
router.post('/doubts/:doubtId/answer', async (req, res) => {
  console.log('💬 POST /doubts/:doubtId/answer called');
  const { doubtId } = req.params;
  const { roomId, hostId, answer, answerType = 'live' } = req.body;
  
  try {
    // Verify the user is the host of this room
    const room = await Room.findOne({ roomId });
    if (!room) {
      return res.status(404).send({ message: 'Room not found' });
    }
    
    if (room.hostId !== hostId) {
      return res.status(403).send({ message: 'Only the host can answer doubts' });
    }
    
    // Find and update the doubt
    const doubt = await Doubt.findOne({ id: doubtId, roomId });
    if (!doubt) {
      return res.status(404).send({ message: 'Doubt not found' });
    }
    
    // Update the doubt with the answer
    doubt.answered = true;
    doubt.answer = answer;
    doubt.answeredAt = new Date();
    doubt.answeredBy = hostId;
    doubt.answerType = answerType; // 'live' or 'post-session'
    
    await doubt.save();
    
    res.status(200).send({ 
      message: 'Doubt answered successfully', 
      doubt,
      isPostSession: answerType === 'post-session'
    });
  } catch (error) {
    res.status(500).send({ message: 'Failed to answer doubt', error: error.message });
  }
});

// Get doubt details with answer (for participants to view)
router.get('/doubts/:doubtId', async (req, res) => {
  console.log('📖 GET /doubts/:doubtId called');
  const { doubtId } = req.params;
  const { roomId } = req.query;
  
  try {
    const doubt = await Doubt.findOne({ id: doubtId, roomId });
    if (!doubt) {
      return res.status(404).send({ message: 'Doubt not found' });
    }
    
    res.status(200).send(doubt);
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch doubt', error: error.message });
  }
});

// Get all doubts for a room with answers (for closed room viewing)
router.get('/rooms/:roomId/doubts-with-answers', async (req, res) => {
  console.log('📚 GET /rooms/:roomId/doubts-with-answers called');
  const { roomId } = req.params;
  
  try {
    const doubts = await Doubt.find({ roomId }).sort({ createdAt: 1 });
    
    // Group doubts by answered status
    const answeredDoubts = doubts.filter(d => d.answered);
    const unansweredDoubts = doubts.filter(d => !d.answered);
    
    res.status(200).send({
      answered: answeredDoubts,
      unanswered: unansweredDoubts,
      total: doubts.length,
      answeredCount: answeredDoubts.length,
      unansweredCount: unansweredDoubts.length
    });
  } catch (error) {
    res.status(500).send({ message: 'Failed to fetch doubts with answers', error: error.message });
  }
});

// Create test doubt for debugging
router.post('/debug/create-test-doubt', async (req, res) => {
  console.log('🐛 DEBUG: POST /debug/create-test-doubt called');
  const { roomId, hostId } = req.body;
  
  try {
    // First check if room exists
    const room = await Room.findOne({ roomId });
    if (!room) {
      return res.status(404).send({ message: 'Room not found' });
    }
    
    // Create a test doubt
    const testDoubt = new Doubt({
      roomId: roomId,
      id: `test-doubt-${Date.now()}`,
      text: 'This is a test doubt for debugging purposes. Please answer this doubt.',
      user: 'Test User',
      upvotes: 1,
      upvotedBy: ['test-user'],
      answered: false,
      answer: null,
      answeredAt: null,
      answeredBy: null,
      answerType: null
    });
    
    await testDoubt.save();
    console.log('🐛 DEBUG: Created test doubt:', testDoubt);
    
    res.status(201).send({ 
      message: 'Test doubt created successfully', 
      doubt: testDoubt 
    });
  } catch (error) {
    console.error('🐛 DEBUG: Error creating test doubt:', error);
    res.status(500).send({ message: 'Failed to create test doubt', error: error.message });
  }
});

console.log('✅ All routes registered successfully.');
module.exports = router;
