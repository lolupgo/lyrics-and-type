import express from 'express';
import path from 'path';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

async function startServer() {
  const app = express();
  const PORT = 3000;

  const storage = multer.memoryStorage();
  const upload = multer({ storage: storage, limits: { fileSize: 25 * 1024 * 1024 } }); // 25MB limit

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  app.post('/api/transcribe', upload.single('song'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      console.log('File received:', req.file.mimetype, req.file.size);
      
      const fileBase64 = req.file.buffer.toString('base64');
      
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            inlineData: {
              mimeType: req.file.mimetype,
              data: fileBase64,
            }
          },
          "Listen to this audio track. Transcribe the lyrics exactly. Output the result in JSON using the requested schema. Provide the start time in seconds for each line. Only output sentences that are actually sung. Do not hallucinate."
        ],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: {
                  type: Type.NUMBER,
                  description: "The time in seconds when this line of lyrics starts playing."
                },
                text: {
                  type: Type.STRING,
                  description: "The actual words sung in this line."
                }
              },
              required: ["time", "text"]
            }
          }
        }
      });

      const text = response.text;
      if (!text) {
        return res.status(500).json({ error: 'Failed to generate transcription' });
      }

      const lyrics = JSON.parse(text);
      res.json({ lyrics });
    } catch (err: any) {
      console.error("Error transcribing:", err);
      res.status(500).json({ error: err.message || 'Error occurred' });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
