import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://undoubtai-production.up.railway.app/api';

// Create a cache for API responses
const apiCache = new Map();

// Create axios instance with default config
const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000, // 10 seconds timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for API calls
axiosInstance.interceptors.request.use(
  async (config) => {
    // Only cache GET requests
    if (config.method === 'get') {
      const cacheKey = `${config.url}${JSON.stringify(config.params || {})}`;
      const cachedResponse = apiCache.get(cacheKey);
      
      // If we have a cached response and it's not expired
      if (cachedResponse && Date.now() - cachedResponse.timestamp < cachedResponse.maxAge) {
        // Return cached response as a resolved promise
        config.adapter = () => {
          return Promise.resolve({
            data: cachedResponse.data,
            status: 200,
            statusText: 'OK',
            headers: cachedResponse.headers,
            config: config,
            request: null
          });
        };
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for API calls
axiosInstance.interceptors.response.use(
  (response) => {
    // Only cache GET requests
    if (response.config.method === 'get') {
      const cacheKey = `${response.config.url}${JSON.stringify(response.config.params || {})}`;
      
      // Cache the response with a timestamp and max age (5 minutes by default)
      apiCache.set(cacheKey, {
        data: response.data,
        headers: response.headers,
        timestamp: Date.now(),
        maxAge: 5 * 60 * 1000, // 5 minutes in milliseconds
      });
    }
    return response;
  },
  async (error) => {
    // Handle network errors by returning cached data if available
    if (error.message.includes('Network Error') && error.config && error.config.method === 'get') {
      const cacheKey = `${error.config.url}${JSON.stringify(error.config.params || {})}`;
      const cachedResponse = apiCache.get(cacheKey);
      
      if (cachedResponse) {
        console.log('Network error, returning cached response for:', error.config.url);
        return Promise.resolve({
          data: cachedResponse.data,
          status: 200,
          statusText: 'OK (Cached)',
          headers: cachedResponse.headers,
          config: error.config,
          request: error.request
        });
      }
    }
    return Promise.reject(error);
  }
);

// Helper function to clear cache for specific endpoints or all cache
export const clearCache = (url = null) => {
  if (url) {
    // Clear specific cache entries that match the URL
    for (const key of apiCache.keys()) {
      if (key.startsWith(url)) {
        apiCache.delete(key);
      }
    }
  } else {
    // Clear all cache
    apiCache.clear();
  }
};

export default axiosInstance;