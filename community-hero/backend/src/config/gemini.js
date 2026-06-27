/**
 * Gemini API Configuration
 * Initialize Google Generative AI client
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

// Validate API key exists
if (!process.env.GEMINI_API_KEY) {
  console.warn('⚠️  GEMINI_API_KEY not set. AI features will be disabled.');
}

// Initialize Gemini client
let genAI = null;
let model = null;

function initializeGemini() {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  try {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    
    // Use gemini-1.5-flash for fast, cost-effective analysis
    model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
      generationConfig: {
        temperature: 0.2, // Low temperature for consistent, factual responses
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
      }
    });

    console.log('✅ Gemini AI initialized (model: gemini-1.5-flash)');
    return model;
  } catch (error) {
    console.error('❌ Failed to initialize Gemini AI:', error.message);
    return null;
  }
}

// Auto-initialize on module load
initializeGemini();

module.exports = {
  getGenAI: () => genAI,
  getModel: () => model,
  initializeGemini
};
