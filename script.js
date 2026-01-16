// ===== WEATHER APP - JAVASCRIPT =====
// Production-ready weather application with comprehensive error handling

// ===== CONFIGURATION =====
const CONFIG = {
    // IMPORTANT: Replace with your OpenWeatherMap API key
    API_KEY: 'fb4d3fe6fe201c323e5ca1ace03b3482', // Get your free API key from https://openweathermap.org/api
    API_BASE_URL: 'https://api.openweathermap.org/data/2.5/weather',
    DEFAULT_UNIT: 'metric', // 'metric' for Celsius, 'imperial' for Fahrenheit
    TIMEOUT: 10000, // API request timeout in milliseconds
    CACHE_DURATION: 600000 // Cache duration: 10 minutes
};

// ===== STATE MANAGEMENT =====
const state = {
    currentWeatherData: null,
    currentUnit: 'celsius',
    lastSearchedCity: null,
    cache: new Map()
};

// ===== DOM ELEMENTS =====
const elements = {
    form: document.getElementById('weather-form'),
    locationInput: document.getElementById('location-input'),
    submitBtn: document.getElementById('submit-btn'),
    loading: document.getElementById('loading'),
    errorMessage: document.getElementById('error-message'),
    errorText: document.getElementById('error-text'),
    weatherDisplay: document.getElementById('weather-display'),
    
    // Weather data elements
    cityName: document.getElementById('city-name'),
    countryName: document.getElementById('country-name'),
    dateTime: document.getElementById('date-time'),
    weatherIcon: document.getElementById('weather-icon'),
    temperature: document.getElementById('temperature'),
    weatherDescription: document.getElementById('weather-description'),
    feelsLike: document.getElementById('feels-like'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('wind-speed'),
    pressure: document.getElementById('pressure'),
    visibility: document.getElementById('visibility'),
    minMaxTemp: document.getElementById('min-max-temp'),
    
    // Temperature unit toggle
    celsiusBtn: document.getElementById('celsius-btn'),
    fahrenheitBtn: document.getElementById('fahrenheit-btn')
};

// ===== UTILITY FUNCTIONS =====

/**
 * Validates the API key configuration
 * @returns {boolean} True if API key is configured
 */
function validateAPIKey() {
    if (!CONFIG.API_KEY || CONFIG.API_KEY === 'YOUR_API_KEY_HERE') {
        showError('API key not configured. Please add your OpenWeatherMap API key in the script.js file.');
        return false;
    }
    return true;
}

/**
 * Shows loading state
 */
function showLoading() {
    elements.loading.classList.remove('hidden');
    elements.errorMessage.classList.add('hidden');
    elements.weatherDisplay.classList.add('hidden');
    elements.submitBtn.disabled = true;
}

/**
 * Hides loading state
 */
function hideLoading() {
    elements.loading.classList.add('hidden');
    elements.submitBtn.disabled = false;
}

/**
 * Shows error message
 * @param {string} message - Error message to display
 */
function showError(message) {
    hideLoading();
    elements.errorText.textContent = message;
    elements.errorMessage.classList.remove('hidden');
    elements.weatherDisplay.classList.add('hidden');
}

/**
 * Hides error message
 */
function hideError() {
    elements.errorMessage.classList.add('hidden');
}

/**
 * Sanitizes user input to prevent XSS attacks
 * @param {string} input - User input to sanitize
 * @returns {string} Sanitized input
 */
function sanitizeInput(input) {
    const div = document.createElement('div');
    div.textContent = input;
    return div.innerHTML;
}

/**
 * Validates location input
 * @param {string} location - Location to validate
 * @returns {Object} Validation result with isValid and error message
 */
function validateLocation(location) {
    const trimmedLocation = location.trim();
    
    if (!trimmedLocation) {
        return { isValid: false, error: 'Please enter a city name.' };
    }
    
    if (trimmedLocation.length < 2) {
        return { isValid: false, error: 'City name must be at least 2 characters long.' };
    }
    
    if (trimmedLocation.length > 100) {
        return { isValid: false, error: 'City name is too long. Please enter a valid city name.' };
    }
    
    // Check for invalid characters (allow letters, spaces, hyphens, apostrophes, and commas)
    const validPattern = /^[a-zA-Z\s\-',]+$/;
    if (!validPattern.test(trimmedLocation)) {
        return { isValid: false, error: 'City name contains invalid characters. Please use only letters, spaces, and common punctuation.' };
    }
    
    return { isValid: true, sanitized: sanitizeInput(trimmedLocation) };
}

/**
 * Gets data from cache if available and not expired
 * @param {string} key - Cache key
 * @returns {Object|null} Cached data or null
 */
function getCachedData(key) {
    const cached = state.cache.get(key);
    if (cached && (Date.now() - cached.timestamp) < CONFIG.CACHE_DURATION) {
        console.log('Using cached data for:', key);
        return cached.data;
    }
    return null;
}

/**
 * Stores data in cache
 * @param {string} key - Cache key
 * @param {Object} data - Data to cache
 */
function setCachedData(key, data) {
    state.cache.set(key, {
        data: data,
        timestamp: Date.now()
    });
}

/**
 * Fetches weather data from API with timeout
 * @param {string} url - API URL
 * @returns {Promise<Object>} Weather data
 */
async function fetchWithTimeout(url) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);
    
    try {
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        return response;
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            throw new Error('Request timeout. Please check your internet connection and try again.');
        }
        throw error;
    }
}

/**
 * Fetches weather data from OpenWeatherMap API
 * @param {string} location - City name
 * @returns {Promise<Object>} Weather data
 */
async function fetchWeatherData(location) {
    // Check cache first
    const cacheKey = location.toLowerCase();
    const cachedData = getCachedData(cacheKey);
    if (cachedData) {
        return cachedData;
    }
    
    // Build API URL
    const url = `${CONFIG.API_BASE_URL}?q=${encodeURIComponent(location)}&appid=${CONFIG.API_KEY}&units=${CONFIG.DEFAULT_UNIT}`;
    
    try {
        const response = await fetchWithTimeout(url);
        
        // Handle HTTP errors
        if (!response.ok) {
            switch (response.status) {
                case 401:
                    throw new Error('Invalid API key. Please check your OpenWeatherMap API key configuration.');
                case 404:
                    throw new Error(`City "${location}" not found. Please check the spelling and try again.`);
                case 429:
                    throw new Error('Too many requests. Please wait a moment and try again.');
                case 500:
                case 502:
                case 503:
                    throw new Error('Weather service is temporarily unavailable. Please try again later.');
                default:
                    throw new Error(`Failed to fetch weather data (Error ${response.status}). Please try again.`);
            }
        }
        
        const data = await response.json();
        
        // Validate response data
        if (!data || !data.main || !data.weather || !data.weather[0]) {
            throw new Error('Invalid weather data received. Please try again.');
        }
        
        // Cache the data
        setCachedData(cacheKey, data);
        
        return data;
        
    } catch (error) {
        // Handle network errors
        if (error instanceof TypeError && error.message.includes('fetch')) {
            throw new Error('Network error. Please check your internet connection and try again.');
        }
        throw error;
    }
}

/**
 * Converts temperature between Celsius and Fahrenheit
 * @param {number} temp - Temperature value
 * @param {string} fromUnit - Current unit ('celsius' or 'fahrenheit')
 * @param {string} toUnit - Target unit ('celsius' or 'fahrenheit')
 * @returns {number} Converted temperature
 */
function convertTemperature(temp, fromUnit, toUnit) {
    if (fromUnit === toUnit) return temp;
    
    if (fromUnit === 'celsius' && toUnit === 'fahrenheit') {
        return (temp * 9/5) + 32;
    } else {
        return (temp - 32) * 5/9;
    }
}

/**
 * Formats temperature based on current unit
 * @param {number} temp - Temperature in Celsius
 * @returns {string} Formatted temperature string
 */
function formatTemperature(temp) {
    const unit = state.currentUnit;
    const convertedTemp = unit === 'fahrenheit' ? 
        convertTemperature(temp, 'celsius', 'fahrenheit') : temp;
    const symbol = unit === 'celsius' ? '°C' : '°F';
    return `${Math.round(convertedTemp)}${symbol}`;
}

/**
 * Formats date and time
 * @param {number} timestamp - Unix timestamp
 * @param {string} timezone - Timezone offset in seconds
 * @returns {string} Formatted date and time
 */
function formatDateTime(timestamp, timezone) {
    const date = new Date((timestamp + timezone) * 1000);
    const options = {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    return date.toLocaleString('en-US', options);
}

/**
 * Gets the full country name from country code
 * @param {string} code - ISO country code
 * @returns {string} Country name
 */
function getCountryName(code) {
    try {
        const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
        return regionNames.of(code);
    } catch {
        return code;
    }
}

/**
 * Formats visibility value
 * @param {number} visibility - Visibility in meters
 * @returns {string} Formatted visibility string
 */
function formatVisibility(visibility) {
    const km = visibility / 1000;
    return `${km.toFixed(1)} km`;
}

/**
 * Formats wind speed
 * @param {number} speed - Wind speed in m/s
 * @returns {string} Formatted wind speed string
 */
function formatWindSpeed(speed) {
    const kmh = speed * 3.6;
    return `${kmh.toFixed(1)} km/h`;
}

/**
 * Displays weather data on the page
 * @param {Object} data - Weather data from API
 */
function displayWeatherData(data) {
    try {
        // Store current weather data
        state.currentWeatherData = data;
        
        // Update location info
        elements.cityName.textContent = data.name;
        elements.countryName.textContent = getCountryName(data.sys.country);
        elements.dateTime.textContent = formatDateTime(data.dt, data.timezone);
        
        // Update weather icon
        const iconCode = data.weather[0].icon;
        elements.weatherIcon.src = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;
        elements.weatherIcon.alt = data.weather[0].description;
        
        // Update main weather info
        elements.temperature.textContent = formatTemperature(data.main.temp);
        elements.weatherDescription.textContent = data.weather[0].description;
        
        // Update weather details
        elements.feelsLike.textContent = formatTemperature(data.main.feels_like);
        elements.humidity.textContent = `${data.main.humidity}%`;
        elements.windSpeed.textContent = formatWindSpeed(data.wind.speed);
        elements.pressure.textContent = `${data.main.pressure} hPa`;
        elements.visibility.textContent = formatVisibility(data.visibility);
        elements.minMaxTemp.textContent = `${formatTemperature(data.main.temp_min)} / ${formatTemperature(data.main.temp_max)}`;
        
        // Show weather display and hide loading/error
        hideLoading();
        hideError();
        elements.weatherDisplay.classList.remove('hidden');
        
        console.log('Weather data displayed successfully for:', data.name);
        
    } catch (error) {
        console.error('Error displaying weather data:', error);
        showError('Error displaying weather data. Please try again.');
    }
}

/**
 * Handles form submission
 * @param {Event} event - Form submit event
 */
async function handleFormSubmit(event) {
    event.preventDefault();
    
    // Validate API key
    if (!validateAPIKey()) {
        return;
    }
    
    // Get and validate location input
    const location = elements.locationInput.value;
    const validation = validateLocation(location);
    
    if (!validation.isValid) {
        showError(validation.error);
        return;
    }
    
    // Show loading state
    showLoading();
    
    try {
        // Fetch weather data
        const weatherData = await fetchWeatherData(validation.sanitized);
        
        // Display weather data
        displayWeatherData(weatherData);
        
        // Store last searched city
        state.lastSearchedCity = validation.sanitized;
        
    } catch (error) {
        console.error('Error fetching weather data:', error);
        showError(error.message || 'An unexpected error occurred. Please try again.');
    }
}

/**
 * Handles temperature unit toggle
 * @param {string} unit - Unit to switch to ('celsius' or 'fahrenheit')
 */
function handleUnitToggle(unit) {
    if (state.currentUnit === unit || !state.currentWeatherData) {
        return;
    }
    
    state.currentUnit = unit;
    
    // Update button states
    if (unit === 'celsius') {
        elements.celsiusBtn.classList.add('active');
        elements.fahrenheitBtn.classList.remove('active');
    } else {
        elements.fahrenheitBtn.classList.add('active');
        elements.celsiusBtn.classList.remove('active');
    }
    
    // Re-display weather data with new unit
    displayWeatherData(state.currentWeatherData);
    
    console.log('Temperature unit changed to:', unit);
}

/**
 * Handles input field focus - clears error on user interaction
 */
function handleInputFocus() {
    hideError();
}

/**
 * Initializes the application
 */
function initializeApp() {
    console.log('Initializing Weather App...');
    
    // Validate API key on startup
    if (!CONFIG.API_KEY || CONFIG.API_KEY === 'YOUR_API_KEY_HERE') {
        console.warn('⚠️ API key not configured. Please add your OpenWeatherMap API key.');
    }
    
    // Add event listeners
    elements.form.addEventListener('submit', handleFormSubmit);
    elements.celsiusBtn.addEventListener('click', () => handleUnitToggle('celsius'));
    elements.fahrenheitBtn.addEventListener('click', () => handleUnitToggle('fahrenheit'));
    elements.locationInput.addEventListener('focus', handleInputFocus);
    
    // Add keyboard shortcut for search (Ctrl/Cmd + Enter)
    elements.locationInput.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            handleFormSubmit(event);
        }
    });
    
    // Focus on input field on load
    elements.locationInput.focus();
    
    console.log('Weather App initialized successfully!');
    console.log('Ready to fetch weather data. Please enter a city name.');
}

// ===== ERROR HANDLING =====

/**
 * Global error handler for uncaught errors
 */
window.addEventListener('error', (event) => {
    console.error('Uncaught error:', event.error);
    showError('An unexpected error occurred. Please refresh the page and try again.');
});

/**
 * Global handler for unhandled promise rejections
 */
window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    showError('An unexpected error occurred. Please try again.');
});

// ===== APPLICATION INITIALIZATION =====

// Initialize app when DOM is fully loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}

// ===== EXPORT FOR TESTING (if needed) =====
// Uncomment the following lines if you want to test functions in a testing environment
/*
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        validateLocation,
        sanitizeInput,
        convertTemperature,
        formatTemperature,
        formatVisibility,
        formatWindSpeed
    };
}
*/
