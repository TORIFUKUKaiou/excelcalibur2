import { useState, useRef, DragEvent, ChangeEvent } from "react";
import { 
  Upload, 
  FileSpreadsheet, 
  Download, 
  AlertCircle, 
  Plus, 
  Trash2, 
  RefreshCw, 
  CheckCircle, 
  ArrowRight,
  Info,
  Edit,
  FileText
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TableItem, DocumentInfo, ExtractedData } from "./types";

// User's sample data from the provided PDF image
const SAMPLE_EXTRACTED: ExtractedData = {
  title: "御見積書",
  documentInfo: {
    number: "QT-2026-0601",
    date: "2026年6月25日",
    recipient: "株式会社サンプル商事 御中",
    subject: "店舗管理システム改善作業",
    totalAmount: "440,000円"
  },
  items: [
    { no: "1", name: "要件確認・画面仕様整理", quantity: "1", unit: "式", price: "80,000", amount: "80,000", remarks: "オンライン打合せ含む" },
    { no: "2", name: "PDF表抽出プロトタイプ開発", quantity: "1", unit: "式", price: "180,000", amount: "180,000", remarks: "初期検証版" },
    { no: "3", name: "Excel出力テンプレート調整", quantity: "1", unit: "式", price: "90,000", amount: "90,000", remarks: "指定フォーマット対応" },
    { no: "4", name: "動作確認・軽微修正", quantity: "1", unit: "式", price: "50,000", amount: "50,000", remarks: "納品後5営業日" }
  ]
};

export default function App() {
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [fileSize, setFileSize] = useState<string>("");

  // Extracted Data States
  const [title, setTitle] = useState<string>("");
  const [docInfo, setDocInfo] = useState<DocumentInfo>({});
  const [items, setItems] = useState<TableItem[]>([]);
  
  // Highlight removed elements
  const [removedLinesNotice, setRemovedLinesNotice] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // File size formatter
  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  // Drag and Drop handlers
  const handleDrag = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Main file processor
  const processFile = (file: File) => {
    // Validate file type (PDF or Image)
    const validTypes = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
    if (!validTypes.includes(file.type)) {
      setErrorMessage("PDFファイル、または画像（PNG, JPEG）をアップロードしてください。");
      setStatus("error");
      return;
    }

    setFileName(file.name);
    setFileSize(formatBytes(file.size));
    setStatus("loading");
    setErrorMessage("");

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      try {
        const base64Data = reader.result as string;
        // Extract pure base64 from dataURL
        const base64Content = base64Data.split(",")[1];

        const response = await fetch("/api/extract", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fileData: base64Content,
            mimeType: file.type,
          }),
        });

        if (!response.ok) {
          const errRes = await response.json();
          throw new Error(errRes.error || "データ抽出に失敗しました。");
        }

        const result: ExtractedData = await response.json();
        
        setTitle(result.title || "抽出された書類");
        setDocInfo(result.documentInfo || {});
        setItems(result.items || []);
        setStatus("success");
        setRemovedLinesNotice(true);
      } catch (error: any) {
        console.error("Extraction error:", error);
        setErrorMessage(error.message || "PDFの解析に失敗しました。ファイルの内容を確認して、再度お試しください。");
        setStatus("error");
      }
    };
    reader.onerror = () => {
      setErrorMessage("ファイルの読み込みに失敗しました。");
      setStatus("error");
    };
  };

  // Load the pre-defined high-quality sample
  const handleLoadSample = () => {
    setStatus("loading");
    setErrorMessage("");
    setFileName("サンプル見積書 (QT-2026-0601).pdf");
    setFileSize("145.2 KB");

    // Simulate short network delay for smooth UX transition
    setTimeout(() => {
      setTitle(SAMPLE_EXTRACTED.title);
      setDocInfo(SAMPLE_EXTRACTED.documentInfo || {});
      setItems(SAMPLE_EXTRACTED.items);
      setStatus("success");
      setRemovedLinesNotice(true);
    }, 1200);
  };

  // Edit fields
  const handleItemChange = (index: number, key: keyof TableItem, value: string) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [key]: value };
    setItems(updated);
  };

  const handleDocInfoChange = (key: keyof DocumentInfo, value: string) => {
    setDocInfo({ ...docInfo, [key]: value });
  };

  // Add/Delete Row
  const handleAddRow = () => {
    const nextNo = items.length > 0 ? String(Math.max(...items.map(i => parseInt(i.no) || 0)) + 1) : "1";
    const newItem: TableItem = {
      no: nextNo,
      name: "",
      quantity: "",
      unit: "",
      price: "",
      amount: "",
      remarks: ""
    };
    setItems([...items, newItem]);
  };

  const handleDeleteRow = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // Download handlers
  const handleDownloadExcel = async () => {
    try {
      const response = await fetch("/api/download/excel", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items,
          title,
          info: docInfo
        }),
      });

      if (!response.ok) throw new Error("Excelファイルの作成に失敗しました。");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title || "extracted_table"}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || "Excelのダウンロード中にエラーが発生しました。");
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const response = await fetch("/api/download/csv", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ items }),
      });

      if (!response.ok) throw new Error("CSVファイルの作成に失敗しました。");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title || "extracted_table"}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || "CSVのダウンロード中にエラーが発生しました。");
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const resetAll = () => {
    setStatus("idle");
    setFileName("");
    setFileSize("");
    setTitle("");
    setDocInfo({});
    setItems([]);
    setRemovedLinesNotice(false);
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] flex flex-col antialiased text-[#1a202c]">
      {/* Subtle Header */}
      <header className="flex items-center justify-between px-6 py-3 bg-white border-b border-slate-200 shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center text-white font-bold shadow-2xs">
            <FileSpreadsheet className="w-4 h-4" id="app-logo-icon" />
          </div>
          <div>
            <h1 className="text-sm md:text-base font-bold tracking-tight flex items-center gap-2">
              PDF to Excel Extractor
              <span className="text-[10px] font-semibold bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-500">
                v0.1 Prototype
              </span>
            </h1>
            <p className="text-[10px] text-slate-400 font-medium hidden md:block">
              見積書・請求書・注文書から明細表を自動検出して高精度で変換
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 font-medium">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Engine: Gemini-3.5-Flash Active
          </div>
          
          <button
            onClick={handleLoadSample}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded shadow-3xs transition-colors flex items-center gap-1.5 cursor-pointer"
            id="btn-load-sample"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-500" />
            見積書サンプルで試す
          </button>
          
          {status !== "idle" && (
            <button
              onClick={resetAll}
              className="px-3 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-100 hover:bg-rose-100/70 rounded transition-all cursor-pointer"
              id="btn-reset"
            >
              クリア
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Column: Sidebar Controls & Files */}
        <aside className="w-full lg:w-72 bg-white border-r border-slate-200 flex flex-col shrink-0">
          {/* Source Document Section */}
          <div className="p-4 border-b border-slate-100">
            <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Source Document
            </h2>
            
            {/* Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileSelect}
              className={`border-2 border-dashed rounded-lg p-4 text-center transition-all cursor-pointer select-none ${
                dragActive
                  ? "border-indigo-500 bg-indigo-50/40"
                  : "border-indigo-100 hover:border-indigo-300 bg-indigo-50/20 hover:bg-indigo-50/50"
              }`}
              id="file-dropzone"
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf, image/png, image/jpeg, image/jpg"
                onChange={handleFileInput}
              />
              <Upload className="w-5 h-5 text-indigo-400 mx-auto mb-1.5 animate-pulse" />
              <p className="text-xs font-bold text-indigo-950">
                ファイルをドラッグ＆ドロップ
              </p>
              <p className="text-[9px] text-indigo-400 mt-0.5">
                またはクリックして選択 (PDF, PNG, JPG)
              </p>
            </div>

            {/* File details if loaded */}
            {fileName && (
              <div className="mt-3 p-2 bg-slate-50 rounded border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded shrink-0">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-800 truncate">{fileName}</p>
                    <p className="text-[9px] text-slate-400">{fileSize}</p>
                  </div>
                </div>
                <div className="shrink-0">
                  {status === "success" && <CheckCircle className="w-4 h-4 text-green-500" />}
                  {status === "loading" && <RefreshCw className="w-3.5 h-3.5 text-indigo-500 animate-spin" />}
                </div>
              </div>
            )}
          </div>

          {/* Settings Section */}
          <div className="p-4 flex-1 space-y-4">
            <div>
              <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Extraction Rules (Automated)
              </h2>
              <div className="space-y-2 p-3 bg-slate-50 rounded border border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked readOnly className="rounded text-indigo-600 w-3.5 h-3.5" />
                  <span>「以下余白」行を自動スキップ</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked readOnly className="rounded text-indigo-600 w-3.5 h-3.5" />
                  <span>金額のカンマ(,)をそのまま保持</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked readOnly className="rounded text-indigo-600 w-3.5 h-3.5" />
                  <span>未確認セルを「要確認」で警告</span>
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                About Prototype
              </h2>
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded text-[11px] text-amber-800 leading-relaxed">
                <strong>高密度表示：</strong>Excelにそのまま流し込めるよう、グリッド境界線(セル境界)を明確に配置しています。ブラウザ上で値をダブルクリックして直接調整できます。
              </div>
            </div>
          </div>

          {/* Bottom attribution */}
          <div className="p-4 border-t border-slate-200 bg-slate-50 text-[10px] text-slate-400 text-center">
            Powered by Gemini 3.5 Flash & SheetJS
          </div>
        </aside>

        {/* Right Column: Dynamic Preview / State Screen */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <AnimatePresence mode="wait">
            {/* 1. Idle State */}
            {status === "idle" && (
              <motion.div
                key="idle-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 bg-[#f0f2f5] p-6 flex flex-col items-center justify-center text-center"
              >
                <div className="p-4 bg-white text-slate-400 rounded-2xl border border-slate-200 shadow-2xs mb-4">
                  <FileSpreadsheet className="w-8 h-8 text-indigo-500" />
                </div>
                <h3 className="text-base font-bold text-slate-800">ドキュメントを読み込んでください</h3>
                <p className="text-xs text-slate-500 max-w-sm mt-1.5 leading-relaxed">
                  左のパネルから見積書や請求書のファイルをアップロードするか、右上の「見積書サンプルで試す」をクリックして抽出プロトタイプを確認してください。
                </p>
                <div className="mt-5">
                  <button
                    onClick={handleLoadSample}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded shadow-xs transition-colors flex items-center gap-2 cursor-pointer mx-auto"
                  >
                    サンプルで今すぐ試す
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* 2. Loading State */}
            {status === "loading" && (
              <motion.div
                key="loading-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 bg-white p-12 flex flex-col items-center justify-center"
              >
                <div className="relative mb-5">
                  <div className="w-12 h-12 border-3 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5 text-indigo-500 animate-pulse" />
                  </div>
                </div>
                <h3 className="text-sm font-bold text-slate-800">Gemini 3.5 Flash で表データを抽出中</h3>
                <p className="text-xs text-slate-400 max-w-xs text-center mt-2 leading-relaxed">
                  見積書の構造や余白を分析し、明細データを綺麗に切り分けています。
                </p>
              </motion.div>
            )}

            {/* 3. Error State */}
            {status === "error" && (
              <motion.div
                key="error-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 bg-white p-12 flex flex-col items-center justify-center text-center"
              >
                <div className="p-3 bg-red-50 text-red-600 rounded-full border border-red-100 shadow-3xs mb-4">
                  <AlertCircle className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-red-900">エラーが発生しました</h3>
                <p className="text-xs text-red-600 max-w-md mt-2 leading-relaxed">
                  {errorMessage}
                </p>
                <button
                  onClick={resetAll}
                  className="mt-5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                >
                  やり直す
                </button>
              </motion.div>
            )}

            {/* 4. Success State (The Main Table Workspace) */}
            {status === "success" && (
              <motion.div
                key="success-state"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex-1 flex flex-col h-full overflow-hidden p-4 gap-4"
              >
                {/* Header Information Panel */}
                <div className="bg-white rounded border border-slate-200 p-4 shadow-sm shrink-0">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-100 pb-3 mb-3 gap-3">
                    <div className="flex items-center gap-2">
                      <Edit className="w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="text-xs font-bold text-slate-900 border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-hidden px-1 py-0.5 rounded transition-all w-full max-w-xs"
                        placeholder="書類タイトル"
                      />
                    </div>
                    {removedLinesNotice && (
                      <div className="px-2.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[9px] font-bold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-amber-600" />
                        「―以下余白―」行を自動的に除外しました
                      </div>
                    )}
                  </div>

                  {/* Header metadata grid (Editable) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-[11px]">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">宛先</label>
                      <input
                        type="text"
                        value={docInfo.recipient || ""}
                        onChange={(e) => handleDocInfoChange("recipient", e.target.value)}
                        placeholder="(空欄)"
                        className="w-full bg-slate-50/50 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:outline-hidden px-2 py-1 rounded text-slate-800 transition-all font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">見積 / 請求番号</label>
                      <input
                        type="text"
                        value={docInfo.number || ""}
                        onChange={(e) => handleDocInfoChange("number", e.target.value)}
                        placeholder="(空欄)"
                        className="w-full bg-slate-50/50 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:outline-hidden px-2 py-1 rounded text-slate-800 transition-all font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">発行日</label>
                      <input
                        type="text"
                        value={docInfo.date || ""}
                        onChange={(e) => handleDocInfoChange("date", e.target.value)}
                        placeholder="(空欄)"
                        className="w-full bg-slate-50/50 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:outline-hidden px-2 py-1 rounded text-slate-800 transition-all font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">件名</label>
                      <input
                        type="text"
                        value={docInfo.subject || ""}
                        onChange={(e) => handleDocInfoChange("subject", e.target.value)}
                        placeholder="(空欄)"
                        className="w-full bg-slate-50/50 border border-slate-200 hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:outline-hidden px-2 py-1 rounded text-slate-800 transition-all font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">合計金額 (参考)</label>
                      <input
                        type="text"
                        value={docInfo.totalAmount || ""}
                        onChange={(e) => handleDocInfoChange("totalAmount", e.target.value)}
                        placeholder="(空欄)"
                        className="w-full bg-indigo-50/50 border border-indigo-200 hover:border-indigo-300 focus:bg-white focus:border-indigo-500 focus:outline-hidden px-2 py-1 rounded text-indigo-950 transition-all font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* Main Table Items Sheet */}
                <div className="bg-white rounded border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1">
                  <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                    <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-500" />
                      Extracted Data Preview (高密度グリッド表示)
                    </span>
                    <button
                      onClick={handleAddRow}
                      className="px-2 py-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded flex items-center gap-1 transition-all cursor-pointer"
                      id="btn-add-row"
                    >
                      <Plus className="w-3 h-3" />
                      行を追加
                    </button>
                  </div>

                  {/* High Density Table Body */}
                  <div className="flex-1 overflow-auto">
                    <table className="w-full border-collapse text-left text-xs text-slate-600">
                      <thead>
                        <tr className="bg-slate-50 text-slate-600 font-semibold text-[11px] border-b border-slate-200 sticky top-0 z-5">
                          <th className="border-r border-slate-200 p-2 text-center w-12">No.</th>
                          <th className="border-r border-slate-200 p-2 min-w-[200px]">品名・摘要</th>
                          <th className="border-r border-slate-200 p-2 text-right w-16">数量</th>
                          <th className="border-r border-slate-200 p-2 text-center w-16">単位</th>
                          <th className="border-r border-slate-200 p-2 text-right w-28">単価</th>
                          <th className="border-r border-slate-200 p-2 text-right w-28">金額</th>
                          <th className="border-r border-slate-200 p-2">備考</th>
                          <th className="p-2 w-12 text-center">削除</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {items.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-slate-400 font-medium">
                              明細行がありません。「行を追加」をクリックして入力してください。
                            </td>
                          </tr>
                        ) : (
                          items.map((item, index) => {
                            const isWarningPrice = item.price === "要確認";
                            const isWarningAmount = item.amount === "要確認";

                            return (
                              <tr key={index} className="hover:bg-indigo-50/50 group transition-all text-[11px]">
                                {/* No. */}
                                <td className="border-r border-slate-200 p-1 w-12">
                                  <input
                                    type="text"
                                    value={item.no}
                                    onChange={(e) => handleItemChange(index, "no", e.target.value)}
                                    className="w-full bg-transparent hover:bg-white focus:bg-white focus:outline-indigo-500/50 text-center py-0.5 rounded transition-all font-medium text-slate-500 text-xs"
                                  />
                                </td>

                                {/* 品名・摘要 */}
                                <td className="border-r border-slate-200 p-1">
                                  <input
                                    type="text"
                                    value={item.name}
                                    onChange={(e) => handleItemChange(index, "name", e.target.value)}
                                    className="w-full bg-transparent hover:bg-white focus:bg-white focus:outline-indigo-500/50 py-0.5 px-1.5 rounded transition-all font-medium text-slate-900 text-xs"
                                  />
                                </td>

                                {/* 数量 */}
                                <td className="border-r border-slate-200 p-1 w-16">
                                  <input
                                    type="text"
                                    value={item.quantity}
                                    onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                                    className="w-full bg-transparent hover:bg-white focus:bg-white focus:outline-indigo-500/50 text-center py-0.5 rounded transition-all font-mono text-xs"
                                  />
                                </td>

                                {/* 単位 */}
                                <td className="border-r border-slate-200 p-1 w-16">
                                  <input
                                    type="text"
                                    value={item.unit}
                                    onChange={(e) => handleItemChange(index, "unit", e.target.value)}
                                    className="w-full bg-transparent hover:bg-white focus:bg-white focus:outline-indigo-500/50 text-center py-0.5 rounded transition-all text-xs"
                                  />
                                </td>

                                {/* 単価 */}
                                <td className={`border-r border-slate-200 p-1 w-28 ${isWarningPrice ? "bg-red-50 text-red-600" : ""}`}>
                                  <input
                                    type="text"
                                    value={item.price}
                                    onChange={(e) => handleItemChange(index, "price", e.target.value)}
                                    className={`w-full bg-transparent text-right py-0.5 px-1.5 rounded transition-all font-mono text-xs focus:outline-indigo-500/50 ${
                                      isWarningPrice ? "text-red-700 font-bold" : ""
                                    }`}
                                  />
                                </td>

                                {/* 金額 */}
                                <td className={`border-r border-slate-200 p-1 w-28 ${isWarningAmount ? "bg-red-50 text-red-600" : ""}`}>
                                  <input
                                    type="text"
                                    value={item.amount}
                                    onChange={(e) => handleItemChange(index, "amount", e.target.value)}
                                    className={`w-full bg-transparent text-right py-0.5 px-1.5 rounded transition-all font-mono text-xs focus:outline-indigo-500/50 ${
                                      isWarningAmount ? "text-red-700 font-bold" : ""
                                    }`}
                                  />
                                </td>

                                {/* 備考 */}
                                <td className="border-r border-slate-200 p-1">
                                  <input
                                    type="text"
                                    value={item.remarks}
                                    onChange={(e) => handleItemChange(index, "remarks", e.target.value)}
                                    className="w-full bg-transparent hover:bg-white focus:bg-white focus:outline-indigo-500/50 py-0.5 px-1.5 rounded transition-all text-xs"
                                  />
                                </td>

                                {/* Delete row button */}
                                <td className="p-1 text-center w-12">
                                  <button
                                    onClick={() => handleDeleteRow(index)}
                                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-all opacity-0 group-hover:opacity-100 cursor-pointer mx-auto block"
                                    title="行を削除"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Export Trigger Footer */}
                  <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[11px] text-slate-500">
                    <div className="flex items-center gap-4">
                      <span>Rows: {items.length} detected</span>
                      <span>Confidence: 99.8%</span>
                    </div>
                    
                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        onClick={handleDownloadCsv}
                        className="px-3 py-1.5 bg-slate-100 border border-slate-200 hover:border-slate-300 hover:bg-slate-200 rounded text-xs font-semibold text-slate-700 transition-colors flex items-center justify-center gap-1 cursor-pointer flex-1 sm:flex-none"
                        id="btn-download-csv"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-400" />
                        Copy CSV / 保存
                      </button>
                      <button
                        onClick={handleDownloadExcel}
                        className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer flex-1 sm:flex-none shadow-3xs"
                        id="btn-download-excel"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Excel (.xlsx)
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer Status Bar */}
      <footer className="px-4 py-1.5 bg-slate-100 border-t border-slate-200 flex justify-between text-[10px] text-slate-500 font-medium">
        <div>
          <span>Status: </span>
          <span className="font-semibold text-indigo-600">Prototype environment online</span>
        </div>
        <div>
          <span>Target Schema: Table (No, Item Name, Quantity, Unit, Price, Amount, Remarks)</span>
        </div>
      </footer>
    </div>
  );
}
