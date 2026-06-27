# Community Hero - 4-Day Hackathon Development Guide

## Overview
This guide breaks down the development of Community Hero into manageable daily milestones for a hackathon (June 27-30).

---

## Day 1 (June 27): Setup & AI Integration ✅

### Goals
- [x] Set up project structure
- [x] Configure database schema
- [x] Implement Gemini AI integration
- [x] Create backend API foundation

### Completed Tasks

#### 1. Project Initialization
```bash
cd /workspace/community-hero
mkdir -p backend/src/{config,controllers,middleware,routes,services,utils}
mkdir -p frontend/src/{app,components,lib,styles}
```

#### 2. Database Schema
- Created PostgreSQL schema with PostGIS extension
- Tables: `users`, `reports`, `verifications`, `comments`, `categories`
- Implemented geospatial indexing for location queries
- Added triggers for automatic priority calculation

**File**: `backend/src/config/schema.sql`

#### 3. AI Service Implementation
- Integrated Google Gemini Vision API
- Created image analysis pipeline for infrastructure issues
- Implemented severity classification (low/medium/high/critical)
- Added text description analysis

**Key Code**: `backend/src/services/aiService.js`
```javascript
// Analyze infrastructure image
const aiAnalysis = await aiService.analyzeInfrastructureImage(imageBuffer, 'image/jpeg');
// Returns: { category, severity, confidence_score, description, is_urgent }
```

#### 4. Backend Foundation
- Express server setup with security middleware
- JWT authentication system
- File upload handling with Multer
- Error handling and validation

### Deliverables
- ✅ Working database schema
- ✅ AI service that can classify images
- ✅ REST API endpoints for reports
- ✅ Docker configuration for local development

---

## Day 2 (June 28): Frontend & Maps Integration

### Goals
- [ ] Set up Next.js application
- [ ] Integrate Google Maps
- [ ] Build report submission form
- [ ] Create map visualization

### Tasks

#### Morning (9 AM - 12 PM)
1. **Next.js Setup**
   ```bash
   cd frontend
   npm install
   ```

2. **Core Components**
   - Build `MapComponent` with Google Maps SDK
   - Create `ReportForm` with drag-and-drop image upload
   - Implement `IssueCard` for list view

3. **Environment Configuration**
   - Set up `.env.local` with API keys
   - Configure Google Maps API key

#### Afternoon (1 PM - 6 PM)
4. **Google Maps Integration**
   - Display markers for reports
   - Color-code by severity
   - Add info windows with details
   - Implement heatmap visualization

5. **Report Submission Flow**
   - Image upload with preview
   - Location capture (GPS + manual)
   - Real-time AI analysis display
   - Success/error states

#### Evening (7 PM - 10 PM)
6. **Dashboard Page**
   - Filter controls (status, category, severity)
   - Stats overview cards
   - Map + list split view
   - Auto-refresh functionality

### Expected Deliverables
- Working homepage with map/list toggle
- Functional report submission form
- Interactive map with report markers
- Dashboard with filtering

---

## Day 3 (June 29): Community Features & Verification

### Goals
- [ ] Implement verification system
- [ ] Add user authentication
- [ ] Build notification system
- [ ] Create admin dashboard

### Tasks

#### Morning: Verification System
1. **Verification Logic**
   - Implement 3-user verification threshold
   - Prevent duplicate verifications
   - Track verification history
   - Auto-promote to "Verified" status

2. **UI Components**
   - Verify button on issue cards
   - Verification count display
   - User reputation scores

#### Afternoon: Authentication
3. **User System**
   - Registration/login forms
   - JWT token management
   - Protected routes
   - User profile page

4. **Authorization**
   - Role-based access (citizen/moderator/admin)
   - Report ownership checks
   - Admin-only features

#### Evening: Polish & Testing
5. **Testing**
   - Test report creation flow
   - Verify AI analysis accuracy
   - Test geolocation features
   - Mobile responsiveness check

6. **Bug Fixes**
   - Fix any UI/UX issues
   - Optimize performance
   - Handle edge cases

### Expected Deliverables
- Working verification system
- User authentication
- Role-based permissions
- Tested core functionality

---

## Day 4 (June 30): Deployment & Documentation

### Goals
- [ ] Deploy to Google Cloud Run
- [ ] Set up Cloud SQL database
- [ ] Prepare submission materials
- [ ] Create demo video

### Tasks

#### Morning: Cloud Deployment
1. **Google Cloud Setup**
   ```bash
   # Enable required APIs
   gcloud services enable run.googleapis.com
   gcloud services enable sqladmin.googleapis.com
   gcloud services enable artifactregistry.googleapis.com
   ```

2. **Database Migration**
   - Create Cloud SQL PostgreSQL instance
   - Enable PostGIS extension
   - Run schema migrations
   - Seed initial data

3. **Container Deployment**
   ```bash
   # Build and push backend
   gcloud builds submit --tag gcr.io/PROJECT_ID/community-hero-api ./backend
   
   # Build and push frontend
   gcloud builds submit --tag gcr.io/PROJECT_ID/community-hero-web ./frontend
   
   # Deploy to Cloud Run
   gcloud run deploy community-hero-api \
     --image gcr.io/PROJECT_ID/community-hero-api \
     --platform managed \
     --region us-central1 \
     --allow-unauthenticated
   ```

#### Afternoon: Documentation
4. **Project Documentation**
   - Update README.md
   - Write API documentation
   - Create architecture diagrams
   - Document environment variables

5. **Submission Materials**
   - Complete project description
   - List key features
   - Highlight Google technologies used
   - Prepare impact metrics

#### Evening: Demo Preparation
6. **Demo Video Script**
   - Introduction (30 sec)
   - Problem statement (30 sec)
   - Solution demo (2 min)
   - Technical highlights (1 min)
   - Impact & conclusion (30 sec)

7. **Final Testing**
   - Test deployed application
   - Verify all features work
   - Check mobile experience
   - Prepare backup demo

### Expected Deliverables
- ✅ Deployed application on Cloud Run
- ✅ Cloud SQL database with data
- ✅ Complete documentation
- ✅ Submission-ready Google Doc
- ✅ Demo video (optional)

---

## Technical Checklist

### Backend
- [x] Express server setup
- [x] PostgreSQL + PostGIS connection
- [x] Gemini AI integration
- [x] JWT authentication
- [x] File upload handling
- [x] Geospatial queries
- [x] Error handling
- [x] Docker configuration

### Frontend
- [x] Next.js 14 app router
- [x] Tailwind CSS styling
- [x] Google Maps integration
- [x] Report form with validation
- [x] Map component with markers
- [x] Issue card components
- [x] Dashboard with filters
- [x] Responsive design

### DevOps
- [x] Dockerfiles for both apps
- [x] docker-compose for local dev
- [x] Environment variable templates
- [ ] Cloud Run deployment scripts
- [ ] CI/CD pipeline (optional)

---

## API Endpoints Reference

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/reports` | Create new report | Optional |
| GET | `/api/reports/nearby` | Get reports by location | No |
| GET | `/api/reports/heatmap` | Get heatmap clusters | No |
| GET | `/api/reports/:id` | Get single report | No |
| POST | `/api/reports/:id/verify` | Verify a report | Yes |
| PATCH | `/api/reports/:id/status` | Update status | Yes |
| DELETE | `/api/reports/:id` | Delete report | Yes |

---

## Troubleshooting Guide

### Common Issues

**AI Analysis Failing**
- Check `GEMINI_API_KEY` is set correctly
- Verify image format (JPEG/PNG/WebP)
- Check file size (< 10MB)

**Database Connection Errors**
- Ensure PostgreSQL is running
- Verify credentials in `.env`
- Check PostGIS extension is enabled

**Google Maps Not Loading**
- Verify API key has Maps JavaScript API enabled
- Check referrer restrictions
- Ensure billing is enabled on GCP

**Deployment Issues**
- Check container logs: `gcloud run services logs read`
- Verify environment variables are set
- Ensure Cloud SQL instance allows connections

---

## Success Criteria

### Minimum Viable Product (MVP)
- [x] Users can submit reports with photos
- [x] AI categorizes and assesses severity
- [x] Reports display on interactive map
- [x] Community verification system works
- [x] Application deploys to Google Cloud

### Stretch Goals
- [ ] Real-time notifications
- [ ] Advanced analytics dashboard
- [ ] Multi-language support
- [ ] Mobile app (React Native)
- [ ] Integration with municipal systems

---

## Resources

### Documentation Links
- [Google Gemini API](https://ai.google.dev/docs)
- [Google Maps Platform](https://developers.google.com/maps/documentation)
- [Google Cloud Run](https://cloud.google.com/run/docs)
- [PostgreSQL + PostGIS](https://postgis.net/documentation/)
- [Next.js](https://nextjs.org/docs)

### Helpful Commands
```bash
# Local development
docker-compose up

# View logs
docker-compose logs -f backend

# Database access
docker exec -it community-hero-db psql -U postgres -d community_hero

# Deploy to Cloud Run
gcloud run deploy community-hero-api --source ./backend
```

Good luck with your hackathon! 🚀
