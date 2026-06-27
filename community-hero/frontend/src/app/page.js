'use client';

import Link from 'next/link';
import { useState } from 'react';
import MapComponent from '@/components/MapComponent';
import IssueCard from '@/components/IssueCard';
import { reportsApi } from '@/lib/api';
import { FiMapPin, FiList, FiPlus } from 'react-icons/fi';
import toast from 'react-hot-toast';

// Mock data for demonstration (replace with API call)
const MOCK_REPORTS = [
  {
    id: '1',
    title: 'Large pothole on Main Street',
    description: 'Dangerous pothole causing traffic issues',
    category: 'pothole',
    severity: 'high',
    status: 'pending',
    verificationCount: 2,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    location: { latitude: 40.7128, longitude: -74.0060 },
    imageUrls: ['/placeholder-pothole.jpg'],
  },
  {
    id: '2',
    title: 'Broken streetlight',
    description: 'Streetlight not working for past week',
    category: 'streetlight',
    severity: 'medium',
    status: 'verified',
    verificationCount: 5,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    location: { latitude: 40.7138, longitude: -74.0070 },
    imageUrls: ['/placeholder-streetlight.jpg'],
  },
];

export default function HomePage() {
  const [viewMode, setViewMode] = useState('map'); // 'map' or 'list'
  const [reports, setReports] = useState(MOCK_REPORTS);
  const [loading, setLoading] = useState(false);

  const handleVerify = async (reportId) => {
    try {
      await reportsApi.verify(reportId);
      toast.success('Report verified! Thank you for contributing.');
      
      // Update local state
      setReports(prev => prev.map(r => 
        r.id === reportId 
          ? { ...r, verificationCount: r.verificationCount + 1 }
          : r
      ));
    } catch (error) {
      toast.error('Failed to verify report');
    }
  };

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-blue-600">🦸 Community Hero</h1>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Hyperlocal Problem Solver
              </p>
            </div>
            
            <Link href="/report" className="btn-primary flex items-center gap-2">
              <FiPlus />
              Report Issue
            </Link>
          </div>
        </div>
      </header>

      {/* View Toggle */}
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
              viewMode === 'map'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700'
            }`}
          >
            <FiMapPin />
            Map View
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
              viewMode === 'list'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700'
            }`}
          >
            <FiList />
            List View
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 pb-8">
        {viewMode === 'map' ? (
          <div className="h-[600px] rounded-xl overflow-hidden shadow-lg">
            <MapComponent 
              reports={reports}
              center={{ lat: 40.7128, lng: -74.0060 }}
              zoom={13}
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reports.map((report) => (
              <IssueCard
                key={report.id}
                report={report}
                onVerify={handleVerify}
              />
            ))}
          </div>
        )}

        {/* Stats Section */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card text-center">
            <p className="text-3xl font-bold text-blue-600">{reports.length}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">Total Reports</p>
          </div>
          <div className="card text-center">
            <p className="text-3xl font-bold text-green-600">
              {reports.filter(r => r.status === 'resolved').length}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">Resolved</p>
          </div>
          <div className="card text-center">
            <p className="text-3xl font-bold text-yellow-600">
              {reports.filter(r => r.status === 'pending').length}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">Pending</p>
          </div>
          <div className="card text-center">
            <p className="text-3xl font-bold text-purple-600">
              {reports.reduce((sum, r) => sum + r.verificationCount, 0)}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">Verifications</p>
          </div>
        </div>

        {/* Features Section */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold mb-6">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="card">
              <div className="text-4xl mb-4">📸</div>
              <h3 className="font-semibold text-lg mb-2">1. Snap & Report</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Take a photo of the issue, add a description, and submit with your location.
              </p>
            </div>
            <div className="card">
              <div className="text-4xl mb-4">🤖</div>
              <h3 className="font-semibold text-lg mb-2">2. AI Analysis</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Google Gemini AI automatically categorizes and assesses severity.
              </p>
            </div>
            <div className="card">
              <div className="text-4xl mb-4">✅</div>
              <h3 className="font-semibold text-lg mb-2">3. Community Verifies</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Other users verify reports. Once confirmed, authorities are notified.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
