import { FiCheck, FiThumbsUp, FiAlertTriangle } from 'react-icons/fi';

/**
 * Issue Card Component
 * Displays a single infrastructure report in list view
 */
export default function IssueCard({ report, onVerify }) {
  const severityColors = {
    low: 'severity-low',
    medium: 'severity-medium',
    high: 'severity-high',
    critical: 'severity-critical'
  };

  const statusLabels = {
    pending: 'Pending Review',
    verified: 'Verified',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    rejected: 'Rejected',
    duplicate: 'Duplicate'
  };

  const timeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  return (
    <div className="card hover:shadow-lg transition-shadow duration-200">
      <div className="flex gap-4">
        {/* Image thumbnail */}
        {report.imageUrls?.length > 0 && (
          <div className="flex-shrink-0">
            <img
              src={report.imageUrls[0]}
              alt={report.title}
              className="w-24 h-24 object-cover rounded-lg"
            />
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-lg truncate">{report.title}</h3>
            <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${severityColors[report.severity]}`}>
              {report.severity}
            </span>
          </div>

          {/* Description */}
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 line-clamp-2">
            {report.description || 'No description provided'}
          </p>

          {/* Metadata */}
          <div className="flex flex-wrap items-center gap-3 mt-3 text-sm">
            {/* Category */}
            <span className="text-gray-500 dark:text-gray-400 capitalize">
              🏷️ {report.category?.replace('-', ' ')}
            </span>

            {/* Status */}
            <span className={`px-2 py-1 rounded-full text-xs status-${report.status}`}>
              {statusLabels[report.status]}
            </span>

            {/* Time */}
            <span className="text-gray-500 dark:text-gray-400">
              🕐 {timeAgo(report.createdAt)}
            </span>
          </div>

          {/* Verification & Actions */}
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
            {/* Verification count */}
            <div className="flex items-center gap-4 text-sm">
              <span className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                <FiThumbsUp size={16} />
                {report.verificationCount || 0} verifications
              </span>
              
              {report.distanceKm && (
                <span className="text-gray-500 dark:text-gray-400">
                  📍 {report.distanceKm} km away
                </span>
              )}
            </div>

            {/* Verify button */}
            {onVerify && report.status === 'pending' && (
              <button
                onClick={() => onVerify(report.id)}
                className="btn-primary text-sm py-1 px-3 flex items-center gap-1"
              >
                <FiCheck size={16} />
                Verify
              </button>
            )}
          </div>
        </div>
      </div>

      {/* AI Analysis Badge (if available) */}
      {report.aiAnalysis && (
        <div className="mt-3 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-xs">
          <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
            <span>🤖 AI Analyzed</span>
            {report.aiAnalysis.confidenceScore >= 80 && (
              <span className="text-green-600 dark:text-green-400">
                (High confidence: {report.aiAnalysis.confidenceScore}%)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Warning for low verification */}
      {report.verificationCount === 0 && report.status === 'pending' && (
        <div className="mt-2 flex items-center gap-2 text-xs text-orange-600 dark:text-orange-400">
          <FiAlertTriangle size={14} />
          <span>Awaiting community verification</span>
        </div>
      )}
    </div>
  );
}
