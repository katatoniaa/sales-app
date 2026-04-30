import express from "express";
import path from "path";
import OpenAI from "openai";

const app = express();
app.use(express.json({ limit: "50mb" }));

// API route for OpenAI extraction
app.post("/api/extract-invoice", async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("La clé API OpenAI n'est pas configurée dans les variables d'environnement.");
    }
    
    const { files } = req.body;
    const openai = new OpenAI({ apiKey });

    const imageParts = files.map((f: any) => ({
      type: "image_url",
      image_url: {
        url: `data:${f.mimeType};base64,${f.base64Data}`,
      },
    }));

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Using gpt-4o-mini for fast multimodal
      messages: [
        {
          role: "system",
          content: `Tu es un OCR comptable pour le Maroc. 
Extrais les données de la facture ou du bon de livraison et retourne-les STRICTEMENT sous ce format JSON :
{
  "isBillingDocument": boolean (true si c'est une facture ou un BL, sinon false),
  "date": "YYYY-MM-DD" ou null,
  "company": "Nom de la société cliente détectée (DANIALAND, SOUSS CAMP, AYOUR...)",
  "documentType": "FA" ou "BL",
  "service": "Devines le service de destination en fonction des produits (ex: RESTAURATION, MAINTENANCE, RH, PARC...)",
  "produit": "Désignation globale résumée",
  "categorie": "Catégorise le produit STRICTEMENT parmi : ALIMENTATION, MAINTENANCE, FOURNITURES, HYGIENE, DIVERS",
  "produitsClasses": {"ALIMENTATION": ["nom art", "nom art2"], "MAINTENANCE": ["art3"]},
  "lineItems": [{"description": "Texte", "quantity": "1", "unitPrice": "0", "total": "0"}],
  "fournisseur": "Nom du fournisseur complet",
  "bl_nf": "Numéro de facture ou BL",
  "montantHt": "100.00",
  "tva": "20.00",
  "tvaPercent": 20,
  "montantTtc": "120.00"
}`,
        },
        {
          role: "user",
          content: [
            { type: "text", text: "SCAN FLASH : Extrais Fournisseur, Date, Réf, Montants et liste des articles. CLASSIFIE le produit principal par type." },
            ...imageParts,
          ],
        },
      ],
      response_format: {
        type: "json_object"
      },
      temperature: 0,
    });

    const messageContent = response.choices[0].message.content;
    const result = JSON.parse(messageContent || "{}");
    res.json(result);
  } catch (error: any) {
    console.error("OpenAI Extraction Error:", error);
    let errorMessage = "Erreur IA: " + (error?.message || "Erreur interne de traitement");
    let errorType = "PROCESS_ERROR";
    
    if (error?.status === 401 || error?.error?.code === "invalid_api_key" || error?.message?.includes("API key") || error?.message?.includes("401")) {
      errorMessage = "La clé API OpenAI est invalide ou manquante. Veuillez vérifier l'authentification.";
      errorType = "AUTH_ERROR";
    } else if (error?.status === 429) {
      errorMessage = "Quota API dépassé (Too Many Requests). Veuillez réessayer plus tard.";
      errorType = "QUOTA_ERROR";
    } else if (error?.code === "ENOTFOUND" || error?.code === "ETIMEDOUT" || error?.message?.includes("timeout")) {
      errorMessage = "Erreur de connexion aux serveurs OpenAI (Timeout/Réseau).";
      errorType = "CONNECTION_ERROR";
    }

    res.status(500).json({ error: errorMessage, type: errorType });
  }
});

async function startServer() {
  const PORT = 3000;

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { port: 24679 } },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (!process.env.VERCEL) {
    // Serve static files in production (only for non-Vercel environments like standard Node/Cloud Run)
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
