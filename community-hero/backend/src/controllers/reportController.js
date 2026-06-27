/**
 * Report Controller - Handle report creation, updates, and AI analysis
 */

const { getAIService } = require('../services/aiService');
const { GeoService } = require('../services/geoService');
const pool = require('../config/db');

const geoService = new GeoService(pool);
const aiService = getAIService();

class ReportController {
  /**
   * Create a new report with AI analysis
   * POST /api/reports
   */
  async createReport(req, res) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const { title, description, latitude, longitude, address } = req.body;
      const userId = req.user?.id; // From auth middleware
      
      // Validate required fields
      if (!title || !latitude || !longitude) {
        return res.status(400).json({
          error: 'Title, latitude, and longitude are required'
        });
      }
      
      // Process uploaded images
      const imageUrls = [];
      let imageBuffers = [];
      
      if (req.files && req.files.length > 0) {
        // In production: upload to Google Cloud Storage
        // For now, store paths locally
        imageUrls.push(...req.files.map(file => `/uploads/${file.filename}`));
        imageBuffers.push(...req.files.map(file => ({
          buffer: file.buffer,
          mimeType: file.mimetype
        })));
      }
      
      // Check for potential duplicates
      if (imageBuffers.length > 0) {
        const duplicates = await geoService.findPotentialDuplicates(
          latitude, 
          longitude, 
          'unknown', // Will update after AI analysis
          24 // 24 hour window
        );
        
        if (duplicates.length > 0) {
          return res.status(409).json({
            error: 'Potential duplicate report',
            message: 'Similar reports exist nearby in the last 24 hours',
            duplicates
          });
        }
      }
      
      // Run AI analysis on images (async, non-blocking for user experience)
      let aiAnalysis = null;
      if (imageBuffers.length > 0) {
        try {
          aiAnalysis = await aiService.batchAnalyzeImages(imageBuffers);
        } catch (aiError) {
          console.error('AI analysis failed, continuing without it:', aiError);
          // Continue without AI analysis
        }
      }
      
      // Create report in database
      const locationLiteral = geoService.createLocation(latitude, longitude);
      
      const insertQuery = `
        INSERT INTO reports (
          user_id,
          title,
          description,
          location,
          address,
          image_urls,
          ai_category,
          ai_severity,
          ai_confidence_score,
          ai_raw_response,
          status
        ) VALUES ($1, $2, $3, ${locationLiteral}, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `;
      
      const values = [
        userId || null,
        title,
        description || null,
        address || null,
        imageUrls.length > 0 ? imageUrls : null,
        aiAnalysis?.category || null,
        aiAnalysis?.severity || 'medium',
        aiAnalysis?.confidence_score || null,
        aiAnalysis ? JSON.stringify(aiAnalysis) : null,
        'pending'
      ];
      
      const result = await client.query(insertQuery, values);
      const newReport = result.rows[0];
      
      // Analyze text description if provided
      if (description && aiService) {
        try {
          const textAnalysis = await aiService.analyzeTextDescription(description);
          if (textAnalysis) {
            // Update report with additional insights (non-critical, so don't fail if this fails)
            await client.query(`
              UPDATE reports 
              SET ai_raw_response = ai_raw_response || $1
              WHERE id = $2
            `, [JSON.stringify({ text_analysis: textAnalysis }), newReport.id]);
          }
        } catch (e) {
          console.error('Text analysis failed:', e);
        }
      }
      
      await client.query('COMMIT');
      
      // Return success response
      res.status(201).json({
        message: 'Report created successfully',
        report: {
          id: newReport.id,
          title: newReport.title,
          description: newReport.description,
          location: { latitude, longitude },
          address: newReport.address,
          imageUrls: newReport.image_urls,
          aiAnalysis: aiAnalysis,
          status: newReport.status,
          createdAt: newReport.created_at
        },
        warnings: aiAnalysis?.parse_error ? ['AI analysis had low confidence'] : []
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Create report error:', error);
      
      res.status(500).json({
        error: 'Failed to create report',
        message: error.message
      });
    } finally {
      client.release();
    }
  }

  /**
   * Get reports near a location
   * GET /api/reports/nearby?lat=&lng=&radius=
   */
  async getNearbyReports(req, res) {
    try {
      const { lat, lng, radius = 5, status, category } = req.query;
      
      const latitude = parseFloat(lat);
      const longitude = parseFloat(lng);
      
      if (isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({
          error: 'Valid latitude and longitude are required'
        });
      }
      
      const reports = await geoService.findReportsByRadius(
        latitude,
        longitude,
        parseFloat(radius),
        { status, category }
      );
      
      res.json({
        count: reports.length,
        searchParams: { latitude, longitude, radiusKm: radius },
        reports
      });
      
    } catch (error) {
      console.error('Get nearby reports error:', error);
      res.status(500).json({
        error: 'Failed to fetch reports',
        message: error.message
      });
    }
  }

  /**
   * Get heatmap clusters for map visualization
   * GET /api/reports/heatmap?zoom=&bounds=
   */
  async getHeatmapData(req, res) {
    try {
      const { zoom, north, south, east, west } = req.query;
      
      const bounds = {
        north: parseFloat(north),
        south: parseFloat(south),
        east: parseFloat(east),
        west: parseFloat(west)
      };
      
      const clusters = await geoService.getReportClusters(
        parseInt(zoom) || 10,
        bounds
      );
      
      res.json({
        zoomLevel: zoom,
        bounds,
        clusters
      });
      
    } catch (error) {
      console.error('Get heatmap data error:', error);
      res.status(500).json({
        error: 'Failed to fetch heatmap data',
        message: error.message
      });
    }
  }

  /**
   * Get a single report by ID
   * GET /api/reports/:id
   */
  async getReportById(req, res) {
    try {
      const { id } = req.params;
      
      const query = `
        SELECT 
          r.*,
          ST_X(r.location::geometry) as longitude,
          ST_Y(r.location::geometry) as latitude,
          u.full_name as reporter_name,
          u.avatar_url as reporter_avatar,
          (
            SELECT COUNT(*) 
            FROM verifications v 
            WHERE v.report_id = r.id AND v.verification_type = 'confirm'
          ) as confirmations,
          (
            SELECT COUNT(*) 
            FROM verifications v 
            WHERE v.report_id = r.id AND v.verification_type = 'deny'
          ) as denials
        FROM reports r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.id = $1
      `;
      
      const result = await pool.query(query, [id]);
      
      if (result.rows.length === 0) {
        return res.status(404).json({
          error: 'Report not found'
        });
      }
      
      const report = result.rows[0];
      
      res.json({
        report: {
          id: report.id,
          title: report.title,
          description: report.description,
          location: {
            latitude: parseFloat(report.latitude),
            longitude: parseFloat(report.longitude)
          },
          address: report.address,
          imageUrls: report.image_urls,
          aiAnalysis: {
            category: report.ai_category,
            severity: report.ai_severity,
            confidenceScore: parseFloat(report.ai_confidence_score),
            rawResponse: report.ai_raw_response
          },
          status: report.status,
          priority: report.priority,
          verificationCount: report.verification_count,
          confirmations: parseInt(report.confirmations),
          denials: parseInt(report.denials),
          reporter: {
            name: report.reporter_name,
            avatar: report.reporter_avatar
          },
          assignedTo: report.assigned_to,
          resolvedAt: report.resolved_at,
          resolutionNotes: report.resolution_notes,
          createdAt: report.created_at,
          updatedAt: report.updated_at
        }
      });
      
    } catch (error) {
      console.error('Get report error:', error);
      res.status(500).json({
        error: 'Failed to fetch report',
        message: error.message
      });
    }
  }

  /**
   * Verify a report (community verification)
   * POST /api/reports/:id/verify
   */
  async verifyReport(req, res) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const { id } = req.params;
      const userId = req.user.id;
      const { verificationType = 'confirm', comment } = req.body;
      
      // Check if user already verified this report
      const existingVerification = await client.query(`
        SELECT * FROM verifications 
        WHERE report_id = $1 AND user_id = $2
      `, [id, userId]);
      
      if (existingVerification.rows.length > 0) {
        return res.status(409).json({
          error: 'Already verified',
          message: 'You have already verified this report'
        });
      }
      
      // Create verification
      const insertVerification = `
        INSERT INTO verifications (report_id, user_id, verification_type, comment)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      
      await client.query(insertVerification, [id, userId, verificationType, comment || null]);
      
      // Update verification count
      const updateCount = `
        UPDATE reports 
        SET verification_count = verification_count + 1
        WHERE id = $1
        RETURNING verification_count, status
      `;
      
      const updateResult = await client.query(updateCount, [id]);
      const newCount = updateResult.rows[0].verification_count;
      const currentStatus = updateResult.rows[0].status;
      
      // Auto-verify if threshold reached (3 unique verifications)
      let statusChanged = false;
      if (newCount >= 3 && currentStatus === 'pending') {
        await client.query(`
          UPDATE reports 
          SET status = 'verified', verified_at = NOW()
          WHERE id = $1
        `, [id]);
        statusChanged = true;
        
        // Notify authorities about verified report
        // (In production: send email/push notification)
        console.log(`Report ${id} auto-verified, notifying authorities...`);
      }
      
      await client.query('COMMIT');
      
      res.json({
        message: 'Verification recorded',
        verificationCount: newCount,
        isVerified: newCount >= 3,
        statusChanged,
        newStatus: statusChanged ? 'verified' : currentStatus
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Verify report error:', error);
      
      if (error.code === '23505') { // Unique violation
        return res.status(409).json({
          error: 'Duplicate verification',
          message: 'You have already verified this report'
        });
      }
      
      res.status(500).json({
        error: 'Failed to verify report',
        message: error.message
      });
    } finally {
      client.release();
    }
  }

  /**
   * Update report status (for authorities)
   * PATCH /api/reports/:id/status
   */
  async updateReportStatus(req, res) {
    try {
      const { id } = req.params;
      const { status, resolutionNotes, assignedTo } = req.body;
      
      const validStatuses = ['pending', 'verified', 'in_progress', 'resolved', 'rejected', 'duplicate'];
      
      if (status && !validStatuses.includes(status)) {
        return res.status(400).json({
          error: 'Invalid status',
          validStatuses
        });
      }
      
      const updates = [];
      const values = [];
      let paramCount = 1;
      
      if (status) {
        updates.push(`status = $${paramCount}`);
        values.push(status);
        paramCount++;
        
        if (status === 'resolved') {
          updates.push(`resolved_at = NOW()`);
        }
      }
      
      if (resolutionNotes) {
        updates.push(`resolution_notes = $${paramCount}`);
        values.push(resolutionNotes);
        paramCount++;
      }
      
      if (assignedTo) {
        updates.push(`assigned_to = $${paramCount}`);
        values.push(assignedTo);
        paramCount++;
      }
      
      if (updates.length === 0) {
        return res.status(400).json({
          error: 'No updates provided'
        });
      }
      
      values.push(id);
      
      const query = `
        UPDATE reports 
        SET ${updates.join(', ')}, updated_at = NOW()
        WHERE id = $${paramCount}
        RETURNING *
      `;
      
      const result = await pool.query(query, values);
      
      res.json({
        message: 'Report updated',
        report: result.rows[0]
      });
      
    } catch (error) {
      console.error('Update status error:', error);
      res.status(500).json({
        error: 'Failed to update report',
        message: error.message
      });
    }
  }

  /**
   * Delete a report (only by owner or admin)
   * DELETE /api/reports/:id
   */
  async deleteReport(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const userRole = req.user.role;
      
      // Check ownership or admin role
      const checkQuery = `
        SELECT user_id FROM reports WHERE id = $1
      `;
      
      const result = await pool.query(checkQuery, [id]);
      
      if (result.rows.length === 0) {
        return res.status(404).json({
          error: 'Report not found'
        });
      }
      
      const reportOwnerId = result.rows[0].user_id;
      
      if (reportOwnerId !== userId && userRole !== 'admin' && userRole !== 'moderator') {
        return res.status(403).json({
          error: 'Unauthorized',
          message: 'You can only delete your own reports'
        });
      }
      
      // Soft delete: update status to rejected
      await pool.query(`
        UPDATE reports 
        SET status = 'rejected', updated_at = NOW()
        WHERE id = $1
      `, [id]);
      
      res.json({
        message: 'Report deleted successfully'
      });
      
    } catch (error) {
      console.error('Delete report error:', error);
      res.status(500).json({
        error: 'Failed to delete report',
        message: error.message
      });
    }
  }
}

module.exports = new ReportController();
