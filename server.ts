import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import XLSX from "xlsx";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limit for base64 encoded PDFs/images
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Initialize GoogleGenAI
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "PDF Table Extractor server is running." });
});

// Extract table endpoint
app.post("/api/extract", async (req, res) => {
  try {
    const { fileData, mimeType } = req.body;

    if (!fileData || !mimeType) {
      return res.status(400).json({ error: "Missing fileData or mimeType" });
    }

    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
    }

    // Call Gemini API with the document and prompt
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: mimeType,
            data: fileData,
          },
        },
        {
          text: `添付されたドキュメント画像/PDFから明細表のデータを抽出し、指定されたJSONフォーマットに従って返却してください。

抽出ルール:
1. 表内の明細行（アイテム）のみを抽出します。
2. ヘッダー行や、小計・消費税・合計金額、その他備考は明細行(items)には含めないでください。
3. 「―以下余白―」や「以下余白」と書かれた行、あるいはそれに類似する空行は明細行として抽出しないでください。
4. 各列の値は以下のようにマッピングしてください：
   - no: No.（項番、1, 2, 3などの値。空欄なら空にする）
   - name: 品名・摘要（見積もりの対象となる商品名や作業内容）
   - quantity: 数量（数値または文字列。空欄なら空にする）
   - unit: 単位（「式」「個」「日」などの単位。空欄なら空にする）
   - price: 単価（金額のカンマ「,」はそのまま保持してください。空欄なら空。読めない・不確実な場合は「要確認」とする）
   - amount: 金額（金額のカンマ「,」はそのまま保持してください。空欄なら空。読めない・不確実な場合は「要確認」とする）
   - remarks: 備考（備考欄に記載されている内容、空欄なら空にする）
5. 元のドキュメントの記載内容を忠実に抽出してください。推測して値を変更しないでください。`,
        },
      ],
      config: {
        systemInstruction: "あなたはPDFや画像の見積書・請求書・注文書から明細表（品名、数量、単価、金額など）を正確に抽出する専門AIプロトタイプです。指示されたJSONスキーマに厳密に適合した出力を行ってください。",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "書類のタイトル（例: 御見積書, 請求書 など）",
            },
            documentInfo: {
              type: Type.OBJECT,
              properties: {
                number: { type: Type.STRING, description: "見積番号や請求番号など" },
                date: { type: Type.STRING, description: "発行日" },
                recipient: { type: Type.STRING, description: "宛先" },
                subject: { type: Type.STRING, description: "件名" },
                totalAmount: { type: Type.STRING, description: "合計金額" },
              },
              description: "書類の基本情報（抽出できた場合のみ。不明な場合は空文字）",
            },
            items: {
              type: Type.ARRAY,
              description: "明細表の行データの配列",
              items: {
                type: Type.OBJECT,
                properties: {
                  no: { type: Type.STRING, description: "項番/No. (例: '1', '2'。無ければ空)" },
                  name: { type: Type.STRING, description: "品名・摘要（例: '要件確認・画面仕様整理'）" },
                  quantity: { type: Type.STRING, description: "数量（例: '1'。無ければ空）" },
                  unit: { type: Type.STRING, description: "単位（例: '式'。無ければ空）" },
                  price: { type: Type.STRING, description: "単価（カンマを保持、例: '80,000'）" },
                  amount: { type: Type.STRING, description: "金額（カンマを保持、例: '80,000'）" },
                  remarks: { type: Type.STRING, description: "備考" },
                },
                required: ["no", "name", "quantity", "unit", "price", "amount", "remarks"],
              },
            },
          },
          required: ["title", "items"],
        },
      },
    });

    const jsonText = response.text;
    if (!jsonText) {
      return res.status(500).json({ error: "Gemini failed to return text content" });
    }

    const parsedData = JSON.parse(jsonText);
    res.json(parsedData);
  } catch (error: any) {
    console.error("Extraction error:", error);
    res.status(500).json({ error: error.message || "Failed to extract table data" });
  }
});

// Download Excel endpoint
app.post("/api/download/excel", (req, res) => {
  try {
    const { items, title, info } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ error: "items must be an array" });
    }

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();

    // Prepare header info rows to make the Excel sheet look clean and professional
    const excelRows = [];
    
    // Add title if present
    if (title) {
      excelRows.push([title]);
      excelRows.push([]); // blank row
    }

    // Add document information metadata
    if (info) {
      if (info.recipient) excelRows.push(["宛先:", info.recipient]);
      if (info.number) excelRows.push(["見積/請求番号:", info.number]);
      if (info.date) excelRows.push(["発行日:", info.date]);
      if (info.subject) excelRows.push(["件名:", info.subject]);
      if (info.totalAmount) excelRows.push(["合計金額:", info.totalAmount]);
      excelRows.push([]); // blank row
    }

    // Add table headers
    const headers = ["No.", "品名・摘要", "数量", "単位", "単価", "金額", "備考"];
    excelRows.push(headers);

    // Add table items
    items.forEach((item: any) => {
      excelRows.push([
        item.no || "",
        item.name || "",
        item.quantity || "",
        item.unit || "",
        item.price || "",
        item.amount || "",
        item.remarks || "",
      ]);
    });

    // Generate sheet from 2D array
    const ws = XLSX.utils.aoa_to_sheet(excelRows);

    // Basic column styling widths
    ws["!cols"] = [
      { wch: 6 },  // No.
      { wch: 35 }, // 品名・摘要
      { wch: 8 },  // 数量
      { wch: 8 },  // 単位
      { wch: 15 }, // 単価
      { wch: 15 }, // 金額
      { wch: 25 }, // 備考
    ];

    XLSX.utils.book_append_sheet(wb, ws, "明細表");

    // Write to buffer
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Set headers and send file
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=extracted_table.xlsx`);
    res.send(buf);
  } catch (error: any) {
    console.error("Excel generation error:", error);
    res.status(500).json({ error: error.message || "Failed to generate Excel file" });
  }
});

// Download CSV endpoint
app.post("/api/download/csv", (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ error: "items must be an array" });
    }

    // Build CSV with proper escaping
    const headers = ["No.", "品名・摘要", "数量", "単位", "単価", "金額", "備考"];
    const csvRows = [headers.join(",")];

    items.forEach((item: any) => {
      const escape = (val: any) => {
        const str = String(val || "");
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const row = [
        escape(item.no),
        escape(item.name),
        escape(item.quantity),
        escape(item.unit),
        escape(item.price),
        escape(item.amount),
        escape(item.remarks),
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = csvRows.join("\r\n");
    // Send BOM for Excel Japanese compatibility (Shift-JIS is standard, but UTF-8 with BOM is widely supported by modern Excel)
    const bom = Buffer.from([0xEF, 0xBB, 0xBF]);
    const responseBuffer = Buffer.concat([bom, Buffer.from(csvContent, "utf-8")]);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=extracted_table.csv");
    res.send(responseBuffer);
  } catch (error: any) {
    console.error("CSV generation error:", error);
    res.status(500).json({ error: error.message || "Failed to generate CSV file" });
  }
});

// Mount Vite middleware / static files
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // SPA routing - Express v4 uses '*'
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
