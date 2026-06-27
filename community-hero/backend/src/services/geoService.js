/**
 * Geo Service - Geospatial queries and location-based features
 * PostgreSQL/PostGIS implementation
 */

const { Pool } = require('pg');

class GeoService {
  constructor(pool) {
    this.pool = pool;
  }

  /**
   * Find all reports within a specified radius of a location
   * @param {number} latitude - Center point latitude
   * @param {number} longitude - Center point longitude
   * @param {number} radiusKm - Search radius in kilometers (default: 5)
   * @param {Object} options - Additional filter options
   * @returns {Promise<Array>} - Array of reports
   */
  async findReportsByRadius(latitude, longitude, radiusKm = 5, options = {}) {
    const {
      status = null,
      category = null,
      limit = 50,
      offset = 0
    } = options;

    // Validate coordinates
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new Error('Invalid coordinates provided');
    }

    const query = `
      SELECT 
        r.id,
        r.title,
        r.description,
        r.ai_category,
        r.ai_severity,
        r.ai_confidence_score,
        r.status,
        r.priority,
        r.verification_count,
        r.created_at,
        r.image_urls,
        ST_X(r.location::geometry) as longitude,
        ST_Y(r.location::geometry) as latitude,
        ST_Distance(
          r.location::geography,
          ST_MakePoint($1, $2)::geography
        ) as distance_meters
      FROM reports r
      WHERE ST_DWithin(
        r.location::geography,
        ST_MakePoint($1, $2)::geography,
        $3 * 1000
      )
      ${status ? 'AND r.status = $4' : ''}
      ${category ? "AND r.ai_category = $5" : ''}
      ORDER BY distance_meters ASC, r.priority ASC, r.created_at DESC
      LIMIT $6 OFFSET $7
    `;

    const values = [longitude, latitude, radiusKm];
    let paramCount = 3;

    if (status) {
      values.push(status);
      paramCount++;
    }
    
    if (category) {
      values.push(category);
      paramCount++;
    }
    
    values.push(limit, offset);

    try {
      const result = await this.pool.query(query, values);
      
      // Transform results to include distance in km
      return result.rows.map(row => ({
        id: row.id,
        title: row.title,
        description: row.description,
        category: row.ai_category,
        severity: row.ai_severity,
        confidenceScore: parseFloat(row.ai_confidence_score),
        status: row.status,
        priority: row.priority,
        verificationCount: row.verification_count,
        createdAt: row.created_at,
        imageUrls: row.image_urls,
        location: {
          type: 'Point',
          coordinates: [row.longitude, row.latitude]
        },
        distanceMeters: Math.round(row.distance_meters),
        distanceKm: (row.distance_meters / 1000).toFixed(2)
      }));
    } catch (error) {
      console.error('Geospatial query error:', error);
      throw new Error('Failed to fetch nearby reports');
    }
  }

  /**
   * Get reports clustered by geographic area for heatmap visualization
   * @param {number} zoomLevel - Map zoom level (determines grid size)
   * @param {Object} bounds - Geographic bounds {north, south, east, west}
   * @returns {Promise<Array>} - Aggregated report clusters
   */
  async getReportClusters(zoomLevel, bounds) {
    // Calculate grid cell size based on zoom level
    const cellSize = this.calculateCellSize(zoomLevel);

    const query = `
      SELECT 
        ROUND(ST_X(location::geometry) / $1) * $1 as grid_lon,
        ROUND(ST_Y(location::geometry) / $2) * $2 as grid_lat,
        COUNT(*) as report_count,
        AVG(CASE 
          WHEN ai_severity = 'critical' THEN 4
          WHEN ai_severity = 'high' THEN 3
          WHEN ai_severity = 'medium' THEN 2
          WHEN ai_severity = 'low' THEN 1
          ELSE 2
        END) as avg_severity,
        ARRAY_AGG(DISTINCT ai_category) as categories,
        MAX(created_at) as latest_report
      FROM reports
      WHERE ST_X(location::geometry) BETWEEN $3 AND $4
        AND ST_Y(location::geometry) BETWEEN $5 AND $6
        AND status IN ('pending', 'verified', 'in_progress')
      GROUP BY grid_lon, grid_lat
      HAVING COUNT(*) > 0
    `;

    const values = [
      cellSize,
      cellSize,
      bounds.west,
      bounds.east,
      bounds.south,
      bounds.north
    ];

    try {
      const result = await this.pool.query(query, values);
      
      return result.rows.map(row => ({
        center: {
          longitude: parseFloat(row.grid_lon),
          latitude: parseFloat(row.grid_lat)
        },
        reportCount: parseInt(row.report_count),
        avgSeverity: parseFloat(row.avg_severity).toFixed(2),
        categories: row.categories,
        latestReport: row.latest_report,
        intensity: this.calculateIntensity(row.report_count, row.avg_severity)
      }));
    } catch (error) {
      console.error('Cluster query error:', error);
      throw new Error('Failed to fetch report clusters');
    }
  }

  /**
   * Calculate grid cell size based on zoom level
   * Higher zoom = smaller cells
   */
  calculateCellSize(zoomLevel) {
    // Approximate degrees per cell at different zoom levels
    const cellSizes = {
      1: 10,    // Very zoomed out
      2: 5,
      3: 2.5,
      4: 1.5,
      5: 1,
      6: 0.5,
      7: 0.25,
      8: 0.1,
      9: 0.05,
      10: 0.025,
      11: 0.01,
      12: 0.005,
      13: 0.002,
      14: 0.001,
      15: 0.0005
    };
    
    return cellSizes[Math.min(zoomLevel, 15)] || 0.0005;
  }

  /**
   * Calculate heatmap intensity (0-1 scale)
   */
  calculateIntensity(reportCount, avgSeverity) {
    const countFactor = Math.min(reportCount / 10, 1); // Normalize count
    const severityFactor = (avgSeverity - 1) / 3; // Normalize severity (1-4 range)
    
    return Math.min(1, (countFactor * 0.6 + severityFactor * 0.4));
  }

  /**
   * Find duplicate reports near a location (to prevent spam)
   * @param {number} latitude 
   * @param {number} longitude 
   * @param {string} category 
   * @param {number} timeWindowHours - Reports within this time window
   * @returns {Promise<Array>} - Potential duplicates
   */
  async findPotentialDuplicates(latitude, longitude, category, timeWindowHours = 24) {
    const query = `
      SELECT 
        r.id,
        r.title,
        r.ai_category,
        r.status,
        r.created_at,
        ST_Distance(
          r.location::geography,
          ST_MakePoint($1, $2)::geography
        ) as distance_meters
      FROM reports r
      WHERE ST_DWithin(
        r.location::geography,
        ST_MakePoint($1, $2)::geography,
        100 -- Within 100 meters
      )
      AND r.ai_category = $3
      AND r.created_at > NOW() - INTERVAL '${timeWindowHours} hours'
      ORDER BY distance_meters ASC
      LIMIT 5
    `;

    try {
      const result = await this.pool.query(query, [longitude, latitude, category]);
      
      return result.rows.map(row => ({
        id: row.id,
        title: row.title,
        category: row.ai_category,
        status: row.status,
        createdAt: row.created_at,
        distanceMeters: Math.round(row.distance_meters)
      }));
    } catch (error) {
      console.error('Duplicate check error:', error);
      return [];
    }
  }

  /**
   * Get statistics for a specific area (neighborhood/district)
   * @param {Object} polygon - GeoJSON polygon coordinates
   * @returns {Promise<Object>} - Area statistics
   */
  async getAreaStatistics(polygon) {
    const query = `
      SELECT 
        COUNT(*) as total_reports,
        COUNT(*) FILTER (WHERE status = 'resolved') as resolved_count,
        COUNT(*) FILTER (WHERE status = 'verified') as verified_count,
        COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
        AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600) as avg_resolution_hours,
        MODE() WITHIN GROUP (ORDER BY ai_category) as most_common_category,
        AVG(ai_confidence_score) as avg_ai_confidence,
        COUNT(DISTINCT user_id) as unique_reporters
      FROM reports
      WHERE ST_Within(
        location::geometry,
        ST_GeomFromGeoJSON($1)
      )
    `;

    try {
      const result = await this.pool.query(query, [JSON.stringify(polygon)]);
      const stats = result.rows[0];
      
      return {
        totalReports: parseInt(stats.total_reports),
        resolvedCount: parseInt(stats.resolved_count),
        verifiedCount: parseInt(stats.verified_count),
        pendingCount: parseInt(stats.pending_count),
        avgResolutionHours: parseFloat(stats.avg_resolution_hours) || 0,
        mostCommonCategory: stats.most_common_category,
        avgAiConfidence: parseFloat(stats.avg_ai_confidence) || 0,
        uniqueReporters: parseInt(stats.unique_reporters),
        resolutionRate: stats.total_reports > 0 
          ? (parseInt(stats.resolved_count) / parseInt(stats.total_reports) * 100).toFixed(2)
          : 0
      };
    } catch (error) {
      console.error('Area statistics error:', error);
      throw new Error('Failed to fetch area statistics');
    }
  }

  /**
   * Convert address to coordinates using database-stored geocoding
   * (In production, integrate with Google Maps Geocoding API)
   */
  async geocodeAddress(address) {
    // Placeholder for geocoding integration
    // In production, call Google Maps Geocoding API
    console.log('Geocoding address:', address);
    
    // Return mock coordinates for development
    return {
      latitude: 40.7128,
      longitude: -74.0060,
      formattedAddress: address
    };
  }

  /**
   * Create a report location from coordinates
   * @param {number} latitude 
   * @param {number} longitude 
   * @returns {string} - PostGIS geography literal
   */
  createLocation(latitude, longitude) {
    // Validate coordinates
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new Error('Invalid coordinates');
    }
    
    // Return PostGIS geography literal
    return `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography`;
  }
}

module.exports = { GeoService };
