"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  MessageSquare,
  Upload,
  FileAudio,
  Users,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Download,
  History,
  Trash2,
  Play,
  Pause,
  Volume2,
} from "lucide-react";

interface Emotion {
  emotion: string;
  confidence: number;
}

interface ConversationTurn {
  speaker: string;
  text: string;
  emotion?: string;
}

interface Analysis {
  speakerCount: number;
  speakerNames: string[];
  speakerReasoning: string;
  emotions: Emotion[];
  dominantEmotion: string;
  summary: string;
  conversation?: ConversationTurn[];
}

interface TranscriptionResult {
  text: string;
  language?: string;
  duration?: number;
}

interface StoredRecord {
  id: string;
  fileName: string;
  fileSize: number;
  processedAt: string;
  transcript: TranscriptionResult;
  analysis: Analysis;
}

type ProcessingStep = "idle" | "uploading" | "transcribing" | "analyzing" | "complete" | "error";

const emotionColors: Record<string, string> = {
  Happy: "#00ff41",
  Sad: "#0088ff",
  Angry: "#ff0040",
  Neutral: "#00cc33",
  Fear: "#ff00ff",
  Excited: "#ffff00",
  Surprised: "#ff8800",
  Frustrated: "#ff4444",
  Curious: "#00ccff",
  Confident: "#00ff88",
  Anxious: "#cc00ff",
  Hopeful: "#44ff44",
};

const STORAGE_KEY = "wisperina_records";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<ProcessingStep>("idle");
  const [transcript, setTranscript] = useState<TranscriptionResult | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [storedRecords, setStoredRecords] = useState<StoredRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Load stored records on mount
  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setStoredRecords(JSON.parse(stored));
      } catch {
        console.error("Failed to parse stored records");
      }
    }
  }, []);

  // Save records to localStorage
  const saveRecord = (fileName: string, fileSize: number, transcript: TranscriptionResult, analysis: Analysis) => {
    const newRecord: StoredRecord = {
      id: Date.now().toString(),
      fileName,
      fileSize,
      processedAt: new Date().toISOString(),
      transcript,
      analysis,
    };
    const updated = [newRecord, ...storedRecords];
    setStoredRecords(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const deleteRecord = (id: string) => {
    const updated = storedRecords.filter((r) => r.id !== id);
    setStoredRecords(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const loadRecord = (record: StoredRecord) => {
    setTranscript(record.transcript);
    setAnalysis(record.analysis);
    setStep("complete");
    setShowHistory(false);
  };

  const exportRecord = (record: StoredRecord) => {
    const exportData = {
      fileName: record.fileName,
      processedAt: record.processedAt,
      transcript: record.transcript,
      analysis: record.analysis,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wisperina-${record.fileName.replace(/\.[^/.]+$/, "")}-${record.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportCurrentResult = () => {
    if (!transcript || !analysis) return;
    const exportData = {
      fileName: file?.name || "unknown",
      processedAt: new Date().toISOString(),
      transcript,
      analysis,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wisperina-result-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setStep("idle");
      setTranscript(null);
      setAnalysis(null);
      setError(null);
      // Create audio URL for playback
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      setAudioUrl(URL.createObjectURL(selectedFile));
      setIsPlaying(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      setStep("idle");
      setTranscript(null);
      setAnalysis(null);
      setError(null);
      // Create audio URL for playback
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      setAudioUrl(URL.createObjectURL(droppedFile));
      setIsPlaying(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const clearFile = () => {
    setFile(null);
    setStep("idle");
    setTranscript(null);
    setAnalysis(null);
    setError(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setIsPlaying(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const togglePlayPause = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const processFile = async () => {
    if (!file) return;

    try {
      setError(null);
      setStep("uploading");

      // Step 1: Transcribe
      setStep("transcribing");
      const formData = new FormData();
      formData.append("file", file);

      const transcribeResponse = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (!transcribeResponse.ok) {
        const errorData = await transcribeResponse.json();
        throw new Error(errorData.error || "Transcription failed");
      }

      const transcriptData = await transcribeResponse.json();
      setTranscript(transcriptData);

      // Step 2: Analyze
      setStep("analyzing");
      const analyzeResponse = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ transcript: transcriptData.text }),
      });

      if (!analyzeResponse.ok) {
        const errorData = await analyzeResponse.json();
        throw new Error(errorData.error || "Analysis failed");
      }

      const analysisData = await analyzeResponse.json();
      setAnalysis(analysisData);
      setStep("complete");

      // Save to storage
      saveRecord(file.name, file.size, transcriptData, analysisData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setStep("error");
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-[#0d0d0d] p-4 md:p-8 relative overflow-hidden">
      {/* Matrix rain background - only render on client */}
      {mounted && (
        <div className="fixed inset-0 opacity-5 pointer-events-none overflow-hidden">
          {Array.from({ length: 20 }).map((_, i) => (
            <div
              key={i}
              className="absolute text-[#00ff41] text-xs font-mono whitespace-nowrap"
              style={{
                left: `${i * 5}%`,
                top: "-100%",
                animation: `matrix-rain ${5 + i * 0.5}s linear infinite`,
                animationDelay: `${i * 0.3}s`,
              }}
            >
              {"01".repeat(50)}
            </div>
          ))}
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6 relative z-10">
        {/* Header */}
        <div className="text-center space-y-2 py-6">
          <h1 className="text-4xl font-bold tracking-tight text-[#00ff41] matrix-glow font-mono">
            &gt; WISPERINA_
          </h1>
          <p className="text-[#00cc33] font-mono text-sm">
            // AUDIO TRANSCRIPTION & EMOTION ANALYSIS SYSTEM
          </p>
        </div>

        {/* Action Bar */}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
            className="matrix-btn border-[#00ff4150] text-[#00ff41] hover:bg-[#003b00]"
          >
            <History className="h-4 w-4 mr-2" />
            HISTORY [{storedRecords.length}]
          </Button>
          {transcript && analysis && (
            <Button
              variant="outline"
              size="sm"
              onClick={exportCurrentResult}
              className="matrix-btn border-[#00ff4150] text-[#00ff41] hover:bg-[#003b00]"
            >
              <Download className="h-4 w-4 mr-2" />
              EXPORT
            </Button>
          )}
        </div>

        {/* History Panel */}
        {showHistory && (
          <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#00ff41] font-mono">
                <History className="h-5 w-5" />
                &gt; PROCESSED_FILES
              </CardTitle>
              <CardDescription className="text-[#00cc33] font-mono">
                // Previously analyzed audio files
              </CardDescription>
            </CardHeader>
            <CardContent>
              {storedRecords.length === 0 ? (
                <p className="text-[#00cc33] text-center py-4 font-mono">
                  NO_RECORDS_FOUND
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {storedRecords.map((record) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between p-3 bg-[#0d0d0d] border border-[#00ff4120] rounded-lg hover:border-[#00ff4150] transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-[#00ff41] truncate text-sm">
                          {record.fileName}
                        </p>
                        <p className="text-xs text-[#00cc33] font-mono">
                          {formatDate(record.processedAt)} | {(record.fileSize / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                      <div className="flex gap-1 ml-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => loadRecord(record)}
                          className="h-8 w-8 text-[#00ff41] hover:bg-[#003b00]"
                          title="Load"
                        >
                          <FileAudio className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => exportRecord(record)}
                          className="h-8 w-8 text-[#00ff41] hover:bg-[#003b00]"
                          title="Export"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteRecord(record.id)}
                          className="h-8 w-8 text-[#ff0040] hover:bg-[#3b0000]"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Upload Card */}
        <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#00ff41] font-mono">
              <FileAudio className="h-5 w-5" />
              &gt; UPLOAD_MEDIA
            </CardTitle>
            <CardDescription className="text-[#00cc33] font-mono">
              // Supported: MP3, WAV, M4A, MP4, WebM
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!file ? (
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#00ff4140] rounded-lg p-12 text-center cursor-pointer hover:border-[#00ff4180] hover:shadow-[0_0_20px_#00ff4120] transition-all bg-[#0d0d0d]"
              >
                <Upload className="h-12 w-12 mx-auto mb-4 text-[#00ff41]" />
                <p className="text-[#00ff41] mb-2 font-mono">
                  DROP_FILE_HERE.exe
                </p>
                <p className="text-sm text-[#00cc33] font-mono">MAX_SIZE: 25MB</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>
            ) : (
              <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-[#0d0d0d] border border-[#00ff4130] rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileAudio className="h-8 w-8 text-[#00ff41]" />
                      <div>
                        <p className="font-mono text-[#00ff41]">
                          {file.name}
                        </p>
                        <p className="text-sm text-[#00cc33] font-mono">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={clearFile}
                      disabled={step !== "idle" && step !== "complete" && step !== "error"}
                      className="text-[#ff0040] hover:bg-[#3b0000]"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Audio Player */}
                  {audioUrl && (
                    <div className="p-4 bg-[#0d0d0d] border border-[#00ff4130] rounded-lg space-y-3">
                      <div className="flex items-center gap-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={togglePlayPause}
                          className="h-10 w-10 rounded-full bg-[#003b00] hover:bg-[#004d00] text-[#00ff41] border border-[#00ff4150]"
                        >
                          {isPlaying ? (
                            <Pause className="h-5 w-5" />
                          ) : (
                            <Play className="h-5 w-5 ml-0.5" />
                          )}
                        </Button>
                        <div className="flex-1">
                          <p className="text-xs text-[#00cc33] font-mono mb-1">
                            <Volume2 className="h-3 w-3 inline mr-1" />
                            AUDIO_PREVIEW
                          </p>
                          <audio
                            ref={audioRef}
                            src={audioUrl}
                            onEnded={() => setIsPlaying(false)}
                            onPause={() => setIsPlaying(false)}
                            onPlay={() => setIsPlaying(true)}
                            className="w-full h-8"
                            controls
                            style={{
                              filter: "sepia(100%) saturate(300%) brightness(70%) hue-rotate(90deg)",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                {/* Processing Status */}
                {step !== "idle" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 font-mono">
                      {step === "transcribing" && (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#00ff41]" />
                          <span className="text-sm text-[#00ff41]">&gt; TRANSCRIBING...</span>
                        </>
                      )}
                      {step === "analyzing" && (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#00ff41]" />
                          <span className="text-sm text-[#00ff41]">&gt; ANALYZING...</span>
                        </>
                      )}
                      {step === "complete" && (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-[#00ff41]" />
                          <span className="text-sm text-[#00ff41]">
                            &gt; PROCESS_COMPLETE
                          </span>
                        </>
                      )}
                      {step === "error" && (
                        <>
                          <AlertCircle className="h-4 w-4 text-[#ff0040]" />
                          <span className="text-sm text-[#ff0040]">
                            &gt; ERROR: {error}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                <Button
                  onClick={processFile}
                  disabled={step !== "idle" && step !== "complete" && step !== "error"}
                  className="w-full matrix-btn bg-[#003b00] hover:bg-[#004d00] text-[#00ff41] border border-[#00ff4150] font-mono"
                >
                  {step === "idle" || step === "complete" || step === "error" ? (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      {step === "complete" || step === "error" ? "&gt; REPROCESS" : "&gt; EXECUTE"}
                    </>
                  ) : (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      &gt; PROCESSING...
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        {transcript && (
          <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
            <CardHeader>
              <CardTitle className="text-[#00ff41] font-mono">&gt; TRANSCRIPT_OUTPUT</CardTitle>
              {transcript.duration && (
                <CardDescription className="text-[#00cc33] font-mono">
                  DURATION: {formatDuration(transcript.duration)}
                  {transcript.language && ` | LANG: ${transcript.language.toUpperCase()}`}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <div className="bg-[#0d0d0d] border border-[#00ff4120] rounded-lg p-4 max-h-64 overflow-y-auto">
                <p className="text-[#00ff41] whitespace-pre-wrap font-mono text-sm">
                  {transcript.text}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {analysis && (
          <div className="grid md:grid-cols-2 gap-6">
            {/* Speaker Analysis */}
            <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[#00ff41] font-mono">
                  <Users className="h-5 w-5" />
                  &gt; SPEAKER_ANALYSIS
                </CardTitle>
              </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center p-6 bg-[#0d0d0d] border border-[#00ff4120] rounded-lg">
                    <div className="text-5xl font-bold text-[#00ff41] mb-2 matrix-glow font-mono">
                      {analysis.speakerCount}
                    </div>
                    <p className="text-[#00cc33] font-mono">
                      SPEAKER{analysis.speakerCount !== 1 ? "S" : ""}_DETECTED
                    </p>
                  </div>
                  {analysis.speakerNames && analysis.speakerNames.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-mono text-[#00cc33]">
                        // IDENTIFIED:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {analysis.speakerNames.map((name, index) => (
                          <Badge key={index} variant="outline" className="text-sm border-[#00ff4150] text-[#00ff41] font-mono">
                            {name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="text-sm text-[#00cc33] font-mono">
                    {analysis.speakerReasoning}
                  </p>
                </CardContent>
            </Card>

            {/* Emotion Analysis */}
            <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[#00ff41] font-mono">
                  <Sparkles className="h-5 w-5" />
                  &gt; EMOTION_ANALYSIS
                </CardTitle>
                <CardDescription className="font-mono">
                  <span className="text-[#00cc33]">DOMINANT: </span>
                  <Badge variant="secondary" className="bg-[#003b00] text-[#00ff41] font-mono">{analysis.dominantEmotion}</Badge>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {analysis.emotions.map((emotion) => (
                    <div key={emotion.emotion} className="space-y-1">
                      <div className="flex justify-between text-sm font-mono">
                        <span className="text-[#00ff41]">
                          {emotion.emotion}
                        </span>
                        <span className="text-[#00cc33]">{emotion.confidence}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#1a1a1a] overflow-hidden border border-[#00ff4120]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${emotion.confidence}%`,
                            backgroundColor: emotionColors[emotion.emotion] || "#00ff41",
                            boxShadow: `0 0 10px ${emotionColors[emotion.emotion] || "#00ff41"}`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Summary */}
          {analysis?.summary && (
            <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
              <CardHeader>
                <CardTitle className="text-[#00ff41] font-mono">&gt; ANALYSIS_SUMMARY</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-[#00ff41] font-mono text-sm">{analysis.summary}</p>
              </CardContent>
            </Card>
          )}

            {/* Conversation Breakdown */}
            {analysis?.conversation && analysis.conversation.length > 0 && (
              <Card className="matrix-card bg-[#0a0a0a] border-[#00ff4130]">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-[#00ff41] font-mono">
                    <MessageSquare className="h-5 w-5" />
                    &gt; CONVERSATION_LOG
                  </CardTitle>
                  <CardDescription className="text-[#00cc33] font-mono">
                    // Speaker attribution with emotion analysis
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {analysis.conversation.map((turn, index) => (
                      <div
                        key={index}
                        className="p-3 rounded-lg bg-[#0d0d0d] border border-[#00ff4120]"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Badge
                            variant="outline"
                            className="shrink-0 h-fit border-[#00ff4150] text-[#00ff41] font-mono"
                          >
                            {turn.speaker}
                          </Badge>
                          {turn.emotion && (
                            <Badge
                              variant="secondary"
                              className="shrink-0 h-fit font-mono text-xs"
                              style={{
                                backgroundColor: `${emotionColors[turn.emotion] || "#00ff41"}20`,
                                color: emotionColors[turn.emotion] || "#00ff41",
                                borderColor: emotionColors[turn.emotion] || "#00ff41",
                              }}
                            >
                              {turn.emotion}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[#00cc33] text-sm font-mono pl-1">
                          {turn.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

        {/* Footer */}
        <div className="text-center py-4">
          <p className="text-[#00cc33] text-xs font-mono">
            // WISPERINA v1.0 | MATRIX_PROTOCOL_ACTIVE
          </p>
        </div>
      </div>
    </div>
  );
}
