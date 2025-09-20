import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { FaReply, FaCheckCircle, FaClock, FaThumbsUp, FaUser, FaSave, FaTimes, FaPaperPlane, FaQuestionCircle, FaLightbulb, FaFilter } from 'react-icons/fa';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import io from 'socket.io-client';
import { getDoubtsWithAnswers, checkIfHost } from '../utils/api';
import axiosInstance from '../utils/axiosConfig';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';

const ViewClosedRoomDoubts = ({ roomId, roomTopic, onBack, onAnswerSubmitted }) => {
  const { user } = useAuth();
  const [doubts, setDoubts] = useState({ answered: [], unanswered: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({}); // Store answers for each doubt
  const [submitting, setSubmitting] = useState(false);
  const [socket, setSocket] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'answered', 'unanswered'
  const [isRoomHost, setIsRoomHost] = useState(false);

  useEffect(() => {
    fetchAllDoubts();
    checkHostStatus();
    
    // Initialize socket connection with reconnection options
    const newSocket = io(SOCKET_URL, {
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      transports: ['websocket', 'polling']
    });
    
    setSocket(newSocket);
    
    // Socket event listeners
    newSocket.on('connect_error', (err) => {
      console.log('Socket connection error:', err);
      toast.error('Connection issue. Some real-time features may be limited.');
    });
    
    newSocket.on('reconnect', (attemptNumber) => {
      console.log('Reconnected after', attemptNumber, 'attempts');
      toast.success('Reconnected to server!');
    });

    return () => {
      if (newSocket) {
        newSocket.disconnect();
      }
    };
  }, [roomId]);

  const fetchAllDoubts = async () => {
    try {
      setLoading(true);
      const data = await getDoubtsWithAnswers(roomId);
      setDoubts(data);
      
      // Initialize answers object with empty strings for unanswered doubts
      const initialAnswers = {};
      data.unanswered.forEach(doubt => {
        initialAnswers[doubt.id] = '';
      });
      setAnswers(initialAnswers);
    } catch (error) {
      console.error('Failed to fetch doubts:', error);
      toast.error('Failed to load doubts');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (doubtId, answerText) => {
    setAnswers(prev => ({
      ...prev,
      [doubtId]: answerText
    }));
  };

  const handleSubmitAnswer = async (doubtId) => {
    if (!answers[doubtId] || !answers[doubtId].trim()) {
      toast.error('Please enter an answer before submitting');
      return;
    }

    try {
      setSubmitting(true);
      
      // Submit the answer
      await axiosInstance.post(`/doubts/${doubtId}/answer`, {
        roomId,
        hostId: user.id,
        answer: answers[doubtId].trim(),
        answerType: 'post-session'
      });
      
      // Send socket notification
      if (socket) {
        socket.emit('postSessionAnswers', roomId, [{ id: doubtId }]);
      }
      
      toast.success('Answer submitted successfully!');
      
      // Update local state
      fetchAllDoubts();
      
    } catch (error) {
      console.error('Failed to submit answer:', error);
      toast.error('Failed to submit answer. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  // Get filtered doubts based on active tab
  const getFilteredDoubts = () => {
    switch (activeTab) {
      case 'answered':
        return doubts.answered;
      case 'unanswered':
        return doubts.unanswered;
      case 'all':
      default:
        return [...doubts.answered, ...doubts.unanswered];
    }
  };
  
  // Check if the current user is the host of the room
  const checkHostStatus = async () => {
    try {
      const data = await checkIfHost(roomId, user.id);
      setIsRoomHost(data.isHost);
    } catch (error) {
      console.error('Failed to check if user is host:', error);
      setIsRoomHost(false);
    }
  };
  
  const isHost = () => {
    return isRoomHost;
  };

  if (loading) {
    return (
      <div className="view-closed-room min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin mx-auto mb-6"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <FaLightbulb className="text-orange-400 text-2xl animate-pulse" />
            </div>
          </div>
          <h3 className="text-white text-xl font-semibold mb-2">Loading Doubts</h3>
          <p className="text-gray-300">Preparing the room history...</p>
        </div>
      </div>
    );
  }

  const filteredDoubts = getFilteredDoubts();

  return (
    <div className="view-closed-room min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black">
      <div className="container mx-auto px-4 py-8">
        {/* Header Section with Back Button */}
        <div className="flex items-center mb-8">
          <button 
            onClick={() => onBack ? onBack() : null}
            className="mr-4 bg-white/10 hover:bg-white/20 text-white rounded-full p-3 transition-all duration-300"
          >
            <FaTimes className="text-xl" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-white mb-1 gradient-text">
              Room History
            </h1>
            <p className="text-gray-300">{roomTopic || `Room #${roomId}`}</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-gradient-to-br from-blue-500/20 to-purple-500/20 backdrop-blur-sm rounded-xl p-6 border border-blue-500/30 hover:border-blue-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaQuestionCircle className="text-blue-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-blue-400 mb-2">{doubts.answered.length + doubts.unanswered.length}</div>
              <div className="text-gray-300 font-medium">Total Doubts</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500/20 to-green-500/20 backdrop-blur-sm rounded-xl p-6 border border-emerald-500/30 hover:border-emerald-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaCheckCircle className="text-emerald-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-emerald-400 mb-2">{doubts.answered.length}</div>
              <div className="text-gray-300 font-medium">Answered</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-yellow-500/20 to-amber-500/20 backdrop-blur-sm rounded-xl p-6 border border-yellow-500/30 hover:border-yellow-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-yellow-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaClock className="text-yellow-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-yellow-400 mb-2">{doubts.unanswered.length}</div>
              <div className="text-gray-300 font-medium">Unanswered</div>
            </div>
          </div>
        </div>
        
        {/* Filter Tabs */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex bg-white/10 backdrop-blur-sm rounded-full p-1 border border-white/20">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-6 py-2 rounded-full font-medium transition-all duration-300 ${activeTab === 'all' ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg' : 'text-gray-300 hover:text-white'}`}
            >
              All Doubts
            </button>
            <button
              onClick={() => setActiveTab('answered')}
              className={`px-6 py-2 rounded-full font-medium transition-all duration-300 ${activeTab === 'answered' ? 'bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-lg' : 'text-gray-300 hover:text-white'}`}
            >
              Answered
            </button>
            <button
              onClick={() => setActiveTab('unanswered')}
              className={`px-6 py-2 rounded-full font-medium transition-all duration-300 ${activeTab === 'unanswered' ? 'bg-gradient-to-r from-yellow-500 to-amber-600 text-white shadow-lg' : 'text-gray-300 hover:text-white'}`}
            >
              Unanswered
            </button>
          </div>
        </div>

        {/* Doubts List */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white flex items-center">
              <FaQuestionCircle className="text-orange-400 mr-3" />
              {activeTab === 'all' ? 'All Doubts' : activeTab === 'answered' ? 'Answered Doubts' : 'Unanswered Doubts'}
              <span className="ml-3 bg-white/10 text-white text-sm px-3 py-1 rounded-full">
                {filteredDoubts.length}
              </span>
            </h2>
          </div>

          {filteredDoubts.length === 0 ? (
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-8 border border-white/20 text-center">
              <div className="w-20 h-20 bg-gray-700/50 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaQuestionCircle className="text-gray-400 text-3xl" />
              </div>
              <h3 className="text-white text-xl font-semibold mb-2">No doubts found</h3>
              <p className="text-gray-400">
                {activeTab === 'all' 
                  ? 'There are no doubts in this room yet.' 
                  : activeTab === 'answered' 
                    ? 'There are no answered doubts in this room yet.' 
                    : 'There are no unanswered doubts in this room yet.'}
              </p>
            </div>
          ) : (
            filteredDoubts.map((doubt, index) => (
              <div
                key={doubt.id}
                className={`bg-white/10 backdrop-blur-sm rounded-xl p-6 border transition-all duration-300 hover:shadow-lg transform hover:scale-[1.02] doubt-card card-hover ${doubt.answered ? 'border-emerald-400/30 hover:border-emerald-400/50 hover:shadow-emerald-500/20' : 'border-yellow-400/30 hover:border-yellow-400/50 hover:shadow-yellow-500/20'}`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                {/* Doubt Header */}
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center space-x-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold shadow-lg ${doubt.answered ? 'bg-gradient-to-br from-emerald-500 to-green-600' : 'bg-gradient-to-br from-yellow-500 to-amber-600'}`}>
                      {index + 1}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2 mb-2">
                        <div className="flex items-center space-x-2">
                          <FaUser className="text-blue-400" />
                          <span className="text-white font-semibold text-lg">{doubt.user}</span>
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-400">
                          <FaClock />
                          <span>{formatDate(doubt.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <div className="flex items-center space-x-2 px-3 py-2 bg-green-500/20 rounded-full border border-green-500/30 status-badge">
                      <FaThumbsUp className="text-green-400" />
                      <span className="text-green-400 font-semibold">{doubt.upvotes}</span>
                      <span className="text-gray-300 text-sm">upvotes</span>
                    </div>
                    {doubt.answered && (
                      <div className="flex items-center space-x-2 px-3 py-2 bg-emerald-500/20 rounded-full border border-emerald-500/30 status-badge">
                        <FaCheckCircle className="text-emerald-400" />
                        <span className="text-emerald-400 font-semibold">Answered</span>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Doubt Text */}
                <div className="mb-6">
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-gray-200 text-lg leading-relaxed font-medium">{doubt.text}</p>
                  </div>
                </div>
                
                {/* Answer Section */}
                {doubt.answered ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-emerald-400 text-lg font-semibold flex items-center">
                        <FaReply className="mr-2" />
                        Answer:
                      </label>
                      <div className="text-sm text-gray-400">
                        Answered by host on {formatDate(doubt.answeredAt)}
                      </div>
                    </div>
                    <div className="bg-emerald-500/10 rounded-lg p-4 border border-emerald-500/20">
                      <p className="text-gray-200 leading-relaxed">{doubt.answer}</p>
                    </div>
                  </div>
                ) : isHost() ? (
                  <div className="space-y-3">
                    <label className="block text-white text-lg font-semibold flex items-center">
                      <FaReply className="text-orange-400 mr-2" />
                      Your Answer:
                    </label>
                    <textarea
                      value={answers[doubt.id] || ''}
                      onChange={(e) => handleAnswerChange(doubt.id, e.target.value)}
                      placeholder="Provide a detailed answer to this doubt..."
                      className="input-field resize-none w-full bg-white/5 border border-white/20 rounded-lg p-4 text-white placeholder-gray-400 focus:border-orange-400 focus:ring-1 focus:ring-orange-400 transition-all duration-300"
                      rows={4}
                    />
                    
                    {/* Answer Status */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        {answers[doubt.id]?.trim() ? (
                          <span className="inline-flex items-center px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-sm font-medium border border-emerald-500/30 status-badge">
                            <FaCheckCircle className="w-4 h-4 mr-1" />
                            Answer ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 bg-yellow-500/20 text-yellow-400 rounded-full text-sm font-medium border border-yellow-500/30 status-badge">
                            <FaClock className="w-4 h-4 mr-1" />
                            Answer required
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-400">
                        {answers[doubt.id]?.length || 0} characters
                      </div>
                    </div>
                    
                    {/* Submit Button */}
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleSubmitAnswer(doubt.id)}
                        disabled={!answers[doubt.id]?.trim() || submitting}
                        className={`inline-flex items-center px-6 py-3 rounded-xl font-semibold transition-all duration-300 ${!answers[doubt.id]?.trim() || submitting ? 'bg-gray-500/50 text-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white hover:shadow-lg hover:shadow-orange-500/25 transform hover:scale-105 btn-hover'}`}
                      >
                        {submitting ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Submitting...
                          </>
                        ) : (
                          <>
                            <FaPaperPlane className="w-4 h-4 mr-2" />
                            Submit Answer
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-500/10 rounded-lg p-4 border border-yellow-500/20 text-center">
                    <p className="text-yellow-400 font-medium">This doubt hasn't been answered yet.</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <ToastContainer 
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />
    </div>
  );
};

export default ViewClosedRoomDoubts;