# Cancer Drug Classification and Clinical Decision Support System

## Product Requirements Document

### Overview
AI-powered mobile application for cancer drug classification and clinical decision support, helping healthcare professionals make informed treatment decisions.

### Features Implemented

#### 1. Machine Learning Pipeline
- **Data Preprocessing**: Handles missing values, encodes categorical variables, normalizes features
- **Feature Engineering**: BP split into systolic/diastolic, age groups, BMI categories, cancer categorization
- **Models Trained**: Logistic Regression, Random Forest, XGBoost
- **Best Model**: XGBoost with 83% accuracy, 81% F1-score
- **SHAP Integration**: Feature importance visualization for explainability

#### 2. Authentication System
- **JWT Authentication**: Secure token-based authentication with refresh tokens
- **MFA Support**: TOTP-based two-factor authentication with QR code setup
- **Role-Based Access**: Doctor and Admin roles with appropriate permissions

#### 3. Backend API (FastAPI)
- `/api/auth/*` - Registration, login, MFA setup/verify, profile
- `/api/patients/*` - CRUD operations for patient management
- `/api/predict` - ML-based drug prediction endpoint
- `/api/drugs/*` - Drug database queries
- `/api/model/*` - Model information and available diagnoses
- `/api/admin/*` - User management (Admin only)

#### 4. Database (MongoDB)
- **users**: Authentication and profile data
- **patients**: Patient records with vitals and diagnosis
- **predictions**: Prediction history with feature importance
- **drugs**: Drug database with side effects and contraindications

#### 5. Mobile Frontend (Expo React Native)
- **Landing Screen**: App introduction with features
- **Auth Flow**: Login, Registration, MFA verification
- **Dashboard**: Stats, quick actions, recent predictions
- **Patients**: List, search, add new patients
- **Predict**: Select patient, get drug recommendation
- **Drugs**: Database with detailed drug information
- **Profile**: User info, MFA management, logout

#### 6. Drug Recommendation Engine
- Predicts optimal drug based on patient features
- Confidence scores for recommendations
- Top 3 alternative drug suggestions
- Feature importance breakdown

#### 7. PDF Report Generation
- Client-side HTML report generation
- Includes patient info, prediction, alternatives
- Feature importance visualization
- Clinical disclaimer

### Technical Stack
- **Frontend**: Expo React Native, Zustand, Axios
- **Backend**: FastAPI, Motor (async MongoDB)
- **Database**: MongoDB
- **ML**: scikit-learn, XGBoost, SHAP
- **Auth**: JWT, PyOTP (MFA)

### Model Performance
| Model | Accuracy | Precision | Recall | F1-Score |
|-------|----------|-----------|--------|----------|
| Logistic Regression | 54.0% | 60.1% | 54.0% | 55.3% |
| Random Forest | 81.5% | 84.9% | 81.5% | 78.5% |
| **XGBoost** | **83.0%** | **80.6%** | **83.0%** | **81.0%** |

### Drug Database
Pre-seeded with 10 common cancer drugs:
- Cisplatin, Tamoxifen, Paclitaxel, 5-Fluorouracil
- Carboplatin, Doxorubicin, Gemcitabine, Sorafenib
- Pembrolizumab, R-CHOP

### API Endpoints Summary
```
POST /api/auth/register - Create new user account
POST /api/auth/login - User login
POST /api/auth/mfa/setup - Setup MFA
POST /api/auth/mfa/verify - Verify MFA code
GET /api/auth/me - Get current user

POST /api/patients - Create patient
GET /api/patients - List patients
GET /api/patients/{id} - Get patient
PUT /api/patients/{id} - Update patient
DELETE /api/patients/{id} - Delete patient (Admin)

POST /api/predict - Get drug prediction
GET /api/predictions - List predictions

GET /api/drugs - List all drugs
GET /api/drugs/{name} - Get drug info

GET /api/model/info - Model information
GET /api/model/diagnoses - Available diagnoses
```
