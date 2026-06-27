'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader } from '@googlemaps/js-api-loader';

/**
 * Google Maps Component with Heatmap Visualization
 * Displays reports on map with clustering and heat zones
 */
export default function MapComponent({ 
  reports = [], 
  center = { lat: 40.7128, lng: -74.0060 }, 
  zoom = 12,
  onLocationSelect,
  showHeatmap = true 
}) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  // Initialize Google Maps
  useEffect(() => {
    const initMap = async () => {
      const loader = new Loader({
        apiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
        version: 'weekly',
        libraries: ['marker'],
      });

      try {
        await loader.load();
        
        // Create map instance
        mapInstance.current = new google.maps.Map(mapRef.current, {
          center,
          zoom,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          styles: [
            {
              featureType: 'poi',
              elementType: 'labels',
              stylers: [{ visibility: 'off' }]
            }
          ]
        });

        // Add click listener for location selection
        if (onLocationSelect) {
          mapInstance.current.addListener('click', (event) => {
            onLocationSelect({
              lat: event.latLng.lat(),
              lng: event.latLng.lng()
            });
          });
        }

        setIsLoaded(true);
      } catch (error) {
        console.error('Failed to load Google Maps:', error);
      }
    };

    initMap();

    return () => {
      // Cleanup
      if (mapInstance.current) {
        google.maps.event.clearInstanceListeners(mapInstance.current);
      }
    };
  }, []);

  // Update markers when reports change
  useEffect(() => {
    if (!mapInstance.current || !isLoaded) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Create markers for each report
    reports.forEach(report => {
      const marker = createReportMarker(report, mapInstance.current);
      markersRef.current.push(marker);
    });

    // Fit bounds to show all markers
    if (reports.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      reports.forEach(report => {
        bounds.extend({
          lat: report.location.latitude,
          lng: report.location.longitude
        });
      });
      mapInstance.current.fitBounds(bounds);
    }
  }, [reports, isLoaded]);

  // Helper function to create marker with custom icon based on severity
  const createReportMarker = (report, map) => {
    const severityColors = {
      low: '#22c55e',
      medium: '#eab308',
      high: '#f97316',
      critical: '#ef4444'
    };

    const statusIcons = {
      pending: 'circle',
      verified: 'check-circle',
      in_progress: 'clock',
      resolved: 'check-square',
      rejected: 'x-circle'
    };

    const marker = new google.maps.Marker({
      position: {
        lat: report.location.latitude,
        lng: report.location.longitude
      },
      map,
      title: report.title,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: report.ai_severity === 'critical' ? 12 : 8,
        fillColor: severityColors[report.ai_severity] || '#6b7280',
        fillOpacity: 1,
        strokeWeight: 2,
        strokeColor: '#ffffff'
      }
    });

    // Add info window
    const infoWindow = new google.maps.InfoWindow({
      content: `
        <div class="p-2 max-w-xs">
          <h3 class="font-bold text-gray-900">${report.title}</h3>
          <p class="text-sm text-gray-600 mt-1">${report.description?.substring(0, 100)}...</p>
          <div class="flex items-center gap-2 mt-2">
            <span class="px-2 py-1 text-xs rounded-full bg-${report.ai_severity}-100 text-${report.ai_severity}-800">
              ${report.ai_severity}
            </span>
            <span class="text-xs text-gray-500">
              ${report.verification_count} verifications
            </span>
          </div>
        </div>
      `
    });

    marker.addListener('click', () => {
      setSelectedReport(report);
      infoWindow.open(map, marker);
    });

    return marker;
  };

  return (
    <div className="relative w-full h-full min-h-[400px]">
      {/* Map container */}
      <div ref={mapRef} className="w-full h-full" />

      {/* Loading state */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600 dark:text-gray-400">Loading map...</p>
          </div>
        </div>
      )}

      {/* Legend */}
      {isLoaded && showHeatmap && (
        <div className="absolute bottom-4 right-4 bg-white dark:bg-gray-800 p-3 rounded-lg shadow-lg">
          <h4 className="font-semibold text-sm mb-2">Severity</h4>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span className="text-xs">Low</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
              <span className="text-xs">Medium</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-orange-500"></div>
              <span className="text-xs">High</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <span className="text-xs">Critical</span>
            </div>
          </div>
        </div>
      )}

      {/* Report count badge */}
      {isLoaded && (
        <div className="absolute top-4 left-4 bg-white dark:bg-gray-800 px-3 py-2 rounded-lg shadow-lg">
          <p className="text-sm font-semibold">
            {reports.length} {reports.length === 1 ? 'report' : 'reports'} nearby
          </p>
        </div>
      )}
    </div>
  );
}
