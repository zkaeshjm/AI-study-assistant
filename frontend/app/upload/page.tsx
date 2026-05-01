"use client";

import { useEffect, useState } from "react";
import { FileText, LoaderCircle, Sparkles, UploadCloud } from "lucide-react";

import { type UploadResponse, type UploadResponseDocument } from "@shared/types";

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [documents, setDocuments] = useState<UploadResponseDocument[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(true);

  const loadDocuments = async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/documents", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Unable to load uploaded files");
      }
      const payload = (await response.json()) as UploadResponseDocument[];
      setDocuments(payload);
    } catch {
      setDocuments([]);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const uploadDocument = async () => {
    if (!file || loading) {
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) {
        const details = await response.text();
        throw new Error(details || "Upload failed");
      }
      const payload = (await response.json()) as UploadResponse;
      setMessage(payload.message);
      setFile(null);
      await loadDocuments();
    } catch (uploadError) {
      setMessage(uploadError instanceof Error ? uploadError.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <section className="space-y-6">
        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] uppercase tracking-[0.28em] text-[var(--muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
            PDF + notes RAG
          </div>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">Upload study material</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
            PDFs are extracted with PyMuPDF or pdfplumber, chunked, embedded with sentence-transformers, and stored in FAISS or a local fallback index.
          </p>

          <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center transition hover:border-[var(--accent)]">
            <UploadCloud className="h-10 w-10 text-[var(--accent)]" />
            <div className="mt-4 text-lg font-medium text-[var(--foreground)]">
              {file ? file.name : "Choose a PDF file"}
            </div>
            <div className="mt-2 text-sm text-[var(--muted)]">Drop your notes into the local knowledge base.</div>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>

          <button
            type="button"
            onClick={uploadDocument}
            disabled={!file || loading}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-contrast)] transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {loading ? "Indexing file" : "Upload and index"}
          </button>

          {message ? (
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
              {message}
            </div>
          ) : null}
        </div>

        <div className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <FileText className="h-4 w-4 text-[var(--accent)]" />
            What happens after upload
          </div>
          <div className="mt-4 space-y-3 text-sm leading-6 text-[var(--muted)]">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              The backend stores the PDF in a local uploads directory and records it in PostgreSQL.
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              Relevant chunks are kept in the vector store and injected into future answers.
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              Once the network returns, the assistant can still route long prompts to NVIDIA NIM.
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[30px] border border-[var(--border)] bg-[var(--surface-strong)] p-5 shadow-glass">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.28em] text-[var(--muted)]">Library</div>
            <h3 className="mt-2 font-display text-2xl font-semibold">Uploaded files</h3>
          </div>
          <div className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs uppercase tracking-[0.24em] text-[var(--muted)]">
            {refreshing ? "Refreshing" : `${documents.length} files`}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {documents.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-10 text-center text-sm text-[var(--muted)]">
              No PDFs have been uploaded yet. Add a paper, chapter, or note pack to start RAG.
            </div>
          ) : (
            documents.map((document) => (
              <div key={document.id} className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] px-4 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
                      <FileText className="h-4 w-4 text-[var(--accent)]" />
                      {document.file_name}
                    </div>
                    <div className="mt-2 text-xs text-[var(--muted)]">{document.file_path}</div>
                    <div className="mt-3 text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{new Date(document.created_at).toLocaleString()}</div>
                  </div>
                  <div className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--foreground)]">
                    {document.chunk_count} chunks
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
