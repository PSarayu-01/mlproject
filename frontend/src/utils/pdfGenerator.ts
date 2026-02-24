// PDF Report Generator for Cancer Drug Predictions
// Uses client-side generation for mobile compatibility

import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

interface PredictionData {
  patient_name: string;
  predicted_drug: string;
  confidence: number;
  top_recommendations: Array<{ drug: string; confidence: number }>;
  feature_importance: Record<string, number>;
  model_used: string;
  created_at: string;
}

interface PatientData {
  name: string;
  age: number;
  sex: string;
  diagnosis: string;
  bmi: number;
  bp: string;
  stage?: string;
  mutation?: string;
}

export const generatePDFReport = async (
  prediction: PredictionData,
  patient: PatientData
): Promise<string> => {
  // Generate HTML content for the report
  const html = generateReportHTML(prediction, patient);
  
  // Save as HTML file (can be opened in browser for PDF)
  const fileName = `cancer_report_${patient.name.replace(/\s+/g, '_')}_${Date.now()}.html`;
  const filePath = `${FileSystem.documentDirectory}${fileName}`;
  
  await FileSystem.writeAsStringAsync(filePath, html);
  
  return filePath;
};

export const shareReport = async (filePath: string): Promise<void> => {
  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(filePath, {
      mimeType: 'text/html',
      dialogTitle: 'Share Cancer Drug Report',
    });
  }
};

const generateReportHTML = (
  prediction: PredictionData,
  patient: PatientData
): string => {
  const topFeatures = Object.entries(prediction.feature_importance)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  
  const featureChartBars = topFeatures
    .map(
      ([name, value]) => `
        <div class="feature-bar">
          <div class="feature-name">${name}</div>
          <div class="bar-container">
            <div class="bar" style="width: ${(value * 100).toFixed(1)}%"></div>
          </div>
          <div class="feature-value">${(value * 100).toFixed(1)}%</div>
        </div>
      `
    )
    .join('');
  
  const recommendations = prediction.top_recommendations
    .map(
      (rec, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${rec.drug}</strong></td>
          <td>${(rec.confidence * 100).toFixed(1)}%</td>
        </tr>
      `
    )
    .join('');
  
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cancer Drug Recommendation Report</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0F172A;
      color: #F1F5F9;
      padding: 20px;
      line-height: 1.6;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      background: #1E293B;
      border-radius: 16px;
      padding: 32px;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #334155;
      padding-bottom: 24px;
      margin-bottom: 24px;
    }
    .header h1 {
      color: #6366F1;
      font-size: 28px;
      margin-bottom: 8px;
    }
    .header p {
      color: #94A3B8;
      font-size: 14px;
    }
    .section {
      margin-bottom: 24px;
    }
    .section h2 {
      color: #E2E8F0;
      font-size: 18px;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 1px solid #334155;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }
    .info-item {
      background: #0F172A;
      padding: 12px;
      border-radius: 8px;
    }
    .info-item label {
      color: #94A3B8;
      font-size: 12px;
      display: block;
    }
    .info-item span {
      color: #F1F5F9;
      font-size: 16px;
      font-weight: 500;
    }
    .prediction-card {
      background: linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%);
      border-radius: 12px;
      padding: 24px;
      text-align: center;
      margin-bottom: 16px;
    }
    .prediction-card h3 {
      font-size: 14px;
      color: rgba(255,255,255,0.8);
      margin-bottom: 8px;
    }
    .prediction-card .drug {
      font-size: 28px;
      font-weight: 700;
      color: #FFFFFF;
    }
    .prediction-card .confidence {
      font-size: 18px;
      color: rgba(255,255,255,0.9);
      margin-top: 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #334155;
    }
    th {
      background: #0F172A;
      color: #94A3B8;
      font-weight: 500;
      font-size: 14px;
    }
    .feature-bar {
      display: flex;
      align-items: center;
      margin-bottom: 12px;
    }
    .feature-name {
      width: 120px;
      font-size: 14px;
      color: #94A3B8;
    }
    .bar-container {
      flex: 1;
      height: 24px;
      background: #0F172A;
      border-radius: 4px;
      overflow: hidden;
      margin: 0 12px;
    }
    .bar {
      height: 100%;
      background: linear-gradient(90deg, #6366F1, #8B5CF6);
      border-radius: 4px;
    }
    .feature-value {
      width: 60px;
      text-align: right;
      font-size: 14px;
      color: #E2E8F0;
    }
    .disclaimer {
      background: #FEF3C7;
      border: 1px solid #F59E0B;
      border-radius: 8px;
      padding: 16px;
      margin-top: 24px;
    }
    .disclaimer h4 {
      color: #92400E;
      font-size: 14px;
      margin-bottom: 8px;
    }
    .disclaimer p {
      color: #78350F;
      font-size: 12px;
    }
    .footer {
      text-align: center;
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #334155;
      color: #64748B;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Cancer Drug Recommendation Report</h1>
      <p>AI-Powered Clinical Decision Support System</p>
      <p>Generated: ${new Date(prediction.created_at).toLocaleString()}</p>
    </div>
    
    <div class="section">
      <h2>Patient Information</h2>
      <div class="info-grid">
        <div class="info-item">
          <label>Name</label>
          <span>${patient.name}</span>
        </div>
        <div class="info-item">
          <label>Age</label>
          <span>${patient.age} years</span>
        </div>
        <div class="info-item">
          <label>Sex</label>
          <span>${patient.sex}</span>
        </div>
        <div class="info-item">
          <label>BMI</label>
          <span>${patient.bmi.toFixed(1)} kg/m²</span>
        </div>
        <div class="info-item">
          <label>Blood Pressure</label>
          <span>${patient.bp} mmHg</span>
        </div>
        <div class="info-item">
          <label>Diagnosis</label>
          <span>${patient.diagnosis}</span>
        </div>
        ${patient.stage ? `<div class="info-item"><label>Stage</label><span>${patient.stage}</span></div>` : ''}
        ${patient.mutation ? `<div class="info-item"><label>Mutation</label><span>${patient.mutation}</span></div>` : ''}
      </div>
    </div>
    
    <div class="section">
      <h2>AI Recommendation</h2>
      <div class="prediction-card">
        <h3>Recommended Drug</h3>
        <div class="drug">${prediction.predicted_drug}</div>
        <div class="confidence">Confidence: ${(prediction.confidence * 100).toFixed(1)}%</div>
      </div>
      <p style="color: #94A3B8; font-size: 14px;">Model: ${prediction.model_used}</p>
    </div>
    
    <div class="section">
      <h2>Alternative Recommendations</h2>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Drug</th>
            <th>Confidence</th>
          </tr>
        </thead>
        <tbody>
          ${recommendations}
        </tbody>
      </table>
    </div>
    
    <div class="section">
      <h2>Feature Importance</h2>
      <p style="color: #94A3B8; font-size: 14px; margin-bottom: 16px;">Key factors influencing this recommendation:</p>
      ${featureChartBars}
    </div>
    
    <div class="disclaimer">
      <h4>⚠️ Clinical Disclaimer</h4>
      <p>This is an AI-assisted recommendation generated by machine learning models. Final treatment decisions should be made by qualified healthcare professionals based on complete patient assessment, clinical guidelines, and individual patient factors. This report should not be used as the sole basis for treatment decisions.</p>
    </div>
    
    <div class="footer">
      <p>Cancer Drug AI - Clinical Decision Support System</p>
      <p>Report ID: ${Date.now()}</p>
    </div>
  </div>
</body>
</html>
  `;
};
