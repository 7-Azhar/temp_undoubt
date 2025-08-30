import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { FaReply, FaCheckCircle, FaClock, FaThumbsUp, FaUser, FaSave, FaTimes, FaPaperPlane, FaQuestionCircle, FaLightbulb } from 'react-icons/fa';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axios from 'axios';
import io from 'socket.io-client';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const SOCKET_SERVER_URL = import.meta.env.VITE_SOCKET_SERVER_URL || 'http://localhost:3000';

const PostSessionAnswering = ({ roomId, roomTopic, onAnswerSubmitted }) => {
  const { user } = useAuth();
  const [unansweredDoubts, setUnansweredDoubts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({}); // Store answers for each doubt
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    fetchUnansweredDoubts();
    
    // Initialize socket connection
    const newSocket = io(SOCKET_SERVER_URL);
    setSocket(newSocket);

    return () => {
      if (newSocket) {
        newSocket.disconnect();
      }
    };
  }, [roomId]);

  const fetchUnansweredDoubts = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE_URL}/rooms/${roomId}/unanswered-doubts?hostId=${user.id}`);
      setUnansweredDoubts(response.data);
      
      // Initialize answers object with empty strings
      const initialAnswers = {};
      response.data.forEach(doubt => {
        initialAnswers[doubt.id] = '';
      });
      setAnswers(initialAnswers);
    } catch (error) {
      console.error('Failed to fetch unanswered doubts:', error);
      toast.error('Failed to load unanswered doubts');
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

  const handleSubmitAllAnswers = async () => {
    // Check if all doubts have answers
    const unansweredCount = Object.values(answers).filter(answer => !answer.trim()).length;
    if (unansweredCount > 0) {
      toast.error(`Please answer all ${unansweredCount} remaining doubts before submitting`);
      return;
    }

    try {
      setSubmitting(true);
      
      // Submit all answers
      const promises = unansweredDoubts.map(doubt => 
        axios.post(`${API_BASE_URL}/doubts/${doubt.id}/answer`, {
          roomId,
          hostId: user.id,
          answer: answers[doubt.id].trim(),
          answerType: 'post-session'
        })
      );

      await Promise.all(promises);
      
      // Send socket notification to all participants
      if (socket) {
        socket.emit('postSessionAnswers', roomId, unansweredDoubts);
      }
      
      toast.success(`Successfully answered all ${unansweredDoubts.length} doubts! All participants have been notified.`);
      
      // Notify parent component
      if (onAnswerSubmitted) {
        onAnswerSubmitted({ answeredCount: unansweredDoubts.length });
      }
      
      // Close the modal
      setShowSubmitModal(false);
      
    } catch (error) {
      console.error('Failed to submit answers:', error);
      toast.error('Failed to submit some answers. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const getAnsweredCount = () => {
    return Object.values(answers).filter(answer => answer.trim()).length;
  };

  const getUnansweredCount = () => {
    return unansweredDoubts.length - getAnsweredCount();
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

  if (unansweredDoubts.length === 0) {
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
              <div className="text-3xl font-bold text-orange-400 mb-2">{unansweredDoubts.length}</div>
              <div className="text-gray-300 font-medium">Total Unanswered</div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-500/20 to-green-500/20 backdrop-blur-sm rounded-xl p-6 border border-emerald-500/30 hover:border-emerald-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-500/25 card-hover">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaCheckCircle className="text-emerald-400 text-2xl" />
              </div>
              <div className="text-3xl font-bold text-emerald-400 mb-2">{getAnsweredCount()}</div>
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
        
        {/* Progress Bar */}
        <div className="card mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white text-lg font-semibold">Progress</h3>
            <span className="text-orange-400 font-bold text-lg">
              {Math.round((getAnsweredCount() / unansweredDoubts.length) * 100)}%
            </span>
          </div>
          <div className="w-full bg-gray-700/50 rounded-full h-3 overflow-hidden">
            <div 
              className="bg-gradient-to-r from-orange-500 to-red-500 h-3 rounded-full transition-all duration-1000 ease-out shadow-lg progress-bar"
              style={{ width: `${(getAnsweredCount() / unansweredDoubts.length) * 100}%` }}
            ></div>
          </div>
          <div className="flex justify-between text-sm text-gray-400 mt-2">
            <span>{getAnsweredCount()} of {unansweredDoubts.length} doubts answered</span>
            <span>{getUnansweredCount()} remaining</span>
          </div>
        </div>

        {/* Unanswered Doubts List */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white flex items-center">
              <FaQuestionCircle className="text-orange-400 mr-3" />
              Unanswered Doubts
            </h2>
            <button
              onClick={() => setShowSubmitModal(true)}
              disabled={getUnansweredCount() > 0}
              className={`inline-flex items-center px-6 py-3 rounded-xl font-semibold transition-all duration-300 btn-hover ${
                getUnansweredCount() > 0
                  ? 'bg-gray-500/50 text-gray-300 cursor-not-allowed'
                  : 'bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white hover:shadow-lg hover:shadow-emerald-500/25 transform hover:scale-105'
              }`}
              title={getUnansweredCount() > 0 ? `Please answer ${getUnansweredCount()} more doubts` : 'Submit all answers'}
            >
              <FaSave className="w-5 h-5 mr-2" />
              Submit All Answers
            </button>
          </div>

          {/* Debug Information */}
          <div className="bg-blue-500/20 border border-blue-500/30 rounded-lg p-4 mb-4">
            <h3 className="text-blue-400 font-bold mb-2">Debug Information:</h3>
            <p className="text-blue-300 text-sm">Room ID: {roomId}</p>
            <p className="text-blue-300 text-sm">User ID: {user.id}</p>
            <p className="text-blue-300 text-sm">Unanswered Doubts Count: {unansweredDoubts.length}</p>
            <p className="text-blue-300 text-sm">Answers Object Keys: {Object.keys(answers).join(', ')}</p>
            <div className="flex space-x-2 mt-2">
              <button
                onClick={fetchUnansweredDoubts}
                className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
              >
                Refresh Data
              </button>
              <button
                onClick={async () => {
                  try {
                    await axios.post(`${API_BASE_URL}/debug/create-test-doubt`, {
                      roomId,
                      hostId: user.id
                    });
                    toast.success('Test doubt created! Refreshing...');
                    setTimeout(fetchUnansweredDoubts, 1000);
                  } catch (error) {
                    console.error('Failed to create test doubt:', error);
                    toast.error('Failed to create test doubt');
                  }
                }}
                className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
              >
                Create Test Doubt
              </button>
            </div>
          </div>

          {unansweredDoubts.map((doubt, index) => (
            <div
              key={doubt.id}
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
                </div>
              </div>
              
              {/* Doubt Text */}
              <div className="mb-6">
                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                  <p className="text-gray-200 text-lg leading-relaxed font-medium">{doubt.text}</p>
                </div>
              </div>
              
              {/* Answer Input */}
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
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800/95 backdrop-blur-md rounded-2xl p-8 w-full max-w-lg border border-white/20 shadow-2xl modal-enter">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-gradient-to-br from-emerald-500 to-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <FaPaperPlane className="text-white text-3xl" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Submit All Answers</h3>
            </div>
            
            <div className="mb-6 p-4 bg-white/10 rounded-xl border border-white/20">
              <p className="text-gray-300 text-sm mb-2">You're about to submit answers for:</p>
              <div className="text-white font-bold text-xl text-center">
                {unansweredDoubts.length} doubt{unansweredDoubts.length !== 1 ? 's' : ''}
              </div>
            </div>
            
            <p className="text-gray-300 text-sm mb-8 text-center leading-relaxed">
              This will notify all participants that their doubts have been answered. 
              Make sure all answers are complete and accurate.
            </p>
            
            <div className="flex justify-center space-x-4">
              <button
                onClick={() => setShowSubmitModal(false)}
                className="px-6 py-3 text-gray-300 hover:text-white transition-colors font-medium"
                disabled={submitting}
              >
                <FaTimes className="w-4 h-4 mr-2 inline" />
                Cancel
              </button>
              <button
                onClick={handleSubmitAllAnswers}
                disabled={submitting}
                className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white rounded-lg font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-emerald-500/25 transform hover:scale-105 btn-hover"
              >
                {submitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Submitting...
                  </>
                ) : (
                  <>
                    <FaPaperPlane className="w-4 h-4 mr-2" />
                    Submit All Answers
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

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
