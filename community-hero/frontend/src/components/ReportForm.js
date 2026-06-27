'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { reportsApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { FiUpload, FiX, FiMapPin } from 'react-icons/fi';

/**
 * Report Form Component
 * Allows users to submit new infrastructure issue reports
 */
export default function ReportForm({ onSuccess, initialLocation = null }) {
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(initialLocation || null);
  const [address, setAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);

  // Handle file uploads
  const onDrop = useCallback((acceptedFiles) => {
    setFiles((prev) => [...prev, ...acceptedFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp'],
    },
    maxFiles: 5,
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Get current location
  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      return;
    }

    toast.loading('Getting your location...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const loc = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setLocation(loc);
        toast.success('Location captured!');
      },
      (error) => {
        toast.error('Unable to get your location. Please enable location services.');
        console.error('Geolocation error:', error);
      }
    );
  };

  // Manual location selection (could integrate with map component)
  const selectLocationOnMap = () => {
    toast('Click on the map to select a location');
    // In full implementation, this would open a map modal
  };

  // Submit report
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (!title.trim()) {
      toast.error('Please enter a title');
      return;
    }

    if (!location) {
      toast.error('Please select a location');
      return;
    }

    if (files.length === 0) {
      toast.error('Please upload at least one photo');
      return;
    }

    setIsSubmitting(true);

    try {
      // Create form data for file upload
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('latitude', location.lat);
      formData.append('longitude', location.lng);
      formData.append('address', address);

      files.forEach((file) => {
        formData.append('images', file);
      });

      // Submit to API
      const response = await reportsApi.create(formData);

      // Store AI analysis results
      if (response.data.report.aiAnalysis) {
        setAiAnalysis(response.data.report.aiAnalysis);
      }

      toast.success('Report submitted successfully!');

      // Reset form
      setTitle('');
      setDescription('');
      setFiles([]);
      setLocation(null);
      setAddress('');
      setAiAnalysis(null);

      // Call success callback
      if (onSuccess) {
        onSuccess(response.data.report);
      }
    } catch (error) {
      console.error('Submit error:', error);

      if (error.response?.status === 409) {
        toast.error('A similar report already exists nearby');
      } else {
        toast.error('Failed to submit report. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Title */}
      <div>
        <label htmlFor="title" className="block text-sm font-medium mb-2">
          Issue Title *
        </label>
        <input
          type="text"
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g., Large pothole on Main Street"
          className="input-field"
          required
        />
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className="block text-sm font-medium mb-2">
          Description
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Provide additional details about the issue..."
          rows={4}
          className="input-field"
        />
      </div>

      {/* Location */}
      <div>
        <label className="block text-sm font-medium mb-2">
          Location *
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={getCurrentLocation}
            className="btn-secondary flex items-center gap-2"
          >
            <FiMapPin />
            Use Current Location
          </button>
          <button
            type="button"
            onClick={selectLocationOnMap}
            className="btn-secondary"
          >
            Select on Map
          </button>
        </div>
        {location && (
          <div className="mt-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <p className="text-sm text-green-700 dark:text-green-300">
              📍 Selected: {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
            </p>
          </div>
        )}
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Street address (optional)"
          className="input-field mt-2"
        />
      </div>

      {/* Photo Upload */}
      <div>
        <label className="block text-sm font-medium mb-2">
          Photos *
        </label>
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            isDragActive
              ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
              : 'border-gray-300 dark:border-gray-600 hover:border-blue-400'
          }`}
        >
          <input {...getInputProps()} />
          <FiUpload className="mx-auto h-12 w-12 text-gray-400" />
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {isDragActive
              ? 'Drop the photos here...'
              : 'Drag & drop photos here, or click to select'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Up to 5 photos (JPEG, PNG, WebP - max 10MB each)
          </p>
        </div>

        {/* File previews */}
        {files.length > 0 && (
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
            {files.map((file, index) => (
              <div key={index} className="relative group">
                <img
                  src={URL.createObjectURL(file)}
                  alt={`Preview ${index + 1}`}
                  className="w-full h-24 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <FiX size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Analysis Preview */}
      {aiAnalysis && (
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
            AI Analysis Results
          </h4>
          <div className="space-y-2 text-sm">
            <p>
              <span className="font-medium">Category:</span> {aiAnalysis.category}
            </p>
            <p>
              <span className="font-medium">Severity:</span>{' '}
              <span className={`px-2 py-1 rounded-full text-xs severity-${aiAnalysis.severity}`}>
                {aiAnalysis.severity}
              </span>
            </p>
            <p>
              <span className="font-medium">Confidence:</span>{' '}
              {aiAnalysis.confidence_score}%
            </p>
            <p>
              <span className="font-medium">Description:</span>{' '}
              {aiAnalysis.description}
            </p>
          </div>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full btn-primary py-3 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? 'Submitting...' : 'Submit Report'}
      </button>
    </form>
  );
}
