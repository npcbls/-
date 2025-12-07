import { GoogleGenAI, Type } from "@google/genai";
import { DetectionResult, IceType, ArmTool } from "../types";

// Initialize Gemini Client
// Use fallback empty string to prevent immediate crash if API_KEY is missing in env. 
// Valid auth is checked during API calls.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });

export const analyzeFrame = async (sceneDescription: string, imageBase64?: string): Promise<DetectionResult> => {
  // Simulate network latency for CNN processing time
  if (!imageBase64) {
      await new Promise(resolve => setTimeout(resolve, 2000));
  }

  try {
    const parts: any[] = [];
    
    // Construct Prompt
    let promptText = `Simulate a Computer Vision CNN (Convolutional Neural Network) analyzing a railway catenary line image.`;
    
    if (imageBase64) {
        // Real analysis mode
        parts.push({
            inlineData: {
                mimeType: "image/jpeg",
                data: imageBase64
            }
        });
        promptText = `Analyze this image as an autonomous railway robot Vision Processing Unit (VPU).`;
    } else {
        // Simulation mode
        promptText += `\nScene Context: "${sceneDescription}"`;
    }

    promptText += `\nTask:
      1. Detect if there is Ice, Frost, or Snow on the contact wire.
      2. Estimate technical parameters:
         - Ice Thickness (in millimeters). 0 if clean.
         - Severity (0-100%).
         - Risk Level (LOW, MEDIUM, HIGH, CRITICAL).
      3. Select Robotic Arm Tool:
         - < 2mm or Frost -> LASER (Laser Ablation)
         - Snow -> CHEMICAL (De-icing Fluid)
         - > 5mm or Glaze Ice -> MECHANICAL (Impact Hammer)

      Output strict JSON.`;

    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: parts },
      config: {
        systemInstruction: "You are the Vision Processing Unit (VPU) of an autonomous railway robot. Return precise telemetry.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasIce: { type: Type.BOOLEAN },
            iceType: { type: Type.STRING, enum: Object.values(IceType) },
            confidence: { type: Type.NUMBER, description: "CNN Probability Score 0.0-1.0" },
            severity: { type: Type.NUMBER, description: "Severity percentage 0-100" },
            iceThickness: { type: Type.NUMBER, description: "Thickness in mm" },
            riskLevel: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
            recommendedTool: { type: Type.STRING, enum: Object.values(ArmTool) },
            processingTime: { type: Type.NUMBER, description: "Processing time in ms" },
            boundingBox: {
              type: Type.OBJECT,
              properties: {
                x: { type: Type.NUMBER, description: "Center X % (20-80)" },
                y: { type: Type.NUMBER, description: "Center Y % (20-80)" },
                width: { type: Type.NUMBER, description: "Width % (10-40)" },
                height: { type: Type.NUMBER, description: "Height % (10-40)" }
              }
            }
          }
        }
      }
    });

    const text = response.text || "";
    // Robust JSON extraction
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/```\s*([\s\S]*?)\s*```/);
    let jsonString = jsonMatch ? jsonMatch[1] : text;
    
    // Fallback: finding the first curly brace if no code blocks
    if (!jsonMatch) {
       const firstBrace = jsonString.indexOf('{');
       const lastBrace = jsonString.lastIndexOf('}');
       if (firstBrace !== -1 && lastBrace !== -1) {
           jsonString = jsonString.substring(firstBrace, lastBrace + 1);
       }
    }
    
    return JSON.parse(jsonString) as DetectionResult;

  } catch (error) {
    console.error("Vision Analysis Error:", error);
    // Safe Fallback
    return {
      hasIce: false,
      iceType: IceType.NONE,
      confidence: 0,
      severity: 0,
      iceThickness: 0,
      riskLevel: 'LOW',
      recommendedTool: ArmTool.CHEMICAL,
      processingTime: 120,
      boundingBox: { x: 50, y: 50, width: 0, height: 0 }
    };
  }
};

export const planPath = async (currentStatus: string): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Generate a short technical system log (in Chinese) for a railway drone's autonomous path planning algorithm (RRT* or A*).
            Context: Drone is ${currentStatus}.
            Keywords to use: 航点 (Waypoint), 避障 (Obstacle Avoidance), 接触网 (Catenary), 优化 (Optimization), 铁路坐标 (Track Coordinates).
            Max 15 words. STRICTLY CHINESE.`
        });
        return response.text || "路径规划算法计算中...";
    } catch (e) {
        return "RRT* 算法正在更新航点数据...";
    }
}