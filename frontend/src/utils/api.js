import axiosInstance, { clearCache } from './axiosConfig';

// API functions using the optimized axios instance with caching
export const createRoom = async () => {
  const response = await axiosInstance.post('/rooms');
  return response.data;
};

export const submitDoubt = async (roomId, doubtText, user) => {
  const response = await axiosInstance.post('/doubts', { roomId, text: doubtText, user });
  // Clear cache for this room's doubts to ensure fresh data
  clearCache(`/rooms/${roomId}/doubts`);
  return response.data;
};

export const getDoubts = async (roomId) => {
  const response = await axiosInstance.get(`/rooms/${roomId}/doubts`);
  return response.data;
};

export const getRoom = async (roomId) => {
  const response = await axiosInstance.get(`/rooms/${roomId}`);
  return response.data;
};

// Add function to get doubts with answers (with caching)
export const getDoubtsWithAnswers = async (roomId) => {
  const response = await axiosInstance.get(`/rooms/${roomId}/doubts-with-answers`);
  return response.data;
};

// Add function to check if user is host (with caching)
export const checkIfHost = async (roomId, userId) => {
  const response = await axiosInstance.get(`/rooms/${roomId}/is-host/${userId}`);
  return response.data;
};

