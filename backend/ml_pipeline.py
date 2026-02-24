"""
Cancer Drug Classification ML Pipeline
Trains and evaluates multiple models for drug recommendation
"""

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score
import shap
import joblib
import os
import json
from pathlib import Path
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class CancerDrugMLPipeline:
    def __init__(self, data_path: str = None):
        self.data_path = data_path or str(Path(__file__).parent / "cancer_dataset.csv")
        self.models = {}
        self.best_model = None
        self.best_model_name = None
        self.label_encoders = {}
        self.scaler = StandardScaler()
        self.feature_columns = []
        self.target_encoder = None
        self.model_metrics = {}
        self.drug_mapping = {}
        
    def load_and_preprocess_data(self):
        """Load dataset and perform preprocessing"""
        logger.info("Loading dataset...")
        df = pd.read_csv(self.data_path)
        
        # Clean column names (remove trailing spaces)
        df.columns = df.columns.str.strip()
        
        logger.info(f"Dataset shape: {df.shape}")
        logger.info(f"Columns: {df.columns.tolist()}")
        
        # Handle missing values
        df = self._handle_missing_values(df)
        
        # Feature engineering
        df = self._feature_engineering(df)
        
        # Group rare drugs (those with less than 5 samples) into "Other"
        drug_counts = df['Drug'].value_counts()
        rare_drugs = drug_counts[drug_counts < 5].index.tolist()
        df['Drug'] = df['Drug'].apply(lambda x: 'Other' if x in rare_drugs else x)
        
        logger.info(f"Unique drugs after grouping rare: {df['Drug'].nunique()}")
        
        # Encode categorical variables
        df_encoded = self._encode_categorical(df)
        
        # Prepare features and target
        self.feature_columns = [col for col in df_encoded.columns if col not in ['ID', 'Drug', 'Drug_encoded']]
        
        X = df_encoded[self.feature_columns].values
        y = df_encoded['Drug_encoded'].values
        
        # Normalize features
        X = self.scaler.fit_transform(X)
        
        # Train-test split (without stratify to handle imbalanced classes)
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
        
        logger.info(f"Training samples: {len(X_train)}, Test samples: {len(X_test)}")
        
        return X_train, X_test, y_train, y_test
    
    def _handle_missing_values(self, df):
        """Handle missing values in the dataset"""
        # Fill numerical columns with median
        numerical_cols = ['Age', 'Weight', 'Height', 'BMI', 'Pulse_Rate', 'Respiratory_Rate']
        for col in numerical_cols:
            if col in df.columns:
                df[col] = df[col].fillna(df[col].median())
        
        # Fill categorical columns with mode
        categorical_cols = ['Sex', 'Diagnosis', 'Drug', 'BP']
        for col in categorical_cols:
            if col in df.columns:
                df[col] = df[col].fillna(df[col].mode()[0])
        
        return df
    
    def _feature_engineering(self, df):
        """Create additional features"""
        # Parse BP into systolic and diastolic
        if 'BP' in df.columns:
            bp_split = df['BP'].str.split('/', expand=True)
            df['Systolic_BP'] = pd.to_numeric(bp_split[0], errors='coerce').fillna(120)
            df['Diastolic_BP'] = pd.to_numeric(bp_split[1], errors='coerce').fillna(80)
            df = df.drop('BP', axis=1)
        
        # Create age groups
        df['Age_Group'] = pd.cut(df['Age'], bins=[0, 30, 45, 60, 100], labels=[0, 1, 2, 3])
        df['Age_Group'] = df['Age_Group'].astype(int)
        
        # Create BMI categories
        df['BMI_Category'] = pd.cut(df['BMI'], bins=[0, 18.5, 25, 30, 100], labels=[0, 1, 2, 3])
        df['BMI_Category'] = df['BMI_Category'].astype(int)
        
        # Extract cancer type category from diagnosis
        df['Cancer_Category'] = df['Diagnosis'].apply(self._categorize_cancer)
        
        return df
    
    def _categorize_cancer(self, diagnosis: str) -> int:
        """Categorize cancer types into broader categories"""
        diagnosis_lower = diagnosis.lower()
        
        categories = {
            'breast': 0,
            'lung': 1,
            'liver': 2,
            'stomach': 3,
            'colon': 4,
            'cervical': 5,
            'ovarian': 6,
            'lymphoma': 7,
            'leukemia': 8,
            'head_neck': 9,  # includes neck, tongue, larynx, pharynx
            'skin': 10,
            'other': 11
        }
        
        if 'breast' in diagnosis_lower:
            return categories['breast']
        elif 'lung' in diagnosis_lower:
            return categories['lung']
        elif 'liver' in diagnosis_lower or 'hepat' in diagnosis_lower or 'hcc' in diagnosis_lower:
            return categories['liver']
        elif 'stomach' in diagnosis_lower or 'gastric' in diagnosis_lower:
            return categories['stomach']
        elif 'colon' in diagnosis_lower or 'rectal' in diagnosis_lower:
            return categories['colon']
        elif 'cervic' in diagnosis_lower:
            return categories['cervical']
        elif 'ovarian' in diagnosis_lower or 'ovary' in diagnosis_lower:
            return categories['ovarian']
        elif 'lymphoma' in diagnosis_lower or 'hodgkin' in diagnosis_lower:
            return categories['lymphoma']
        elif 'leukemia' in diagnosis_lower or 'cll' in diagnosis_lower or 'aml' in diagnosis_lower:
            return categories['leukemia']
        elif any(x in diagnosis_lower for x in ['neck', 'tongue', 'larynx', 'pharynx', 'throat', 'oral', 'buccal', 'maxilla']):
            return categories['head_neck']
        elif any(x in diagnosis_lower for x in ['skin', 'melanoma', 'basal', 'squamous']):
            return categories['skin']
        else:
            return categories['other']
    
    def _encode_categorical(self, df):
        """Encode categorical variables"""
        # Encode Sex
        self.label_encoders['Sex'] = LabelEncoder()
        df['Sex_encoded'] = self.label_encoders['Sex'].fit_transform(df['Sex'])
        
        # Encode Diagnosis
        self.label_encoders['Diagnosis'] = LabelEncoder()
        df['Diagnosis_encoded'] = self.label_encoders['Diagnosis'].fit_transform(df['Diagnosis'])
        
        # Encode Drug (target variable)
        self.target_encoder = LabelEncoder()
        df['Drug_encoded'] = self.target_encoder.fit_transform(df['Drug'])
        
        # Create drug mapping
        for i, drug in enumerate(self.target_encoder.classes_):
            self.drug_mapping[i] = drug
        
        # Drop original categorical columns except Drug
        df = df.drop(['Sex', 'Diagnosis'], axis=1)
        
        return df
    
    def train_models(self, X_train, X_test, y_train, y_test):
        """Train multiple ML models and evaluate them"""
        # Get number of unique classes
        n_classes = len(np.unique(y_train))
        
        models_config = {
            'Logistic Regression': LogisticRegression(
                max_iter=1000, 
                random_state=42,
                multi_class='multinomial',
                solver='lbfgs',
                class_weight='balanced'
            ),
            'Random Forest': RandomForestClassifier(
                n_estimators=100,
                max_depth=15,
                random_state=42,
                class_weight='balanced',
                n_jobs=-1
            ),
            'XGBoost': XGBClassifier(
                n_estimators=100,
                max_depth=10,
                learning_rate=0.1,
                random_state=42,
                eval_metric='mlogloss',
                use_label_encoder=False
            )
        }
        
        best_f1 = 0
        
        for name, model in models_config.items():
            logger.info(f"Training {name}...")
            
            model.fit(X_train, y_train)
            self.models[name] = model
            
            # Predictions
            y_pred = model.predict(X_test)
            y_pred_proba = model.predict_proba(X_test)
            
            # Calculate metrics
            metrics = {
                'accuracy': accuracy_score(y_test, y_pred),
                'precision': precision_score(y_test, y_pred, average='weighted', zero_division=0),
                'recall': recall_score(y_test, y_pred, average='weighted', zero_division=0),
                'f1_score': f1_score(y_test, y_pred, average='weighted', zero_division=0),
            }
            
            # ROC-AUC for multi-class
            try:
                metrics['roc_auc'] = roc_auc_score(
                    y_test, y_pred_proba, multi_class='ovr', average='weighted'
                )
            except Exception as e:
                logger.warning(f"Could not calculate ROC-AUC for {name}: {e}")
                metrics['roc_auc'] = 0.0
            
            self.model_metrics[name] = metrics
            
            logger.info(f"{name} Metrics:")
            for metric_name, value in metrics.items():
                logger.info(f"  {metric_name}: {value:.4f}")
            
            # Select best model based on F1 score
            if metrics['f1_score'] > best_f1:
                best_f1 = metrics['f1_score']
                self.best_model = model
                self.best_model_name = name
        
        logger.info(f"\nBest Model: {self.best_model_name} with F1 Score: {best_f1:.4f}")
        
        return self.model_metrics
    
    def get_shap_explanation(self, X_sample):
        """Generate SHAP explanation for a prediction"""
        try:
            # Use TreeExplainer for tree-based models
            if self.best_model_name in ['Random Forest', 'XGBoost']:
                explainer = shap.TreeExplainer(self.best_model)
            else:
                # Use KernelExplainer for other models (slower but universal)
                explainer = shap.KernelExplainer(
                    self.best_model.predict_proba,
                    shap.sample(X_sample, 100) if len(X_sample) > 100 else X_sample
                )
            
            shap_values = explainer.shap_values(X_sample)
            
            return shap_values, explainer.expected_value
        except Exception as e:
            logger.error(f"Error generating SHAP explanation: {e}")
            return None, None
    
    def predict(self, features: dict):
        """Make a drug prediction for a patient"""
        if self.best_model is None:
            raise ValueError("Model not trained. Call train_pipeline() first.")
        
        # Prepare features
        feature_vector = self._prepare_features(features)
        
        # Scale features
        feature_vector_scaled = self.scaler.transform([feature_vector])
        
        # Get prediction and probabilities
        prediction = self.best_model.predict(feature_vector_scaled)[0]
        probabilities = self.best_model.predict_proba(feature_vector_scaled)[0]
        
        # Get drug name
        predicted_drug = self.drug_mapping.get(prediction, "Unknown")
        confidence = float(probabilities[prediction])
        
        # Get feature importance
        feature_importance = self._get_feature_importance(feature_vector_scaled)
        
        # Get top 3 drug recommendations
        top_indices = np.argsort(probabilities)[::-1][:3]
        top_drugs = [
            {
                'drug': self.drug_mapping.get(idx, "Unknown"),
                'confidence': float(probabilities[idx])
            }
            for idx in top_indices
        ]
        
        return {
            'predicted_drug': predicted_drug,
            'confidence': confidence,
            'top_recommendations': top_drugs,
            'feature_importance': feature_importance,
            'model_used': self.best_model_name
        }
    
    def _prepare_features(self, features: dict):
        """Prepare feature vector from input dictionary"""
        # Extract BP values
        bp = features.get('BP', '120/80')
        try:
            systolic, diastolic = map(float, bp.split('/'))
        except:
            systolic, diastolic = 120, 80
        
        # Calculate derived features
        age = features.get('Age', 50)
        bmi = features.get('BMI', 22.0)
        
        # Age group
        if age <= 30:
            age_group = 0
        elif age <= 45:
            age_group = 1
        elif age <= 60:
            age_group = 2
        else:
            age_group = 3
        
        # BMI category
        if bmi < 18.5:
            bmi_category = 0
        elif bmi < 25:
            bmi_category = 1
        elif bmi < 30:
            bmi_category = 2
        else:
            bmi_category = 3
        
        # Encode sex
        sex_encoded = 1 if features.get('Sex', 'Male').lower() == 'male' else 0
        
        # Encode diagnosis
        diagnosis = features.get('Diagnosis', 'Unknown')
        try:
            diagnosis_encoded = self.label_encoders['Diagnosis'].transform([diagnosis])[0]
        except:
            diagnosis_encoded = 0
        
        # Cancer category
        cancer_category = self._categorize_cancer(diagnosis)
        
        # Build feature vector in the same order as training
        feature_vector = [
            features.get('Age', 50),
            features.get('Weight', 60),
            features.get('Height', 165),
            features.get('BMI', 22.0),
            features.get('Pulse_Rate', 75),
            features.get('Respiratory_Rate', 18),
            systolic,
            diastolic,
            age_group,
            bmi_category,
            cancer_category,
            sex_encoded,
            diagnosis_encoded
        ]
        
        return feature_vector
    
    def _get_feature_importance(self, X_sample):
        """Get feature importance for the prediction"""
        importance_dict = {}
        
        if hasattr(self.best_model, 'feature_importances_'):
            importances = self.best_model.feature_importances_
        elif hasattr(self.best_model, 'coef_'):
            importances = np.abs(self.best_model.coef_).mean(axis=0)
        else:
            return importance_dict
        
        feature_names = [
            'Age', 'Weight', 'Height', 'BMI', 'Pulse_Rate', 'Respiratory_Rate',
            'Systolic_BP', 'Diastolic_BP', 'Age_Group', 'BMI_Category',
            'Cancer_Category', 'Sex', 'Diagnosis'
        ]
        
        for name, importance in zip(feature_names, importances):
            importance_dict[name] = float(importance)
        
        # Sort by importance
        importance_dict = dict(sorted(importance_dict.items(), key=lambda x: x[1], reverse=True))
        
        return importance_dict
    
    def save_model(self, path: str = None):
        """Save the trained model and preprocessing objects"""
        save_path = path or str(Path(__file__).parent / "models")
        os.makedirs(save_path, exist_ok=True)
        
        # Save the best model
        joblib.dump(self.best_model, f"{save_path}/best_model.pkl")
        
        # Save preprocessing objects
        joblib.dump(self.scaler, f"{save_path}/scaler.pkl")
        joblib.dump(self.label_encoders, f"{save_path}/label_encoders.pkl")
        joblib.dump(self.target_encoder, f"{save_path}/target_encoder.pkl")
        
        # Save metadata
        metadata = {
            'best_model_name': self.best_model_name,
            'feature_columns': self.feature_columns,
            'drug_mapping': self.drug_mapping,
            'model_metrics': self.model_metrics
        }
        with open(f"{save_path}/metadata.json", 'w') as f:
            json.dump(metadata, f, indent=2)
        
        logger.info(f"Model saved to {save_path}")
    
    def load_model(self, path: str = None):
        """Load a trained model and preprocessing objects"""
        load_path = path or str(Path(__file__).parent / "models")
        
        if not os.path.exists(load_path):
            return False
        
        try:
            self.best_model = joblib.load(f"{load_path}/best_model.pkl")
            self.scaler = joblib.load(f"{load_path}/scaler.pkl")
            self.label_encoders = joblib.load(f"{load_path}/label_encoders.pkl")
            self.target_encoder = joblib.load(f"{load_path}/target_encoder.pkl")
            
            with open(f"{load_path}/metadata.json", 'r') as f:
                metadata = json.load(f)
            
            self.best_model_name = metadata['best_model_name']
            self.feature_columns = metadata['feature_columns']
            self.drug_mapping = metadata['drug_mapping']
            self.model_metrics = metadata['model_metrics']
            
            logger.info(f"Model loaded from {load_path}")
            return True
        except Exception as e:
            logger.error(f"Error loading model: {e}")
            return False
    
    def train_pipeline(self):
        """Complete training pipeline"""
        # Load and preprocess data
        X_train, X_test, y_train, y_test = self.load_and_preprocess_data()
        
        # Train models
        metrics = self.train_models(X_train, X_test, y_train, y_test)
        
        # Save model
        self.save_model()
        
        return metrics


# Initialize and train if run directly
if __name__ == "__main__":
    pipeline = CancerDrugMLPipeline()
    metrics = pipeline.train_pipeline()
    print("\nFinal Model Metrics:")
    for model_name, model_metrics in metrics.items():
        print(f"\n{model_name}:")
        for metric_name, value in model_metrics.items():
            print(f"  {metric_name}: {value:.4f}")
