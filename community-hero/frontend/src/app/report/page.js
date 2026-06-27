'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ReportForm from '@/components/ReportForm';
import { FiArrowLeft } from 'react-icons/fi';
import toast from 'react-hot-toast';

export default function ReportPage() {
  const router = useRouter();
  const [submittedReport, setSubmittedReport] = useState(null);

  const handleSuccess = (report) => {
    setSubmittedReport(report);
    toast.success('Report submitted successfully!');
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <Link href="/" className="flex items-center gap-2 text-gray-600 hover:text-gray-900">
            <FiArrowLeft />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-8">
        {submittedReport ? (
          /* Success State */
          <div className="card text-center">
            <div className="text-6xl mb-4">🎉</div>
            <h1 className="text-2xl font-bold mb-4">Report Submitted!</h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Thank you for helping improve our community. Your report has been analyzed by AI and is now pending community verification.
            </p>
            
            {submittedReport.aiAnalysis && (
              <div className="text-left p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg mb-6">
                <h3 className="font-semibold mb-2">AI Analysis Results:</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">Category:</span>
                    <p className="font-medium capitalize">{submittedReport.aiAnalysis.category}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Severity:</span>
                    <p className="font-medium capitalize">{submittedReport.aiAnalysis.severity}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Confidence:</span>
                    <p className="font-medium">{submittedReport.aiAnalysis.confidence_score}%</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Report ID:</span>
                    <p className="font-medium font-mono">{submittedReport.id.substring(0, 8)}...</p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <p className="text-sm text-gray-500">
                📍 Your report will appear on the map once verified by 3 community members.
              </p>
              <button
                onClick={() => router.push('/')}
                className="btn-primary w-full"
              >
                View All Reports
              </button>
            </div>
          </div>
        ) : (
          /* Form State */
          <div>
            <h1 className="text-3xl font-bold mb-2">Report an Issue</h1>
            <p className="text-gray-600 dark:text-gray-400 mb-8">
              Help us identify and fix infrastructure problems in your neighborhood. 
              Take a photo, describe the issue, and we'll use AI to categorize it automatically.
            </p>

            <div className="card">
              <ReportForm onSuccess={handleSuccess} />
            </div>

            {/* Guidelines */}
            <div className="mt-8 p-6 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
              <h3 className="font-semibold mb-3">📋 Reporting Guidelines</h3>
              <ul className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
                <li>✅ Take clear photos of the issue from multiple angles if possible</li>
                <li>✅ Be specific in your description (include landmarks, street names)</li>
                <li>✅ Only report legitimate infrastructure issues</li>
                <li>❌ Don't submit duplicate reports for the same issue</li>
                <li>❌ Don't use this for emergencies (call 911 instead)</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
