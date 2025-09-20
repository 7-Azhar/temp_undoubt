import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { FaReply, FaCheckCircle, FaClock, FaThumbsUp, FaUser, FaSave, FaTimes, FaPaperPlane, FaQuestionCircle, FaLightbulb, FaFilter } from 'react-icons/fa';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axios from 'axios';
import { io } from 'socket.io-client';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const SOCKET_SERVER_URL = import.meta.env.VITE_SOCKET_SERVER_URL || 'http://localhost:3000';

const PostSessionAnswering = ({ roomId, roomTopic, onAnswerSubmitted }) => {
  const { user } = useAuth();
  const [allDoubts, setAllDoubts] = useState({ answered: [], unanswered: [] });
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({}); // Store answers for each doubt
  const [submitting, setSubmitting] = useState(false);
  // Submit modal state removed
  const [socket, setSocket] = useState(null);
  const [activeTab, setActiveTab] = useState('unanswered'); // 'all', 'answered', 'unanswered'

  useEffect(() => {
    fetchAllDoubts();
    
    // Initialize socket connection
    const newSocket = io(SOCKET_SERVER_URL);
    setSocket(newSocket);

    return () => {
      if (newSocket) {
        newSocket.disconnect();
      }
    };
  }, [roomId]);

  const fetchAllDoubts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/rooms/${roomId}/doubts-with-answers`);
      setAllDoubts(response.data);
      
      // Initialize answers object with empty strings for unanswered doubts
      const initialAnswers = {};
      response.data.unanswered.forEach(doubt => {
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
  
  const handleSubmitSingleAnswer = async (doubtId) => {
    if (!answers[doubtId] || !answers[doubtId].trim()) {
      toast.error('Please provide an answer before submitting');
      return;
    }
    
    try {
      await axios.post(`${API_BASE_URL}/doubts/${doubtId}/answer`, {
        roomId,
        hostId: user.id,
        answer: answers[doubtId].trim(),
        answerType: 'post-session'
      });
      
      // Send socket notification
      if (socket) {
        const doubt = allDoubts.unanswered.find(d => d.id === doubtId);
        if (doubt) {
          socket.emit('postSessionAnswers', roomId, [doubt]);
        }
      }
      
      toast.success('Answer submitted successfully!');
      
      // Refresh doubts to update the UI
      fetchAllDoubts();
      
    } catch (error) {
      console.error('Failed to submit answer:', error);
      toast.error('Failed to submit answer. Please try again.');
    }
  };

  // handleSubmitAllAnswers function removed
  
  // Socket notification code for individual answers is handled in handleSubmitAnswer function

  // Helper function to count doubts with answers provided
  const getAnsweredCount = () => {
    return Object.values(answers).filter(answer => answer && answer.trim()).length;
  };

  // Helper function to count remaining doubts that need answers
  const getUnansweredCount = () => {
    return allDoubts.unanswered.length - getAnsweredCount();
  };
  
  // Helper function to filter doubts based on active tab
  const getFilteredDoubts = () => {
    // Make sure allDoubts has the expected structure
    if (!allDoubts.answered || !Array.isArray(allDoubts.answered)) {
      console.error('allDoubts.answered is not an array:', allDoubts.answered);
      allDoubts.answered = [];
    }
    
    if (!allDoubts.unanswered || !Array.isArray(allDoubts.unanswered)) {
      console.error('allDoubts.unanswered is not an array:', allDoubts.unanswered);
      allDoubts.unanswered = [];
    }
    
    switch (activeTab) {
      case 'all':
        return [...allDoubts.answered, ...allDoubts.unanswered];
      case 'answered':
        return allDoubts.answered;
      case 'unanswered':
      default:
        return allDoubts.unanswered;
    }
  };

  // Helper function for date formatting
  const formatDetailedDate = (date) => {
    if (!date) return 'Unknown date';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="post-session-answering min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin mx-auto mb-6"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <FaLightbulb className="text-orange-400 text-2xl animate-pulse" />
            </div>
          </div>
          <h3 className="text-white text-xl font-semibold mb-2">Loading Unanswered Doubts</h3>
          <p className="text-gray-300">Preparing your post-session answering interface...</p>
        </div>
      </div>
    );
  }

  if (allDoubts.unanswered.length === 0 && activeTab === 'unanswered') {
    return (
      <div className="post-session-answering min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <FaCheckCircle className="text-emerald-400 text-4xl" />
          </div>
          <h3 className="text-white text-2xl font-bold mb-3">All Doubts Answered!</h3>
          <p className="text-gray-300 text-lg mb-4">Great job! You've answered all the doubts from this session.</p>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 border border-white/20 max-w-md mx-auto">
            <p className="text-gray-400 text-sm">
              Your participants will be able to see all the answers in their room history.
            </p>
          </div>
          <button 
            onClick={() => setActiveTab('all')} 
            className="mt-6 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg font-semibold transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/25 transform hover:scale-105"
          >
            View All Doubts
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="post-session-answering min-h-screen bg-gradient-to-br from-blue-900 via-purple-800 to-black">
      <div className="container mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-orange-500 to-red-500 rounded-full mb-6 shadow-2xl shadow-orange-500/25">
            <FaQuestionCircle className="text-white text-3xl" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-4 gradient-text">
            Post-Session Answering
          </h1>
          <p className="text-xl text-gray-300 mb-2">Answer the remaining doubts from your seminar</p>
          <div className="inline-flex items-center px-4 py-2 glass-effect rounded-full">
            <span className="text-gray-300 text-sm">Room:</span>
            <span className="text-orange-400 font-semibold ml-2">{roomTopic || `#${roomId}`}</span>
          </div>
        </div>

        {/* Progress Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-gradient-to-br from-orange-500/20 to-red-500/20 backdrop-blur-sm rounded-xl p-6 border border-orange-500/30 hover:border-orange-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-orange-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaQuestionCircle className="text-orange-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-orange-400 mb-2">{allDoubts.total}</div>
              <div className="text-gray-300 font-medium">Total Doubts</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500/20 to-green-500/20 backdrop-blur-sm rounded-xl p-6 border border-emerald-500/30 hover:border-emerald-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaCheckCircle className="text-emerald-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-emerald-400 mb-2">{allDoubts.answeredCount + getAnsweredCount()}</div>
              <div className="text-gray-300 font-medium">Answered</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-yellow-500/20 to-amber-500/20 backdrop-blur-sm rounded-xl p-6 border border-yellow-500/30 hover:border-yellow-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-yellow-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaClock className="text-yellow-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-yellow-400 mb-2">{getUnansweredCount()}</div>
              <div className="text-gray-300 font-medium">Remaining</div>
            </div>
          </div>
        </div>
        
        {/* Filter Tabs */}
        <div className="flex items-center justify-center mb-8 bg-white/10 backdrop-blur-sm rounded-xl p-2 border border-white/20">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-300 flex items-center justify-center ${activeTab === 'all' ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg' : 'text-gray-300 hover:text-white'}`}
          >
            <FaQuestionCircle className="mr-2" />
            All Doubts
          </button>
          <button
            onClick={() => setActiveTab('answered')}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-300 flex items-center justify-center ${activeTab === 'answered' ? 'bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-lg' : 'text-gray-300 hover:text-white'}`}
          >
            <FaCheckCircle className="mr-2" />
            Answered
          </button>
          <button
            onClick={() => setActiveTab('unanswered')}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all duration-300 flex items-center justify-center ${activeTab === 'unanswered' ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg' : 'text-gray-300 hover:text-white'}`}
          >
            <FaClock className="mr-2" />
            Unanswered
          </button>
        </div>
        
        {/* Progress Bar - Only show for unanswered tab */}
        {activeTab === 'unanswered' && allDoubts.unanswered.length > 0 && (
          <div className="card mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white text-lg font-semibold">Progress</h3>
              <span className="text-orange-400 font-bold text-lg">
                {Math.round((getAnsweredCount() / allDoubts.unanswered.length) * 100)}%
              </span>
            </div>
            <div className="w-full bg-gray-700/50 rounded-full h-3 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-orange-500 to-red-500 h-3 rounded-full transition-all duration-1000 ease-out shadow-lg progress-bar"
                style={{ width: `${(getAnsweredCount() / allDoubts.unanswered.length) * 100}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-sm text-gray-400 mt-2">
              <span>{getAnsweredCount()} of {allDoubts.unanswered.length} doubts answered</span>
              <span>{getUnansweredCount()} remaining</span>
            </div>
          </div>
        )}

        {/* Doubts List */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white flex items-center">
              <FaQuestionCircle className="text-orange-400 mr-3" />
              {activeTab === 'all' ? 'All Doubts' : activeTab === 'answered' ? 'Answered Doubts' : 'Unanswered Doubts'}
              <span className="ml-3 bg-white/20 text-white text-sm px-3 py-1 rounded-full">
                {getFilteredDoubts().length}
              </span>
            </h2>
            {/* Submit All Answers button functionality removed */}
          </div>

          {/* Debug Information section removed */}

          {getFilteredDoubts() && getFilteredDoubts().length > 0 ? getFilteredDoubts().map((doubt, index) => (
            <div
              key={doubt.id || index}
              className="bg-white/10 backdrop-blur-sm rounded-xl p-6 border border-white/20 hover:border-orange-400/50 transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/20 transform hover:scale-[1.02] doubt-card card-hover"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {/* Doubt Header */}
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center text-white text-lg font-bold shadow-lg">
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
                        <span>{doubt.createdAt ? formatDetailedDate(doubt.createdAt) : 'Unknown date'}</span>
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
                    <label className="block text-white text-lg font-semibold flex items-center">
                      <FaReply className="text-emerald-400 mr-2" />
                      Answer:
                    </label>
                    <span className="inline-flex items-center px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-sm font-medium border border-emerald-500/30 status-badge">
                      <FaCheckCircle className="w-4 h-4 mr-1" />
                      Answered
                    </span>
                  </div>
                  <div className="bg-emerald-500/10 rounded-lg p-4 border border-emerald-500/20">
                    <p className="text-gray-200 text-lg leading-relaxed">{doubt.answer}</p>
                  </div>
                  <div className="flex justify-between text-sm text-gray-400">
                    <span>Answered by: {doubt.answeredBy || 'Host'}</span>
                    <span>{doubt.answeredAt ? formatDetailedDate(doubt.answeredAt) : doubt.answered ? 'Recently answered' : 'Not yet answered'}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-white text-lg font-semibold flex items-center">
                    <FaReply className="text-orange-400 mr-2" />
                    Your Answer:
                  </label>
                  <textarea
                    value={answers[doubt.id] || ''}
                    onChange={(e) => handleAnswerChange(doubt.id, e.target.value)}
                    placeholder="Provide a detailed answer to this doubt..."
                    className="input-field resize-none"
                    rows={4}
                  />
                  
                  {/* Answer Status and Submit Button */}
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
                      <div className="text-sm text-gray-400 ml-2">
                        {answers[doubt.id]?.length || 0} characters
                      </div>
                    </div>
                    <button
                      onClick={() => handleSubmitSingleAnswer(doubt.id)}
                      disabled={!answers[doubt.id]?.trim()}
                      className={`inline-flex items-center px-4 py-2 rounded-lg font-medium transition-all duration-300 ${!answers[doubt.id]?.trim() ? 'bg-gray-500/50 text-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white hover:shadow-lg hover:shadow-blue-500/25 transform hover:scale-105'}`}
                    >
                      <FaPaperPlane className="w-4 h-4 mr-2" />
                      Submit Answer
                    </button>
                  </div>
                </div>
              )}
            </div>
          )) : (
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6 border border-white/20 text-center">
              <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaQuestionCircle className="text-yellow-400 text-2xl" />
              </div>
              <h3 className="text-white text-xl font-semibold mb-2">No {activeTab} doubts found</h3>
              <p className="text-gray-300">There are no doubts in this category at the moment.</p>
            </div>
          )}
        </div>
      </div>

      {/* Submit Confirmation Modal removed */}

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

export default PostSessionAnswering;
