import React, { useEffect, useState } from 'react';
import { FaBell, FaCheckCircle, FaTimes } from 'react-icons/fa';

const PostSessionNotification = ({ notification, onClose }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Auto-hide after 10 seconds
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onClose(), 300); // Wait for fade out animation
    }, 10000);

    return () => clearTimeout(timer);
  }, [onClose]);

  if (!isVisible) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 animate-fade-in">
      <div className="bg-emerald-600 text-white rounded-lg shadow-lg p-4 max-w-sm border-l-4 border-emerald-400 transform transition-all duration-300 hover:scale-105">
        <div className="flex items-start space-x-3">
          <FaBell className="text-white text-lg mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <h4 className="font-semibold text-sm mb-1">Session Updates Available!</h4>
            <p className="text-sm text-emerald-100 mb-2">
              {notification.message}
            </p>
            <div className="text-xs text-emerald-200">
              {notification.answeredCount} doubt{notification.answeredCount !== 1 ? 's' : ''} answered
            </div>
          </div>
          <button
            onClick={() => {
              setIsVisible(false);
              setTimeout(() => onClose(), 300);
            }}
            className="text-emerald-200 hover:text-white transition-colors"
          >
            <FaTimes className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PostSessionNotification;
