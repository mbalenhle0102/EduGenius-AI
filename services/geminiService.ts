import { GoogleGenAI } from "@google/genai";
import { 
  ToolType, 
  LessonPlanInputs, 
  StudyGuideInputs, 
  ExamPrepInputs, 
  ConceptExplainerInputs,
  ExtendedPlanInputs,
  GenerationResult
} from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

const TEXT_MODEL_ID = 'gemini-2.5-flash';
const IMAGE_MODEL_ID = 'gemini-2.5-flash-image';

export const generateContent = async (
  tool: ToolType, 
  inputs: LessonPlanInputs | StudyGuideInputs | ExamPrepInputs | ConceptExplainerInputs | ExtendedPlanInputs
): Promise<GenerationResult> => {
  if (!apiKey) {
    throw new Error("API Key is missing. Please set the API_KEY environment variable.");
  }

  let textPrompt = "";
  let imagePrompt = "";
  const visualInstruction = "Include ASCII art diagrams or charts in code blocks where helpful to explain concepts.";

  switch (tool) {
    case ToolType.LESSON_PLAN: {
      const p = inputs as LessonPlanInputs;
      textPrompt = `
        You are an expert curriculum designer.
        Create a detailed lesson plan on the topic: ${p.topic}
        For grade level: ${p.gradeLevel}
        Duration: ${p.duration}
        Teaching style: ${p.teachingStyle}

        Include the following sections formatted in Markdown:
        1. Learning objectives
        2. Required materials
        3. Step-by-step lesson procedure
        4. Assessment (formative + summative)
        5. Differentiation strategies
        6. Extensions and homework
        
        ${visualInstruction}
      `;
      imagePrompt = `Create a high-quality, educational illustration or diagram suitable for a lesson plan about: ${p.topic}. The image should be clear, engaging, and relevant to grade level ${p.gradeLevel}.`;
      break;
    }
    case ToolType.STUDY_GUIDE: {
      const p = inputs as StudyGuideInputs;
      textPrompt = `
        Create a student-friendly study guide on: ${p.topic}
        Target student level: ${p.level}

        Include the following sections formatted in Markdown:
        - Key concepts
        - Definitions
        - Visuals: Provide detailed ASCII art diagrams or flowcharts.
        - Summary
        - Practice questions with answers
        
        ${visualInstruction}
      `;
      imagePrompt = `Create a detailed educational diagram or infographic explaining the key concepts of: ${p.topic}. It should be suitable for a study guide.`;
      break;
    }
    case ToolType.EXAM_PREP: {
      const p = inputs as ExamPrepInputs;
      textPrompt = `
        Generate exam preparation questions for: ${p.topic}
        Difficulty: ${p.difficulty}
        Format: ${p.questionTypes.join(', ')}

        Include an answer key at the end.
        Format in clear Markdown.
        
        If applicable, include an ASCII diagram as part of a question or explanation.
      `;
      imagePrompt = `Create a relevant visual aid, diagram, or illustration that could be used in an exam or study material for the topic: ${p.topic}.`;
      break;
    }
    case ToolType.CONCEPT_EXPLAINER: {
      const p = inputs as ConceptExplainerInputs;
      textPrompt = `
        Explain the concept: ${p.topic}
        
        Break the explanation into the following sections formatted in Markdown:
        - Simple explanation (EL15 style)
        - Real-world analogy
        - Step-by-step breakdown
        - Common misconceptions
        - Quick quiz (3 questions)
        
        ${visualInstruction}
      `;
      imagePrompt = `Create a simple, intuitive illustration or analogy diagram that explains the concept: ${p.topic}.`;
      break;
    }
    case ToolType.EXTENDED_PLAN: {
      const p = inputs as ExtendedPlanInputs;
      textPrompt = `
        You are an expert curriculum coordinator.
        Create a comprehensive extended unit plan for: ${p.topic}
        Target Grade: ${p.gradeLevel}
        Duration: ${p.weeks} weeks
        Key Learning Goals: ${p.goals}

        Include the following sections formatted in Markdown:
        1. Unit Overview & Essential Questions
        2. Weekly Pacing Guide (Break down topics and activities week by week)
        3. Core Standards Alignment (Suggest relevant standards)
        4. Project-Based Learning Ideas or Capstone Project
        5. Assessment Plan (Formative checks and Summative tasks)
        6. Resource List (Books, Tools, Digital Resources)
        
        ${visualInstruction}
      `;
      imagePrompt = `Create a visual roadmap timeline or educational curriculum map infographic for the topic: ${p.topic}.`;
      break;
    }
  }

  try {
    // Execute text generation
    const textPromise = ai.models.generateContent({
      model: TEXT_MODEL_ID,
      contents: textPrompt,
      config: {
        systemInstruction: "You are a helpful and knowledgeable educational assistant. Output nicely formatted Markdown with ASCII diagrams where requested.",
      }
    });

    // Execute image generation (allow it to fail without failing the whole request)
    const imagePromise = ai.models.generateContent({
      model: IMAGE_MODEL_ID,
      contents: { parts: [{ text: imagePrompt }] },
      config: {
        imageConfig: {
          aspectRatio: "16:9"
        }
      }
    }).catch(e => {
      console.warn("Image generation failed:", e);
      return null;
    });

    const [textResponse, imageResponse] = await Promise.all([textPromise, imagePromise]);

    let text = textResponse.text || "No content generated.";
    let imageUrl: string | undefined = undefined;

    if (imageResponse && imageResponse.candidates?.[0]?.content?.parts) {
      for (const part of imageResponse.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }
    }

    return { text, imageUrl };

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    throw new Error(error.message || "Failed to generate content.");
  }
};