#!/usr/bin/env python3
"""
Cancer Drug Classification API Backend Tests
Tests all API endpoints as specified in the review request
"""

import requests
import json
import sys
import time
from typing import Dict, Any, Optional

# Configuration
BASE_URL = "https://oncai-decision.preview.emergentagent.com"
API_BASE = f"{BASE_URL}/api"

class CancerDrugAPITester:
    def __init__(self):
        self.access_token = None
        self.patient_id = None
        self.test_results = []
        
    def log_result(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data
        })
        print(f"{status} {test_name}: {details}")
        if response_data and not success:
            print(f"   Response: {json.dumps(response_data, indent=2)}")
        
    def make_request(self, method: str, endpoint: str, data: Dict = None, headers: Dict = None) -> tuple:
        """Make HTTP request and return response"""
        url = f"{API_BASE}{endpoint}"
        
        try:
            if method.upper() == "GET":
                response = requests.get(url, headers=headers, timeout=30)
            elif method.upper() == "POST":
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method.upper() == "PUT":
                response = requests.put(url, json=data, headers=headers, timeout=30)
            elif method.upper() == "DELETE":
                response = requests.delete(url, headers=headers, timeout=30)
            else:
                return False, {"error": f"Unsupported method: {method}"}
                
            # Try to parse JSON response
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}
                
            return response.status_code < 400, response_data
            
        except requests.exceptions.ConnectionError as e:
            return False, {"error": f"Connection failed: {str(e)}"}
        except requests.exceptions.Timeout as e:
            return False, {"error": f"Request timeout: {str(e)}"}
        except Exception as e:
            return False, {"error": f"Request failed: {str(e)}"}
    
    def get_auth_headers(self) -> Dict[str, str]:
        """Get authorization headers"""
        if not self.access_token:
            return {}
        return {"Authorization": f"Bearer {self.access_token}"}
    
    def test_health_check(self):
        """Test 1: Health check endpoint"""
        print("\n=== Testing Health Check ===")
        
        success, response_data = self.make_request("GET", "/health")
        
        if success:
            required_fields = ["status", "model_loaded", "model_name", "timestamp"]
            if all(field in response_data for field in required_fields):
                if response_data.get("status") == "healthy":
                    self.log_result("Health Check", True, "Health endpoint working correctly", response_data)
                else:
                    self.log_result("Health Check", False, f"Health status not healthy: {response_data.get('status')}", response_data)
            else:
                missing_fields = [f for f in required_fields if f not in response_data]
                self.log_result("Health Check", False, f"Missing required fields: {missing_fields}", response_data)
        else:
            self.log_result("Health Check", False, "Health endpoint not accessible", response_data)
    
    def test_user_registration(self):
        """Test 2: Register a new doctor user"""
        print("\n=== Testing User Registration ===")
        
        user_data = {
            "email": "doctor@test.com",
            "password": "test123456",
            "name": "Dr. Test",
            "role": "doctor"
        }
        
        success, response_data = self.make_request("POST", "/auth/register", user_data)
        
        if success:
            if "message" in response_data and "user_id" in response_data:
                self.log_result("User Registration", True, "Doctor user registered successfully", response_data)
            else:
                self.log_result("User Registration", False, "Registration response missing required fields", response_data)
        else:
            # Check if it's a "user already exists" error
            if "already registered" in str(response_data).lower():
                self.log_result("User Registration", True, "User already exists (acceptable for testing)", response_data)
            else:
                self.log_result("User Registration", False, "Failed to register user", response_data)
    
    def test_user_login(self):
        """Test 3: Login and get access token"""
        print("\n=== Testing User Login ===")
        
        login_data = {
            "email": "doctor@test.com",
            "password": "test123456"
        }
        
        success, response_data = self.make_request("POST", "/auth/login", login_data)
        
        if success:
            if "access_token" in response_data and "user" in response_data:
                self.access_token = response_data["access_token"]
                user_info = response_data["user"]
                
                # Validate user info
                required_user_fields = ["id", "email", "name", "role"]
                if all(field in user_info for field in required_user_fields):
                    self.log_result("User Login", True, f"Login successful for {user_info['name']}", response_data)
                else:
                    self.log_result("User Login", False, "Login response missing user fields", response_data)
            else:
                self.log_result("User Login", False, "Login response missing access_token or user", response_data)
        else:
            self.log_result("User Login", False, "Login failed", response_data)
    
    def test_create_patient(self):
        """Test 4: Create a patient"""
        print("\n=== Testing Patient Creation ===")
        
        if not self.access_token:
            self.log_result("Patient Creation", False, "No access token available")
            return
        
        patient_data = {
            "name": "John Doe",
            "age": 55,
            "sex": "Male",
            "weight": 70.0,
            "height": 170.0,
            "pulse_rate": 75,
            "respiratory_rate": 18,
            "bp": "120/80",
            "diagnosis": "Breast cancer"
        }
        
        success, response_data = self.make_request("POST", "/patients", patient_data, self.get_auth_headers())
        
        if success:
            if "id" in response_data and "name" in response_data:
                self.patient_id = response_data["id"]
                # Validate patient data
                if (response_data["name"] == patient_data["name"] and 
                    response_data["age"] == patient_data["age"] and
                    "bmi" in response_data):
                    self.log_result("Patient Creation", True, f"Patient created with ID: {self.patient_id}", response_data)
                else:
                    self.log_result("Patient Creation", False, "Patient data validation failed", response_data)
            else:
                self.log_result("Patient Creation", False, "Patient response missing required fields", response_data)
        else:
            self.log_result("Patient Creation", False, "Failed to create patient", response_data)
    
    def test_get_patients(self):
        """Test 5: Get all patients"""
        print("\n=== Testing Get All Patients ===")
        
        if not self.access_token:
            self.log_result("Get Patients", False, "No access token available")
            return
        
        success, response_data = self.make_request("GET", "/patients", headers=self.get_auth_headers())
        
        if success:
            if isinstance(response_data, list):
                patient_count = len(response_data)
                if patient_count > 0:
                    # Validate first patient structure
                    first_patient = response_data[0]
                    required_fields = ["id", "name", "age", "sex", "weight", "height", "bmi", "diagnosis"]
                    if all(field in first_patient for field in required_fields):
                        self.log_result("Get Patients", True, f"Retrieved {patient_count} patients successfully", {"count": patient_count})
                    else:
                        missing_fields = [f for f in required_fields if f not in first_patient]
                        self.log_result("Get Patients", False, f"Patient missing fields: {missing_fields}", response_data)
                else:
                    self.log_result("Get Patients", True, "No patients found (empty list)", response_data)
            else:
                self.log_result("Get Patients", False, "Response is not a list", response_data)
        else:
            self.log_result("Get Patients", False, "Failed to get patients", response_data)
    
    def test_make_prediction(self):
        """Test 6: Make a drug prediction"""
        print("\n=== Testing Drug Prediction ===")
        
        if not self.access_token:
            self.log_result("Drug Prediction", False, "No access token available")
            return
            
        if not self.patient_id:
            self.log_result("Drug Prediction", False, "No patient ID available")
            return
        
        prediction_data = {
            "patient_id": self.patient_id
        }
        
        success, response_data = self.make_request("POST", "/predict", prediction_data, self.get_auth_headers())
        
        if success:
            required_fields = ["id", "patient_id", "patient_name", "predicted_drug", "confidence", 
                             "top_recommendations", "feature_importance", "model_used"]
            
            if all(field in response_data for field in required_fields):
                confidence = response_data["confidence"]
                predicted_drug = response_data["predicted_drug"]
                model_used = response_data["model_used"]
                
                # Validate confidence is between 0 and 1
                if 0 <= confidence <= 1:
                    # Validate top recommendations structure
                    recommendations = response_data["top_recommendations"]
                    if isinstance(recommendations, list) and len(recommendations) > 0:
                        first_rec = recommendations[0]
                        if "drug" in first_rec and "confidence" in first_rec:
                            self.log_result("Drug Prediction", True, 
                                          f"Prediction successful: {predicted_drug} ({confidence:.2f} confidence, {model_used})", 
                                          response_data)
                        else:
                            self.log_result("Drug Prediction", False, "Invalid recommendation structure", response_data)
                    else:
                        self.log_result("Drug Prediction", False, "Empty or invalid recommendations list", response_data)
                else:
                    self.log_result("Drug Prediction", False, f"Invalid confidence value: {confidence}", response_data)
            else:
                missing_fields = [f for f in required_fields if f not in response_data]
                self.log_result("Drug Prediction", False, f"Missing required fields: {missing_fields}", response_data)
        else:
            self.log_result("Drug Prediction", False, "Prediction failed", response_data)
    
    def test_get_drugs(self):
        """Test 7: Get drugs list"""
        print("\n=== Testing Get Drugs List ===")
        
        if not self.access_token:
            self.log_result("Get Drugs", False, "No access token available")
            return
        
        success, response_data = self.make_request("GET", "/drugs", headers=self.get_auth_headers())
        
        if success:
            if isinstance(response_data, list):
                drug_count = len(response_data)
                if drug_count > 0:
                    # Validate first drug structure
                    first_drug = response_data[0]
                    required_fields = ["id", "name", "description", "cancer_types", "mechanism_of_action", 
                                     "common_side_effects", "contraindications"]
                    if all(field in first_drug for field in required_fields):
                        self.log_result("Get Drugs", True, f"Retrieved {drug_count} drugs successfully", {"count": drug_count})
                    else:
                        missing_fields = [f for f in required_fields if f not in first_drug]
                        self.log_result("Get Drugs", False, f"Drug missing fields: {missing_fields}", response_data)
                else:
                    self.log_result("Get Drugs", False, "No drugs found in database", response_data)
            else:
                self.log_result("Get Drugs", False, "Response is not a list", response_data)
        else:
            self.log_result("Get Drugs", False, "Failed to get drugs", response_data)
    
    def test_get_model_info(self):
        """Test 8: Get model information"""
        print("\n=== Testing Get Model Info ===")
        
        if not self.access_token:
            self.log_result("Get Model Info", False, "No access token available")
            return
        
        success, response_data = self.make_request("GET", "/model/info", headers=self.get_auth_headers())
        
        if success:
            required_fields = ["model_name", "metrics", "features", "drug_classes"]
            if all(field in response_data for field in required_fields):
                model_name = response_data["model_name"]
                features_count = len(response_data["features"])
                drug_classes_count = len(response_data["drug_classes"])
                
                self.log_result("Get Model Info", True, 
                              f"Model info retrieved: {model_name}, {features_count} features, {drug_classes_count} drug classes", 
                              response_data)
            else:
                missing_fields = [f for f in required_fields if f not in response_data]
                self.log_result("Get Model Info", False, f"Missing required fields: {missing_fields}", response_data)
        else:
            self.log_result("Get Model Info", False, "Failed to get model info", response_data)
    
    def test_get_user_profile(self):
        """Test 9: Get user profile"""
        print("\n=== Testing Get User Profile ===")
        
        if not self.access_token:
            self.log_result("Get User Profile", False, "No access token available")
            return
        
        success, response_data = self.make_request("GET", "/auth/me", headers=self.get_auth_headers())
        
        if success:
            required_fields = ["id", "email", "name", "role"]
            if all(field in response_data for field in required_fields):
                user_email = response_data["email"]
                user_role = response_data["role"]
                user_name = response_data["name"]
                
                self.log_result("Get User Profile", True, 
                              f"Profile retrieved: {user_name} ({user_email}, {user_role})", 
                              response_data)
            else:
                missing_fields = [f for f in required_fields if f not in response_data]
                self.log_result("Get User Profile", False, f"Missing required fields: {missing_fields}", response_data)
        else:
            self.log_result("Get User Profile", False, "Failed to get user profile", response_data)
    
    def run_all_tests(self):
        """Run all API tests in sequence"""
        print("🚀 Starting Cancer Drug Classification API Backend Tests")
        print(f"🔗 Base URL: {BASE_URL}")
        print("=" * 80)
        
        # Run tests in the specified order
        self.test_health_check()
        self.test_user_registration()
        self.test_user_login()
        self.test_create_patient()
        self.test_get_patients()
        self.test_make_prediction()
        self.test_get_drugs()
        self.test_get_model_info()
        self.test_get_user_profile()
        
        # Summary
        self.print_summary()
    
    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 80)
        print("🏁 TEST SUMMARY")
        print("=" * 80)
        
        passed_tests = [r for r in self.test_results if r["success"]]
        failed_tests = [r for r in self.test_results if not r["success"]]
        
        print(f"✅ PASSED: {len(passed_tests)}/{len(self.test_results)}")
        print(f"❌ FAILED: {len(failed_tests)}/{len(self.test_results)}")
        
        if failed_tests:
            print("\n📋 FAILED TESTS:")
            for test in failed_tests:
                print(f"   • {test['test']}: {test['details']}")
        
        if passed_tests:
            print("\n📋 PASSED TESTS:")
            for test in passed_tests:
                print(f"   • {test['test']}: {test['details']}")
        
        print("\n" + "=" * 80)
        
        # Return success status
        return len(failed_tests) == 0

if __name__ == "__main__":
    print("Cancer Drug Classification API Backend Tester")
    print("Testing all endpoints as specified in review request...")
    
    tester = CancerDrugAPITester()
    success = tester.run_all_tests()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)