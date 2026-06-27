'use client';

import { useState } from 'react';
import Link from 'next/link';
import MapComponent from '@/components/MapComponent';
import IssueCard from '@/components/IssueCard';
import { reportsApi } from '@/lib/api';
import useSWR from 'swr';
import { FiFilter, FiRefreshCw } from 'react-icons/fi';

export default function DashboardPage() {
  const [filters, setFilters] = useState({
    status: '',
    category: '',
    severity: '',
  });

  // Fetch reports from API
  const { data, error, isLoading, mutate } = useSWR(
    '/api/reports/nearby?lat=40.7128&lng=-74.0060&radius=10',
    async (url) => {
      const response = await reportsApi.getNearby(40.7128, -74.0060, 10, filters);
      return response.data;
    },
    { refreshInterval: 30000 } // Refresh every 30 seconds
  );

  const reports = data?.reports || [];

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">Failed to load reports</p>
          <button onClick={() => mutate()} className="btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Dashboard</h1>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Monitor and manage community reports
              </p>
            </div>
            
            <div className="flex gap-2">
              <Link href="/" className="btn-secondary">
                Back to Home
              </Link>
              <button
                onClick={() => mutate()}
                className="btn-primary flex items-center gap-2"
              >
                <FiRefreshCw />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <FiFilter />
            <h2 className="font-semibold">Filters</h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-4">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="input-field"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>

            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="input-field"
            >
              <option value="">All Categories</option>
              <option value="pothole">Pothole</option>
              <option value="streetlight">Street Light</option>
              <option value="water-leak">Water Leak</option>
              <option value="garbage">Garbage</option>
              <option value="drainage">Drainage</option>
            </select>

            <select
              value={filters.severity}
              onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
              className="input-field"
            >
              <option value="">All Severities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <>
            {/* Stats Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="card">
                <p className="text-2xl font-bold">{reports.length}</p>
                <p className="text-sm text-gray-600">Total Reports</p>
              </div>
              <div className="card">
                <p className="text-2xl font-bold text-yellow-600">
                  {reports.filter(r => r.status === 'pending').length}
                </p>
                <p className="text-sm text-gray-600">Pending</p>
              </div>
              <div className="card">
                <p className="text-2xl font-bold text-blue-600">
                  {reports.filter(r => r.status === 'verified').length}
                </p>
                <p className="text-sm text-gray-600">Verified</p>
              </div>
              <div className="card">
                <p className="text-2xl font-bold text-green-600">
                  {reports.filter(r => r.status === 'resolved').length}
                </p>
                <p className="text-sm text-gray-600">Resolved</p>
              </div>
            </div>

            {/* Map & List */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Map */}
              <div className="h-[500px] rounded-xl overflow-hidden shadow-lg">
                <MapComponent 
                  reports={reports}
                  center={{ lat: 40.7128, lng: -74.0060 }}
                  zoom={12}
                />
              </div>

              {/* List */}
              <div className="space-y-4 max-h-[500px] overflow-y-auto">
                {reports.map((report) => (
                  <IssueCard key={report.id} report={report} />
                ))}
                
                {reports.length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-gray-500">No reports found matching your filters</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
