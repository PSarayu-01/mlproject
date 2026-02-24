"""
Cancer Drug Classification and Clinical Decision Support System
FastAPI Backend with JWT Auth, MFA, and ML-based Drug Prediction
"""

from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import jwt
import bcrypt
import pyotp
import qrcode
import io
import base64
from enum import Enum

# Load environment variables
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Import ML Pipeline
from ml_pipeline import CancerDrugMLPipeline

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'cancer-drug-prediction-secret-key-2024')
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
REFRESH_TOKEN_EXPIRE_DAYS = 7

# Initialize ML Pipeline
ml_pipeline = CancerDrugMLPipeline()
if not ml_pipeline.load_model():
    logging.info("Training new model...")
    ml_pipeline.train_pipeline()

# Create the main app
app = FastAPI(
    title="Cancer Drug Classification API",
    description="AI-powered Clinical Decision Support System for Cancer Drug Recommendations",
    version="1.0.0"
)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ==================== ENUMS ====================

class UserRole(str, Enum):
    DOCTOR = "doctor"
    ADMIN = "admin"


# ==================== PYDANTIC MODELS ====================

# Auth Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: UserRole = UserRole.DOCTOR
    specialty: Optional[str] = None
    license_number: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    mfa_code: Optional[str] = None


class MFASetup(BaseModel):
    email: EmailStr


class MFAVerify(BaseModel):
    email: EmailStr
    code: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


class RefreshTokenRequest(BaseModel):
    refresh_token: str


# Patient Models
class PatientCreate(BaseModel):
    name: str
    age: int = Field(..., ge=1, le=120)
    sex: str = Field(..., pattern="^(Male|Female)$")
    weight: float = Field(..., ge=10, le=300)
    height: float = Field(..., ge=50, le=250)
    bmi: Optional[float] = None
    pulse_rate: int = Field(..., ge=30, le=200)
    respiratory_rate: int = Field(..., ge=8, le=50)
    bp: str = Field(..., pattern="^\\d{2,3}/\\d{2,3}$")
    diagnosis: str
    stage: Optional[str] = None
    mutation: Optional[str] = None
    notes: Optional[str] = None


class PatientUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    sex: Optional[str] = None
    weight: Optional[float] = None
    height: Optional[float] = None
    bmi: Optional[float] = None
    pulse_rate: Optional[int] = None
    respiratory_rate: Optional[int] = None
    bp: Optional[str] = None
    diagnosis: Optional[str] = None
    stage: Optional[str] = None
    mutation: Optional[str] = None
    notes: Optional[str] = None


class Patient(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    age: int
    sex: str
    weight: float
    height: float
    bmi: float
    pulse_rate: int
    respiratory_rate: int
    bp: str
    diagnosis: str
    stage: Optional[str] = None
    mutation: Optional[str] = None
    notes: Optional[str] = None
    created_by: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


# Prediction Models
class PredictionRequest(BaseModel):
    patient_id: str


class DrugRecommendation(BaseModel):
    drug: str
    confidence: float


class PredictionResult(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    patient_name: str
    predicted_drug: str
    confidence: float
    top_recommendations: List[DrugRecommendation]
    feature_importance: Dict[str, float]
    model_used: str
    clinical_disclaimer: str = "This is an AI-assisted recommendation. Final treatment decisions should be made by qualified healthcare professionals based on complete patient assessment."
    created_at: datetime = Field(default_factory=datetime.utcnow)
    created_by: str


# Drug Models
class Drug(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    cancer_types: List[str]
    mechanism_of_action: str
    common_side_effects: List[str]
    contraindications: List[str]
    dosage_info: Optional[str] = None


# User Model
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    role: UserRole
    specialty: Optional[str] = None
    license_number: Optional[str] = None
    mfa_enabled: bool = False
    mfa_secret: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_active: bool = True


# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    """Hash a password using bcrypt"""
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    """Verify a password against its hash"""
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))


def create_access_token(data: dict) -> str:
    """Create a JWT access token"""
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(data: dict) -> str:
    """Create a JWT refresh token"""
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    """Decode and verify a JWT token"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """Get the current authenticated user from JWT token"""
    token = credentials.credentials
    payload = decode_token(token)
    
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token type")
    
    user = await db.users.find_one({"email": payload.get("email")})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="User account is deactivated")
    
    return user


def generate_mfa_secret() -> str:
    """Generate a new MFA secret"""
    return pyotp.random_base32()


def generate_mfa_qr_code(email: str, secret: str) -> str:
    """Generate QR code for MFA setup"""
    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(email, issuer_name="CancerDrugAI")
    
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(uri)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color="black", back_color="white")
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)
    
    return base64.b64encode(buffer.getvalue()).decode('utf-8')


def verify_mfa_code(secret: str, code: str) -> bool:
    """Verify an MFA code"""
    totp = pyotp.TOTP(secret)
    return totp.verify(code)


def require_role(allowed_roles: List[UserRole]):
    """Dependency to check user role"""
    async def role_checker(current_user: dict = Depends(get_current_user)):
        user_role = current_user.get("role")
        if user_role not in [r.value for r in allowed_roles]:
            raise HTTPException(
                status_code=403, 
                detail="You don't have permission to access this resource"
            )
        return current_user
    return role_checker


# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=dict)
async def register(user_data: UserRegister):
    """Register a new user"""
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = {
        "id": str(uuid.uuid4()),
        "email": user_data.email,
        "password_hash": hash_password(user_data.password),
        "name": user_data.name,
        "role": user_data.role.value,
        "specialty": user_data.specialty,
        "license_number": user_data.license_number,
        "mfa_enabled": False,
        "mfa_secret": None,
        "created_at": datetime.utcnow(),
        "is_active": True
    }
    
    await db.users.insert_one(user)
    
    return {
        "message": "User registered successfully",
        "user_id": user["id"],
        "email": user["email"]
    }


@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    """Login and get access token"""
    user = await db.users.find_one({"email": credentials.email})
    
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not user.get("is_active", True):
        raise HTTPException(status_code=401, detail="Account is deactivated")
    
    # Check MFA if enabled
    if user.get("mfa_enabled") and user.get("mfa_secret"):
        if not credentials.mfa_code:
            raise HTTPException(
                status_code=401, 
                detail="MFA code required",
                headers={"X-MFA-Required": "true"}
            )
        
        if not verify_mfa_code(user["mfa_secret"], credentials.mfa_code):
            raise HTTPException(status_code=401, detail="Invalid MFA code")
    
    # Create tokens
    token_data = {
        "user_id": user["id"],
        "email": user["email"],
        "role": user["role"]
    }
    
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user={
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "mfa_enabled": user.get("mfa_enabled", False)
        }
    )


@api_router.post("/auth/refresh", response_model=dict)
async def refresh_token(request: RefreshTokenRequest):
    """Refresh access token using refresh token"""
    payload = decode_token(request.refresh_token)
    
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid token type")
    
    user = await db.users.find_one({"email": payload.get("email")})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    token_data = {
        "user_id": user["id"],
        "email": user["email"],
        "role": user["role"]
    }
    
    new_access_token = create_access_token(token_data)
    
    return {
        "access_token": new_access_token,
        "token_type": "bearer"
    }


@api_router.post("/auth/mfa/setup", response_model=dict)
async def setup_mfa(current_user: dict = Depends(get_current_user)):
    """Setup MFA for the current user"""
    if current_user.get("mfa_enabled"):
        raise HTTPException(status_code=400, detail="MFA already enabled")
    
    # Generate new MFA secret
    secret = generate_mfa_secret()
    
    # Generate QR code
    qr_code = generate_mfa_qr_code(current_user["email"], secret)
    
    # Store secret temporarily (not enabled yet)
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"mfa_secret": secret}}
    )
    
    return {
        "secret": secret,
        "qr_code": f"data:image/png;base64,{qr_code}",
        "message": "Scan the QR code with your authenticator app, then verify with a code"
    }


@api_router.post("/auth/mfa/verify", response_model=dict)
async def verify_mfa_setup(code: str, current_user: dict = Depends(get_current_user)):
    """Verify MFA setup with a code from authenticator app"""
    if not current_user.get("mfa_secret"):
        raise HTTPException(status_code=400, detail="MFA not set up")
    
    if current_user.get("mfa_enabled"):
        raise HTTPException(status_code=400, detail="MFA already enabled")
    
    if not verify_mfa_code(current_user["mfa_secret"], code):
        raise HTTPException(status_code=400, detail="Invalid code")
    
    # Enable MFA
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"mfa_enabled": True}}
    )
    
    return {"message": "MFA enabled successfully"}


@api_router.post("/auth/mfa/disable", response_model=dict)
async def disable_mfa(code: str, current_user: dict = Depends(get_current_user)):
    """Disable MFA for the current user"""
    if not current_user.get("mfa_enabled"):
        raise HTTPException(status_code=400, detail="MFA not enabled")
    
    if not verify_mfa_code(current_user["mfa_secret"], code):
        raise HTTPException(status_code=400, detail="Invalid code")
    
    await db.users.update_one(
        {"id": current_user["id"]},
        {"$set": {"mfa_enabled": False, "mfa_secret": None}}
    )
    
    return {"message": "MFA disabled successfully"}


@api_router.get("/auth/me", response_model=dict)
async def get_me(current_user: dict = Depends(get_current_user)):
    """Get current user info"""
    return {
        "id": current_user["id"],
        "email": current_user["email"],
        "name": current_user["name"],
        "role": current_user["role"],
        "specialty": current_user.get("specialty"),
        "license_number": current_user.get("license_number"),
        "mfa_enabled": current_user.get("mfa_enabled", False),
        "created_at": current_user.get("created_at")
    }


# ==================== PATIENT ENDPOINTS ====================

@api_router.post("/patients", response_model=Patient)
async def create_patient(
    patient_data: PatientCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a new patient record"""
    # Calculate BMI if not provided
    bmi = patient_data.bmi
    if bmi is None:
        height_m = patient_data.height / 100
        bmi = round(patient_data.weight / (height_m ** 2), 1)
    
    patient = Patient(
        name=patient_data.name,
        age=patient_data.age,
        sex=patient_data.sex,
        weight=patient_data.weight,
        height=patient_data.height,
        bmi=bmi,
        pulse_rate=patient_data.pulse_rate,
        respiratory_rate=patient_data.respiratory_rate,
        bp=patient_data.bp,
        diagnosis=patient_data.diagnosis,
        stage=patient_data.stage,
        mutation=patient_data.mutation,
        notes=patient_data.notes,
        created_by=current_user["id"]
    )
    
    await db.patients.insert_one(patient.dict())
    
    return patient


@api_router.get("/patients", response_model=List[Patient])
async def get_patients(
    skip: int = 0,
    limit: int = 100,
    current_user: dict = Depends(get_current_user)
):
    """Get all patients (Admins see all, Doctors see their own)"""
    query = {}
    if current_user["role"] != UserRole.ADMIN.value:
        query["created_by"] = current_user["id"]
    
    patients = await db.patients.find(query).skip(skip).limit(limit).to_list(limit)
    return [Patient(**p) for p in patients]


@api_router.get("/patients/{patient_id}", response_model=Patient)
async def get_patient(
    patient_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific patient"""
    patient = await db.patients.find_one({"id": patient_id})
    
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    # Check access
    if current_user["role"] != UserRole.ADMIN.value and patient["created_by"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return Patient(**patient)


@api_router.put("/patients/{patient_id}", response_model=Patient)
async def update_patient(
    patient_id: str,
    patient_data: PatientUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update a patient record"""
    patient = await db.patients.find_one({"id": patient_id})
    
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    # Check access
    if current_user["role"] != UserRole.ADMIN.value and patient["created_by"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Update fields
    update_data = {k: v for k, v in patient_data.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    # Recalculate BMI if weight or height changed
    if "weight" in update_data or "height" in update_data:
        weight = update_data.get("weight", patient["weight"])
        height = update_data.get("height", patient["height"])
        height_m = height / 100
        update_data["bmi"] = round(weight / (height_m ** 2), 1)
    
    await db.patients.update_one({"id": patient_id}, {"$set": update_data})
    
    updated_patient = await db.patients.find_one({"id": patient_id})
    return Patient(**updated_patient)


@api_router.delete("/patients/{patient_id}")
async def delete_patient(
    patient_id: str,
    current_user: dict = Depends(require_role([UserRole.ADMIN]))
):
    """Delete a patient (Admin only)"""
    result = await db.patients.delete_one({"id": patient_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    return {"message": "Patient deleted successfully"}


# ==================== PREDICTION ENDPOINTS ====================

@api_router.post("/predict", response_model=PredictionResult)
async def predict_drug(
    request: PredictionRequest,
    current_user: dict = Depends(get_current_user)
):
    """Get drug recommendation for a patient"""
    # Get patient
    patient = await db.patients.find_one({"id": request.patient_id})
    
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    # Check access
    if current_user["role"] != UserRole.ADMIN.value and patient["created_by"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Prepare features for prediction
    features = {
        "Age": patient["age"],
        "Sex": patient["sex"],
        "Weight": patient["weight"],
        "Height": patient["height"],
        "BMI": patient["bmi"],
        "Pulse_Rate": patient["pulse_rate"],
        "Respiratory_Rate": patient["respiratory_rate"],
        "BP": patient["bp"],
        "Diagnosis": patient["diagnosis"]
    }
    
    # Get prediction
    try:
        prediction = ml_pipeline.predict(features)
    except Exception as e:
        logger.error(f"Prediction error: {e}")
        raise HTTPException(status_code=500, detail="Error generating prediction")
    
    # Create prediction result
    result = PredictionResult(
        patient_id=patient["id"],
        patient_name=patient["name"],
        predicted_drug=prediction["predicted_drug"],
        confidence=prediction["confidence"],
        top_recommendations=[
            DrugRecommendation(**rec) for rec in prediction["top_recommendations"]
        ],
        feature_importance=prediction["feature_importance"],
        model_used=prediction["model_used"],
        created_by=current_user["id"]
    )
    
    # Save prediction to database
    await db.predictions.insert_one(result.dict())
    
    return result


@api_router.get("/predictions", response_model=List[PredictionResult])
async def get_predictions(
    patient_id: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    current_user: dict = Depends(get_current_user)
):
    """Get prediction history"""
    query = {}
    if patient_id:
        query["patient_id"] = patient_id
    if current_user["role"] != UserRole.ADMIN.value:
        query["created_by"] = current_user["id"]
    
    predictions = await db.predictions.find(query).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return [PredictionResult(**p) for p in predictions]


@api_router.get("/predictions/{prediction_id}", response_model=PredictionResult)
async def get_prediction(
    prediction_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific prediction"""
    prediction = await db.predictions.find_one({"id": prediction_id})
    
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
    
    # Check access
    if current_user["role"] != UserRole.ADMIN.value and prediction["created_by"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return PredictionResult(**prediction)


# ==================== DRUG DATABASE ENDPOINTS ====================

@api_router.get("/drugs", response_model=List[Drug])
async def get_drugs(
    cancer_type: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    """Get drug information from database"""
    query = {}
    if cancer_type:
        query["cancer_types"] = {"$regex": cancer_type, "$options": "i"}
    
    drugs = await db.drugs.find(query).to_list(100)
    return [Drug(**d) for d in drugs]


@api_router.post("/drugs", response_model=Drug)
async def add_drug(
    drug_data: Drug,
    current_user: dict = Depends(require_role([UserRole.ADMIN]))
):
    """Add a new drug to the database (Admin only)"""
    await db.drugs.insert_one(drug_data.dict())
    return drug_data


@api_router.get("/drugs/{drug_name}", response_model=Drug)
async def get_drug(
    drug_name: str,
    current_user: dict = Depends(get_current_user)
):
    """Get drug information by name"""
    drug = await db.drugs.find_one({"name": {"$regex": f"^{drug_name}$", "$options": "i"}})
    
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")
    
    return Drug(**drug)


# ==================== MODEL INFO ENDPOINTS ====================

@api_router.get("/model/info")
async def get_model_info(current_user: dict = Depends(get_current_user)):
    """Get information about the ML model"""
    return {
        "model_name": ml_pipeline.best_model_name,
        "metrics": ml_pipeline.model_metrics,
        "features": ml_pipeline.feature_columns,
        "drug_classes": list(ml_pipeline.drug_mapping.values())
    }


@api_router.get("/model/diagnoses")
async def get_diagnoses():
    """Get list of available diagnoses"""
    if ml_pipeline.label_encoders.get('Diagnosis'):
        return {
            "diagnoses": list(ml_pipeline.label_encoders['Diagnosis'].classes_)
        }
    return {"diagnoses": []}


# ==================== ADMIN ENDPOINTS ====================

@api_router.get("/admin/users", response_model=List[dict])
async def get_all_users(current_user: dict = Depends(require_role([UserRole.ADMIN]))):
    """Get all users (Admin only)"""
    users = await db.users.find({}).to_list(1000)
    return [
        {
            "id": u["id"],
            "email": u["email"],
            "name": u["name"],
            "role": u["role"],
            "specialty": u.get("specialty"),
            "mfa_enabled": u.get("mfa_enabled", False),
            "is_active": u.get("is_active", True),
            "created_at": u.get("created_at")
        }
        for u in users
    ]


@api_router.put("/admin/users/{user_id}/deactivate")
async def deactivate_user(
    user_id: str,
    current_user: dict = Depends(require_role([UserRole.ADMIN]))
):
    """Deactivate a user account (Admin only)"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"is_active": False}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User deactivated"}


@api_router.put("/admin/users/{user_id}/activate")
async def activate_user(
    user_id: str,
    current_user: dict = Depends(require_role([UserRole.ADMIN]))
):
    """Activate a user account (Admin only)"""
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"is_active": True}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User activated"}


@api_router.get("/admin/stats")
async def get_stats(current_user: dict = Depends(require_role([UserRole.ADMIN]))):
    """Get system statistics (Admin only)"""
    user_count = await db.users.count_documents({})
    patient_count = await db.patients.count_documents({})
    prediction_count = await db.predictions.count_documents({})
    
    return {
        "total_users": user_count,
        "total_patients": patient_count,
        "total_predictions": prediction_count,
        "model_info": {
            "name": ml_pipeline.best_model_name,
            "accuracy": ml_pipeline.model_metrics.get(ml_pipeline.best_model_name, {}).get("accuracy", 0)
        }
    }


# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "Cancer Drug Classification API", "status": "healthy"}


@api_router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "model_loaded": ml_pipeline.best_model is not None,
        "model_name": ml_pipeline.best_model_name,
        "timestamp": datetime.utcnow().isoformat()
    }


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_db_client():
    """Initialize database on startup"""
    # Seed drug database if empty
    drug_count = await db.drugs.count_documents({})
    if drug_count == 0:
        await seed_drug_database()


async def seed_drug_database():
    """Seed the drug database with common cancer drugs"""
    drugs = [
        {
            "id": str(uuid.uuid4()),
            "name": "Cisplatin",
            "description": "Platinum-based chemotherapy drug used to treat various types of cancers.",
            "cancer_types": ["Lung cancer", "Head and neck cancer", "Bladder cancer", "Ovarian cancer", "Testicular cancer"],
            "mechanism_of_action": "Crosslinks DNA, preventing cell division and causing cell death",
            "common_side_effects": ["Nausea", "Vomiting", "Kidney damage", "Hearing loss", "Nerve damage"],
            "contraindications": ["Severe kidney impairment", "Hearing problems", "Allergy to platinum compounds"],
            "dosage_info": "Dosage varies by cancer type and patient factors. Typically 50-100 mg/m² IV."
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Tamoxifen",
            "description": "Selective estrogen receptor modulator (SERM) used primarily for breast cancer.",
            "cancer_types": ["Breast cancer", "Hormone receptor-positive breast cancer"],
            "mechanism_of_action": "Blocks estrogen receptors in breast tissue, slowing tumor growth",
            "common_side_effects": ["Hot flashes", "Nausea", "Leg cramps", "Blood clots", "Endometrial changes"],
            "contraindications": ["History of blood clots", "Pregnancy", "Breastfeeding"],
            "dosage_info": "20-40 mg daily orally for 5-10 years"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Paclitaxel",
            "description": "Taxane chemotherapy drug that interferes with cell division.",
            "cancer_types": ["Breast cancer", "Ovarian cancer", "Lung cancer", "Kaposi's sarcoma"],
            "mechanism_of_action": "Stabilizes microtubules, preventing cell division",
            "common_side_effects": ["Hair loss", "Numbness", "Muscle pain", "Low blood counts", "Allergic reactions"],
            "contraindications": ["Severe neutropenia", "Hypersensitivity to taxanes"],
            "dosage_info": "175 mg/m² IV over 3 hours every 3 weeks"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "5-Fluorouracil",
            "description": "Antimetabolite chemotherapy drug used for various gastrointestinal cancers.",
            "cancer_types": ["Colon cancer", "Rectal cancer", "Stomach cancer", "Pancreatic cancer", "Breast cancer"],
            "mechanism_of_action": "Inhibits thymidylate synthase, blocking DNA synthesis",
            "common_side_effects": ["Diarrhea", "Mouth sores", "Low blood counts", "Nausea", "Skin changes"],
            "contraindications": ["DPD deficiency", "Severe bone marrow suppression", "Pregnancy"],
            "dosage_info": "Various regimens; commonly 400-600 mg/m² IV"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Carboplatin",
            "description": "Platinum-based chemotherapy with less toxicity than cisplatin.",
            "cancer_types": ["Ovarian cancer", "Lung cancer", "Head and neck cancer", "Endometrial cancer"],
            "mechanism_of_action": "Forms DNA crosslinks, inhibiting DNA synthesis and cell division",
            "common_side_effects": ["Low blood counts", "Nausea", "Vomiting", "Kidney effects", "Allergic reactions"],
            "contraindications": ["Severe bone marrow suppression", "Significant bleeding", "Platinum allergy"],
            "dosage_info": "AUC 5-6 IV every 3-4 weeks"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Doxorubicin",
            "description": "Anthracycline antibiotic used in various cancer treatments.",
            "cancer_types": ["Breast cancer", "Bladder cancer", "Lymphoma", "Leukemia", "Sarcoma"],
            "mechanism_of_action": "Intercalates DNA and inhibits topoisomerase II",
            "common_side_effects": ["Heart damage", "Hair loss", "Nausea", "Red urine", "Low blood counts"],
            "contraindications": ["Heart failure", "Severe liver impairment", "Prior maximum cumulative dose"],
            "dosage_info": "60-75 mg/m² IV every 3 weeks; lifetime limit ~450-550 mg/m²"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Gemcitabine",
            "description": "Nucleoside analog used for various solid tumors.",
            "cancer_types": ["Pancreatic cancer", "Lung cancer", "Bladder cancer", "Breast cancer", "Ovarian cancer"],
            "mechanism_of_action": "Inhibits DNA synthesis by incorporating into DNA strand",
            "common_side_effects": ["Low blood counts", "Nausea", "Flu-like symptoms", "Rash", "Liver enzyme elevation"],
            "contraindications": ["Severe liver impairment", "Severe kidney impairment"],
            "dosage_info": "1000-1250 mg/m² IV on days 1, 8, 15 of 28-day cycle"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Sorafenib",
            "description": "Multikinase inhibitor targeting tumor cell proliferation and angiogenesis.",
            "cancer_types": ["Hepatocellular carcinoma", "Kidney cancer", "Thyroid cancer"],
            "mechanism_of_action": "Inhibits multiple kinases including RAF, VEGFR, and PDGFR",
            "common_side_effects": ["Hand-foot syndrome", "Diarrhea", "Rash", "Fatigue", "Hypertension"],
            "contraindications": ["Severe liver impairment", "Pregnancy", "Breastfeeding"],
            "dosage_info": "400 mg orally twice daily"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Pembrolizumab",
            "description": "PD-1 immune checkpoint inhibitor for various cancers.",
            "cancer_types": ["Melanoma", "Lung cancer", "Head and neck cancer", "Hodgkin lymphoma", "Bladder cancer"],
            "mechanism_of_action": "Blocks PD-1 receptor, enhancing T-cell anti-tumor response",
            "common_side_effects": ["Fatigue", "Rash", "Diarrhea", "Immune-related adverse events", "Pneumonitis"],
            "contraindications": ["Active autoimmune disease", "Concurrent immunosuppressive therapy"],
            "dosage_info": "200 mg IV every 3 weeks or 400 mg every 6 weeks"
        },
        {
            "id": str(uuid.uuid4()),
            "name": "R-CHOP",
            "description": "Combination chemotherapy regimen for lymphomas.",
            "cancer_types": ["Non-Hodgkin lymphoma", "Diffuse large B-cell lymphoma"],
            "mechanism_of_action": "Rituximab targets CD20; CHOP components target rapidly dividing cells",
            "common_side_effects": ["Infection risk", "Low blood counts", "Hair loss", "Nausea", "Heart effects"],
            "contraindications": ["Active severe infections", "Severe heart disease", "Hepatitis B"],
            "dosage_info": "6-8 cycles every 21 days"
        }
    ]
    
    await db.drugs.insert_many(drugs)
    logger.info("Drug database seeded successfully")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
