import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { FaHistory, FaUsers, FaCrown, FaEye, FaLock, FaUnlock, FaClock, FaCheckCircle, FaQuestionCircle, FaReply } from 'react-icons/fa';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axios from 'axios';
// PostSessionAnswering import removed as functionality is merged with ViewClosedRoomDoubts
import ViewClosedRoomDoubts from '../components/ViewClosedRoomDoubts';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const ProfilePage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [roomHistory, setRoomHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'hosted', 'participated'
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent', 'oldest', 'name', 'doubts'
  // PostSessionAnswering state removed as functionality is merged with ViewClosedRoomDoubts
  const [showViewClosedRoomDoubts, setShowViewClosedRoomDoubts] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);

  useEffect(() => {
    fetchRoomHistory();
  }, []);

  const fetchRoomHistory = async () => {
    try {
      setLoading(true);
      
      // Validate user ID exists
      if (!user?.id) {
        toast.error('User ID not found. Please log in again.');
        return;
      }
      
      // Fetch all rooms for the user with role information
      const response = await axios.get(`${API_BASE_URL}/rooms/user/${user.id}/all`);
      const roomsWithRoles = response.data.map(room => ({
        ...room,
        role: room.userRole || 'participant',
        status: room.closed ? 'closed' : 'active'
      }));

      setRoomHistory(roomsWithRoles);
    } catch (error) {
      console.error('Failed to fetch room history:', error);
      toast.error('Failed to load room history');
    } finally {
      setLoading(false);
    }
  };

  const handleViewRoom = (room) => {
    if (room.closed) {
      // For closed rooms, show all doubts with the ViewClosedRoomDoubts component
      // This now handles both viewing and answering functionality
      setSelectedRoom(room);
      setShowViewClosedRoomDoubts(true);
    } else {
      // For active rooms, navigate to the room page
      if (room.role === 'host') {
        navigate(`/host/${room.roomId}`);
      } else {
        navigate(`/room/${room.roomId}`);
      }
    }
  };

  // handlePostSessionAnswering functionality merged into handleViewRoom

  const handleAnswerSubmitted = (answeredDoubt) => {
    // Update the room's doubt count in local state
    setRoomHistory(prev => prev.map(room => {
      if (room.roomId === selectedRoom.roomId) {
        return {
          ...room,
          answeredCount: (room.answeredCount || 0) + (answeredDoubt.answeredCount || 1),
          unansweredCount: Math.max(0, (room.unansweredCount || 0) - (answeredDoubt.answeredCount || 1))
        };
      }
      return room;
    }));
    
    // Show success message
    if (answeredDoubt.answeredCount) {
      toast.success(`Successfully answered ${answeredDoubt.answeredCount} doubts! All participants have been notified.`);
    } else {
      toast.success(`Answer submitted for doubt from ${answeredDoubt.user}`);
    }
    
    // Return to profile view
    setShowViewClosedRoomDoubts(false);
    setSelectedRoom(null);
  };

  const getStatusIcon = (room) => {
    if (room.role === 'host') {
      return <FaCrown className="text-yellow-400" title="Host" />;
    }
    return <FaUsers className="text-blue-400" title="Participant" />;
  };

  const getStatusBadge = (room) => {
    if (room.closed) {
      return (
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
          <FaLock className="w-3 h-3 mr-1" />
          Closed
        </span>
      );
    }
    
    // Check if room has been active recently (within last 24 hours)
    const isRecentlyActive = room.lastActivity && 
      (new Date() - new Date(room.lastActivity)) < 24 * 60 * 60 * 1000;
    
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
        isRecentlyActive 
          ? 'bg-green-100 text-green-800' 
          : 'bg-yellow-100 text-yellow-800'
      }`}>
        <FaUnlock className="w-3 h-3 mr-1" />
        {isRecentlyActive ? 'Active' : 'Inactive'}
      </span>
    );
  };

  // Helper function to format time ago
  const getTimeAgo = (date) => {
    if (!date) return '';
    
    try {
      const now = new Date();
      const past = new Date(date);
      
      // Validate date
      if (isNaN(past.getTime())) return 'Invalid date';
      
      const diffInMs = now - past;
      const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
      const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
      const diffInMinutes = Math.floor(diffInMs / (1000 * 60));

      if (diffInDays > 0) return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`;
      if (diffInHours > 0) return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`;
      if (diffInMinutes > 0) return `${diffInMinutes} minute${diffInMinutes !== 1 ? 's' : ''} ago`;
      return 'Just now';
    } catch (error) {
      return 'Invalid date';
    }
  };

  // Helper function to safely format dates
  const formatDate = (date) => {
    if (!date) return 'N/A';
    try {
      const dateObj = new Date(date);
      if (isNaN(dateObj.getTime())) return 'Invalid date';
      return dateObj.toLocaleDateString();
    } catch (error) {
      return 'Invalid date';
    }
  };

  // Helper function to safely calculate percentage
  const calculatePercentage = (numerator, denominator) => {
    if (!denominator || denominator === 0) return 0;
    return Math.round((numerator / denominator) * 100);
  };

  const filteredAndSortedRooms = roomHistory
    .filter(room => {
      // Filter by tab
      if (activeTab === 'hosted') return room.role === 'host';
      if (activeTab === 'participated') return room.role === 'participant';
      return true;
    })
    .filter(room => {
      // Filter by search term
      if (!searchTerm) return true;
      const searchLower = searchTerm.toLowerCase();
      return (
        room.roomId.toLowerCase().includes(searchLower) ||
        (room.topic && room.topic.toLowerCase().includes(searchLower))
      );
    })
    .sort((a, b) => {
      // Sort by selected criteria
      switch (sortBy) {
        case 'recent':
          return new Date(b.createdAt) - new Date(a.createdAt);
        case 'oldest':
          return new Date(a.createdAt) - new Date(b.createdAt);
        case 'name':
          return (a.topic || '').localeCompare(b.topic || '');
        case 'doubts':
          return (b.doubtCount || 0) - (a.doubtCount || 0);
        default:
          return 0;
      }
    });

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-white text-lg">Loading profile...</p>
        </div>
      </div>
    );
  }

  // PostSessionAnswering component removed as functionality is merged with ViewClosedRoomDoubts

  // Show ViewClosedRoomDoubts component if active
  if (showViewClosedRoomDoubts && selectedRoom) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black">
        <div className="container mx-auto px-4 py-8">
          {/* Back Button */}
          <div className="mb-6">
            <button
              onClick={() => setShowViewClosedRoomDoubts(false)}
              className="inline-flex items-center px-4 py-2 text-gray-300 hover:text-white transition-colors"
            >
              ← Back to Profile
            </button>
          </div>
          
          <ViewClosedRoomDoubts
            roomId={selectedRoom.roomId}
            roomTopic={selectedRoom.topic}
            onAnswerSubmitted={handleAnswerSubmitted}
            onBack={() => setShowViewClosedRoomDoubts(false)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-gray-600 flex items-center justify-center mr-4">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-white text-2xl font-bold">
                  {user?.firstName?.charAt(0)?.toUpperCase() || 'U'}
                </span>
              )}
            </div>
            <div className="text-left">
              <h1 className="text-3xl font-bold text-white mb-2">
                {user?.firstName} {user?.lastName}
              </h1>
              <p className="text-gray-300">{user?.emailAddresses?.[0]?.emailAddress}</p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center border border-white/20">
            <FaCrown className="text-yellow-400 text-3xl mx-auto mb-3" />
            <h3 className="text-white text-lg font-semibold mb-2">Hosted Rooms</h3>
            <p className="text-3xl font-bold text-yellow-400">
              {roomHistory.filter(r => r.role === 'host').length}
            </p>
            <p className="text-gray-300 text-sm mt-1">
              {roomHistory.filter(r => r.role === 'host' && !r.closed).length} active
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center border border-white/20">
            <FaUsers className="text-blue-400 text-3xl mx-auto mb-3" />
            <h3 className="text-white text-lg font-semibold mb-2">Participated</h3>
            <p className="text-3xl font-bold text-blue-400">
              {roomHistory.filter(r => r.role === 'participant').length}
            </p>
            <p className="text-gray-300 text-sm mt-1">
              {roomHistory.filter(r => r.role === 'participant' && !r.closed).length} active
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center border border-white/20">
            <FaHistory className="text-purple-400 text-3xl mx-auto mb-3" />
            <h3 className="text-white text-lg font-semibold mb-2">Total Rooms</h3>
            <p className="text-3xl font-bold text-purple-400">{roomHistory.length}</p>
            <p className="text-gray-300 text-sm mt-1">
              {roomHistory.filter(r => !r.closed).length} active
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center border border-white/20">
            <FaQuestionCircle className="text-emerald-400 text-3xl mx-auto mb-3" />
            <h3 className="text-white text-lg font-semibold mb-2">Total Doubts</h3>
            <p className="text-3xl font-bold text-emerald-400">
              {roomHistory.reduce((sum, room) => sum + (room.doubtCount || 0), 0)}
            </p>
            <p className="text-gray-300 text-sm mt-1">
              {roomHistory.reduce((sum, room) => sum + (room.answeredCount || 0), 0)} answered
            </p>
          </div>
        </div>

        {/* Search and Sort Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6 justify-center items-center">
          {/* Search */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search rooms by ID or topic..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-orange-400 transition-colors w-64"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
              >
                ×
              </button>
            )}
          </div>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white focus:outline-none focus:border-orange-400 transition-colors"
          >
            <option value="recent">Most Recent</option>
            <option value="oldest">Oldest First</option>
            <option value="name">By Name</option>
            <option value="doubts">Most Doubts</option>
          </select>
        </div>

        {/* Tabs */}
        <div className="flex justify-center mb-6">
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-1 border border-white/20">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2 rounded-md transition-all duration-200 ${
                activeTab === 'all'
                  ? 'bg-orange-500 text-white shadow-lg'
                  : 'text-gray-300 hover:text-white hover:bg-white/20'
              }`}
            >
              All Rooms
            </button>
            <button
              onClick={() => setActiveTab('hosted')}
              className={`px-4 py-2 rounded-md transition-all duration-200 ${
                activeTab === 'hosted'
                  ? 'bg-orange-500 text-white shadow-lg'
                  : 'text-gray-300 hover:text-white hover:bg-white/20'
              }`}
            >
              Hosted
            </button>
            <button
              onClick={() => setActiveTab('participated')}
              className={`px-4 py-2 rounded-md transition-all duration-200 ${
                activeTab === 'participated'
                  ? 'bg-orange-500 text-white shadow-lg'
                  : 'text-gray-300 hover:text-white hover:bg-white/20'
              }`}
            >
              Participated
            </button>
          </div>
        </div>

        {/* Room History */}
        <div className="max-w-4xl mx-auto">
          {/* Results Counter */}
          <div className="mb-4 text-center">
            <p className="text-gray-300 text-sm">
              Showing {filteredAndSortedRooms.length} of {roomHistory.length} rooms
              {searchTerm && ` matching "${searchTerm}"`}
            </p>
          </div>
          
          {filteredAndSortedRooms.length === 0 ? (
            <div className="text-center py-12">
              <FaHistory className="text-gray-400 text-6xl mx-auto mb-4" />
              <h3 className="text-gray-300 text-xl mb-2">
                {searchTerm ? 'No rooms found' : 'No rooms yet'}
              </h3>
              <p className="text-gray-400">
                {searchTerm ? 'Try adjusting your search terms' : 'Start by creating or joining a room!'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAndSortedRooms.map((room) => (
                <div
                  key={room.roomId}
                  className="bg-white/10 backdrop-blur-sm rounded-lg p-6 border border-white/20 hover:border-orange-400/50 transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/20"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      {getStatusIcon(room)}
                      <div>
                        <div className="flex items-center space-x-2">
                          <h3 className="text-white text-lg font-semibold">
                            Room #{room.roomId}
                          </h3>
                          {/* Activity Indicator */}
                          <div className={`w-2 h-2 rounded-full ${
                            room.closed ? 'bg-red-400' : 
                            (new Date() - new Date(room.lastActivity || room.createdAt)) < 24 * 60 * 60 * 1000 ? 'bg-green-400' : 'bg-yellow-400'
                          }`} title={
                            room.closed ? 'Room Closed' : 
                            (new Date() - new Date(room.lastActivity || room.createdAt)) < 24 * 60 * 60 * 1000 ? 'Recently Active' : 'Inactive'
                          }></div>
                        </div>
                        <p className="text-gray-300 text-sm">
                          {room.topic || 'No topic set'}
                        </p>
                        {room.doubtCount !== undefined && room.doubtCount > 0 && (
                          <div className="mt-2">
                            <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                              <span>{room.doubtCount} doubt{room.doubtCount !== 1 ? 's' : ''}</span>
                              {room.answeredCount !== undefined && (
                                <span className="text-emerald-400">
                                  {calculatePercentage(room.answeredCount, room.doubtCount)}% answered
                                </span>
                              )}
                            </div>
                            {room.answeredCount !== undefined && room.unansweredCount !== undefined && (
                              <div className="w-full bg-gray-700 rounded-full h-2">
                                <div 
                                  className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
                                  style={{ width: `${calculatePercentage(room.answeredCount, room.doubtCount)}%` }}
                                ></div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      {getStatusBadge(room)}
                      
                      {/* Combined View/Answer Room Button */}
                      <button
                        onClick={() => handleViewRoom(room)}
                        className="inline-flex items-center px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors duration-200 hover:shadow-lg"
                        title={room.role === 'host' && room.closed && room.unansweredCount > 0 ? "View room and answer unanswered doubts" : "View room details"}
                      >
                        {room.role === 'host' && room.closed && room.unansweredCount > 0 ? (
                          <>
                            <FaEye className="w-4 h-4 mr-1" />
                            <FaReply className="w-4 h-4 mr-2" />
                            View & Answer
                          </>
                        ) : (
                          <>
                            <FaEye className="w-4 h-4 mr-2" />
                            View Room
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="flex items-center text-gray-300">
                      <FaClock className="w-4 h-4 mr-2" />
                      Created: {formatDate(room.createdAt)}
                      {room.closedAt && (
                        <span className="ml-2 text-red-400">
                          • Closed: {formatDate(room.closedAt)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center text-gray-300">
                      <FaCheckCircle className="w-4 h-4 mr-2" />
                      Role: {room.role === 'host' ? 'Host' : 'Participant'}
                    </div>
                    <div className="flex items-center text-gray-300">
                      <FaQuestionCircle className="w-4 h-4 mr-2" />
                      Status: {room.closed ? 'Closed' : 'Active'}
                    </div>
                  </div>
                  
                  {/* Room Statistics Summary */}
                  {room.doubtCount !== undefined && room.doubtCount > 0 && (
                    <div className="mt-4 p-3 bg-white/5 rounded-lg border border-white/10">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                        <div>
                          <div className="text-2xl font-bold text-blue-400">{room.doubtCount}</div>
                          <div className="text-xs text-gray-400">Total</div>
                        </div>
                        <div>
                          <div className="text-2xl font-bold text-emerald-400">{room.answeredCount || 0}</div>
                          <div className="text-xs text-gray-400">Answered</div>
                        </div>
                        <div>
                          <div className="text-2xl font-bold text-yellow-400">{room.unansweredCount || 0}</div>
                          <div className="text-xs text-gray-400">Unanswered</div>
                        </div>
                        <div>
                          <div className="text-2xl font-bold text-purple-400">
                            {calculatePercentage(room.answeredCount || 0, room.doubtCount)}%
                          </div>
                          <div className="text-xs text-gray-400">Success</div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {room.joinedAt && room.role === 'participant' && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <div className="flex items-center text-gray-400 text-xs">
                        <FaClock className="w-3 h-3 mr-2" />
                        Joined: {formatDate(room.joinedAt)}
                        {room.lastActivity && (
                          <>
                            <span className="mx-2">•</span>
                            <span>Last active: {formatDate(room.lastActivity)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {/* Activity Timeline */}
                  {room.lastActivity && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <div className="flex items-center justify-between text-gray-400 text-xs">
                        <span>Activity:</span>
                        <div className="flex items-center space-x-2">
                          <div className={`w-2 h-2 rounded-full ${
                            room.closed ? 'bg-red-400' : 
                            (new Date() - new Date(room.lastActivity)) < 24 * 60 * 60 * 1000 ? 'bg-green-400' : 'bg-yellow-400'
                          }`}></div>
                          <span className={room.closed ? 'text-red-400' : 
                            (new Date() - new Date(room.lastActivity)) < 24 * 60 * 60 * 1000 ? 'text-green-400' : 'text-yellow-400'
                          }>
                            {room.closed ? 'Closed' : 
                              (new Date() - new Date(room.lastActivity)) < 24 * 60 * 60 * 1000 ? 'Recently Active' : 'Inactive'
                            }
                          </span>
                        </div>
                      </div>
                      {/* Time since last activity */}
                      <div className="mt-1 text-gray-500 text-xs">
                        {room.closed ? (
                          <span>Closed {getTimeAgo(room.closedAt)}</span>
                        ) : (
                          <span>Last active {getTimeAgo(room.lastActivity)}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <ToastContainer />
    </div>
  );
};

export default ProfilePage;
