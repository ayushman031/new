/**
 * AI Service - Google Gemini Vision API Integration
 * Handles image analysis for infrastructure issue classification
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

class AIService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    this.modelName = 'gemini-1.5-flash'; // Fast and cost-effective for this use case
    
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not set');
    }
    
    this.genAI = new GoogleGenerativeAI(this.apiKey);
    this.model = this.genAI.getGenerativeModel({ model: this.modelName });
  }

  /**
   * Analyze an image to classify infrastructure issues
   * @param {Buffer} imageBuffer - The image file buffer
   * @param {string} mimeType - The MIME type of the image (e.g., 'image/jpeg')
   * @returns {Promise<Object>} - Parsed AI response with category, severity, and confidence
   */
  async analyzeInfrastructureImage(imageBuffer, mimeType = 'image/jpeg') {
    try {
      // Convert buffer to base64
      const base64Image = imageBuffer.toString('base64');
      
      // Create prompt for structured analysis
      const prompt = `
Analyze this image for infrastructure issues. You are helping a civic engagement platform categorize community problems.

Return ONLY a valid JSON object with the following structure (no markdown, no extra text):
{
  "category": "one of: pothole, streetlight, water-leak, garbage, sidewalk-damage, traffic-sign, drainage, electrical-hazard, graffiti, other",
  "severity": "one of: low, medium, high, critical",
  "confidence_score": number between 0-100,
  "description": "brief description of what you see (max 2 sentences)",
  "suggested_action": "recommended action for authorities",
  "is_urgent": boolean,
  "alternative_categories": ["array of other possible categories if uncertain"]
}

Severity guidelines:
- critical: Immediate danger to life/property (electrical hazards, major water leaks)
- high: Needs attention within 24-48 hours (large potholes, flooding)
- medium: Should be fixed within a week (broken streetlights, sidewalk damage)
- low: Cosmetic or minor issues (small litter, minor graffiti)

Be conservative in severity assessment. If unsure, choose lower severity.
`;

      // Call Gemini API with image and prompt
      const result = await this.model.generateContent([
        {
          inlineData: {
            mimeType: mimeType,
            data: base64Image
          }
        },
        { text: prompt }
      ]);

      const response = await result.response;
      const responseText = response.text().trim();
      
      // Parse JSON from response (handle potential markdown code blocks)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? jsonMatch[0] : responseText;
      
      let parsedResponse;
      try {
        parsedResponse = JSON.parse(jsonString);
      } catch (parseError) {
        console.error('Failed to parse AI response as JSON:', parseError);
        console.error('Raw response:', responseText);
        
        // Fallback: return structured error
        return {
          category: 'other',
          severity: 'medium',
          confidence_score: 0,
          description: 'AI failed to parse response',
          suggested_action: 'Manual review required',
          is_urgent: false,
          alternative_categories: [],
          raw_response: responseText,
          parse_error: true
        };
      }

      // Validate and normalize response
      const validatedResponse = this.validateAIResponse(parsedResponse);
      
      // Add metadata
      validatedResponse.raw_response = responseText;
      validatedResponse.analyzed_at = new Date().toISOString();
      validatedResponse.model_version = this.modelName;

      return validatedResponse;

    } catch (error) {
      console.error('Gemini API error:', error);
      
      // Return graceful fallback
      return {
        category: 'other',
        severity: 'medium',
        confidence_score: 0,
        description: 'AI analysis failed',
        suggested_action: 'Manual review required',
        is_urgent: false,
        alternative_categories: [],
        error: error.message,
        analyzed_at: new Date().toISOString()
      };
    }
  }

  /**
   * Validate and normalize AI response
   * @param {Object} response - Raw AI response
   * @returns {Object} - Validated response
   */
  validateAIResponse(response) {
    const validCategories = [
      'pothole', 'streetlight', 'water-leak', 'garbage', 
      'sidewalk-damage', 'traffic-sign', 'drainage', 
      'electrical-hazard', 'graffiti', 'other'
    ];
    
    const validSeverities = ['low', 'medium', 'high', 'critical'];

    // Validate category
    if (!response.category || !validCategories.includes(response.category.toLowerCase())) {
      response.category = 'other';
    } else {
      response.category = response.category.toLowerCase();
    }

    // Validate severity
    if (!response.severity || !validSeverities.includes(response.severity.toLowerCase())) {
      response.severity = 'medium';
    } else {
      response.severity = response.severity.toLowerCase();
    }

    // Validate confidence score
    if (typeof response.confidence_score !== 'number' || 
        response.confidence_score < 0 || response.confidence_score > 100) {
      response.confidence_score = 50;
    }

    // Ensure required fields exist
    response.description = response.description || 'No description provided';
    response.suggested_action = response.suggested_action || 'Investigate and address as needed';
    response.is_urgent = response.is_urgent || false;
    response.alternative_categories = Array.isArray(response.alternative_categories) 
      ? response.alternative_categories 
      : [];

    return response;
  }

  /**
   * Analyze text description for additional context
   * @param {string} text - User-provided description
   * @returns {Promise<Object>} - Extracted insights
   */
  async analyzeTextDescription(text) {
    try {
      const prompt = `
Analyze this citizen report description. Extract key information and return JSON:
{
  "mentioned_keywords": ["array of relevant keywords"],
  "estimated_urgency": "one of: low, medium, high, critical",
  "time_sensitive_phrases": ["array of time-related phrases found"],
  "safety_concerns": boolean,
  "affects_traffic": boolean,
  "affects_pedestrians": boolean
}

Report: "${text}"
`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const responseText = response.text().trim();
      
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? jsonMatch[0] : responseText;
      
      try {
        return JSON.parse(jsonString);
      } catch (e) {
        return {
          mentioned_keywords: [],
          estimated_urgency: 'medium',
          time_sensitive_phrases: [],
          safety_concerns: false,
          affects_traffic: false,
          affects_pedestrians: false
        };
      }
    } catch (error) {
      console.error('Text analysis error:', error);
      return null;
    }
  }

  /**
   * Batch analyze multiple images for the same report
   * @param {Array<{buffer: Buffer, mimeType: string}>} images - Array of images
   * @returns {Promise<Object>} - Aggregated analysis results
   */
  async batchAnalyzeImages(images) {
    if (!images || images.length === 0) {
      throw new Error('No images provided for analysis');
    }

    // Analyze first image as primary
    const primaryAnalysis = await this.analyzeInfrastructureImage(
      images[0].buffer,
      images[0].mimeType
    );

    // If multiple images, analyze remaining and aggregate
    if (images.length > 1) {
      const additionalAnalyses = await Promise.all(
        images.slice(1).map(img => 
          this.analyzeInfrastructureImage(img.buffer, img.mimeType)
        )
      );

      // Aggregate confidence scores
      const allScores = [primaryAnalysis.confidence_score, ...additionalAnalyses.map(a => a.confidence_score)];
      primaryAnalysis.aggregated_confidence_score = 
        allScores.reduce((sum, score) => sum + score, 0) / allScores.length;

      // Collect all categories mentioned
      const allCategories = new Set([
        primaryAnalysis.category,
        ...additionalAnalyses.map(a => a.category)
      ]);
      primaryAnalysis.categories_detected = Array.from(allCategories);

      // Upgrade severity if any image shows higher urgency
      const severityOrder = { low: 1, medium: 2, high: 3, critical: 4 };
      const maxSeverity = [...allAnalyses, primaryAnalysis].reduce((max, curr) => 
        severityOrder[curr.severity] > severityOrder[max] ? curr.severity : max
      , 'low');
      
      primaryAnalysis.final_severity = maxSeverity;
    }

    return primaryAnalysis;
  }
}

// Singleton instance
let aiServiceInstance = null;

function getAIService() {
  if (!aiServiceInstance) {
    aiServiceInstance = new AIService();
  }
  return aiServiceInstance;
}

module.exports = {
  AIService,
  getAIService
};
