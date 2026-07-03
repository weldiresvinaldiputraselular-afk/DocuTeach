/**
 * Truncate text to specified length
 * @param {string} text - Text to truncate
 * @param {number} length - Maximum length
 * @param {string} suffix - Suffix to add (default: '...')
 * @returns {string} - Truncated text
 */
const truncateText = (text, length = 100, suffix = '...') => {
    if (!text) return '';
    if (text.length <= length) return text;
    return text.substring(0, length) + suffix;
};

/**
 * Strip HTML tags from text
 * @param {string} html - HTML string
 * @returns {string} - Plain text
 */
const stripHtml = (html) => {
    if (!html) return '';
    return html.replace(/<[^>]*>/g, '');
};

/**
 * Escape HTML special characters
 * @param {string} text - Text to escape
 * @returns {string} - Escaped text
 */
const escapeHtml = (text) => {
    if (!text) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, (m) => map[m]);
};

/**
 * Unescape HTML entities
 * @param {string} text - Text to unescape
 * @returns {string} - Unescaped text
 */
const unescapeHtml = (text) => {
    if (!text) return '';
    const map = {
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&quot;': '"',
        '&#039;': "'"
    };
    return text.replace(/&amp;|&lt;|&gt;|&quot;|&#039;/g, (m) => map[m]);
};

/**
 * Slugify text (for URLs)
 * @param {string} text - Text to slugify
 * @returns {string} - Slugified text
 */
const slugify = (text) => {
    if (!text) return '';
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .trim();
};

/**
 * Capitalize first letter of each word
 * @param {string} text - Text to capitalize
 * @returns {string} - Capitalized text
 */
const capitalizeWords = (text) => {
    if (!text) return '';
    return text
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
};

/**
 * Count words in text
 * @param {string} text - Text to count words
 * @returns {number} - Word count
 */
const countWords = (text) => {
    if (!text) return 0;
    const cleanText = text.replace(/[^\w\s]/g, '');
    return cleanText.split(/\s+/).filter(word => word.length > 0).length;
};

/**
 * Count characters in text (excluding spaces)
 * @param {string} text - Text to count characters
 * @returns {number} - Character count
 */
const countCharacters = (text) => {
    if (!text) return 0;
    return text.replace(/\s/g, '').length;
};

/**
 * Extract keywords from text (simple implementation)
 * @param {string} text - Text to extract keywords from
 * @param {number} limit - Maximum number of keywords
 * @returns {string[]} - Array of keywords
 */
const extractKeywords = (text, limit = 10) => {
    if (!text) return [];
    
    // Remove special characters and convert to lowercase
    const cleanText = text.toLowerCase().replace(/[^\w\s]/g, '');
    
    // Split into words
    const words = cleanText.split(/\s+/);
    
    // Count word frequency
    const wordCount = {};
    const stopWords = new Set([
        'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
        'of', 'with', 'without', 'by', 'from', 'up', 'down', 'off', 'over',
        'under', 'above', 'below', 'between', 'among', 'through', 'during',
        'within', 'upon', 'towards', 'until', 'since', 'after', 'before'
    ]);
    
    for (const word of words) {
        if (word.length < 3 || stopWords.has(word)) continue;
        wordCount[word] = (wordCount[word] || 0) + 1;
    }
    
    // Sort by frequency and return top keywords
    return Object.entries(wordCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(entry => entry[0]);
};

/**
 * Calculate text similarity between two strings (Levenshtein distance based)
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @returns {number} - Similarity score between 0 and 1
 */
const calculateTextSimilarity = (str1, str2) => {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;
    
    // Normalize strings
    const s1 = str1.toLowerCase().replace(/[^\w\s]/g, '');
    const s2 = str2.toLowerCase().replace(/[^\w\s]/g, '');
    
    // Calculate Levenshtein distance
    const distance = levenshteinDistance(s1, s2);
    const maxLength = Math.max(s1.length, s2.length);
    
    if (maxLength === 0) return 0;
    return 1 - (distance / maxLength);
};

/**
 * Calculate Levenshtein distance between two strings
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @returns {number} - Levenshtein distance
 */
const levenshteinDistance = (str1, str2) => {
    const m = str1.length;
    const n = str2.length;
    
    if (m === 0) return n;
    if (n === 0) return m;
    
    const matrix = [];
    for (let i = 0; i <= m; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= n; j++) {
        matrix[0][j] = j;
    }
    
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }
    
    return matrix[m][n];
};

/**
 * Generate text summary (extract first few sentences)
 * @param {string} text - Text to summarize
 * @param {number} sentenceCount - Number of sentences to include
 * @returns {string} - Summary text
 */
const generateSummary = (text, sentenceCount = 3) => {
    if (!text) return '';
    
    // Split into sentences
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length <= sentenceCount) return text;
    
    return sentences.slice(0, sentenceCount).join('. ') + '.';
};

/**
 * Check if text contains profanity (simple implementation)
 * @param {string} text - Text to check
 * @param {string[]} profanityList - List of profane words
 * @returns {boolean} - True if contains profanity
 */
const containsProfanity = (text, profanityList = []) => {
    if (!text || profanityList.length === 0) return false;
    
    const lowerText = text.toLowerCase();
    for (const word of profanityList) {
        if (lowerText.includes(word.toLowerCase())) {
            return true;
        }
    }
    return false;
};

/**
 * Mask sensitive data in text (email, phone, etc.)
 * @param {string} text - Text to mask
 * @returns {string} - Masked text
 */
const maskSensitiveData = (text) => {
    if (!text) return '';
    
    // Mask email
    let masked = text.replace(
        /([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
        (match, username, domain) => {
            const maskedUsername = username.length > 3 
                ? username.substring(0, 2) + '***' 
                : '***';
            return maskedUsername + '@' + domain;
        }
    );
    
    // Mask phone number
    masked = masked.replace(
        /(\+?[0-9]{1,3}[-. ]?)?\(?[0-9]{3}\)?[-. ]?[0-9]{3}[-. ]?[0-9]{4}/g,
        '***-***-****'
    );
    
    return masked;
};

/**
 * Normalize text (remove extra spaces, convert to lowercase)
 * @param {string} text - Text to normalize
 * @returns {string} - Normalized text
 */
const normalizeText = (text) => {
    if (!text) return '';
    return text
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
};

/**
 * Check if text is valid JSON
 * @param {string} text - Text to check
 * @returns {boolean} - True if valid JSON
 */
const isValidJson = (text) => {
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
};

/**
 * Parse JSON safely
 * @param {string} text - JSON string
 * @param {any} defaultValue - Default value if parsing fails
 * @returns {any} - Parsed JSON or default value
 */
const safeParseJson = (text, defaultValue = null) => {
    try {
        return JSON.parse(text);
    } catch {
        return defaultValue;
    }
};

module.exports = {
    truncateText,
    stripHtml,
    escapeHtml,
    unescapeHtml,
    slugify,
    capitalizeWords,
    countWords,
    countCharacters,
    extractKeywords,
    calculateTextSimilarity,
    levenshteinDistance,
    generateSummary,
    containsProfanity,
    maskSensitiveData,
    normalizeText,
    isValidJson,
    safeParseJson
};