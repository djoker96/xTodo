"use client";

import React from "react";
import DocViewer, { DocViewerRenderers } from "@cyntler/react-doc-viewer";
import "@cyntler/react-doc-viewer/dist/index.css";
import { Button } from "@/components/ui/button";
import { Download, File as FileIcon, X } from "@phosphor-icons/react";

interface FilePreviewModalProps {
  url: string;
  filename: string;
  onClose: () => void;
}

export default function FilePreviewModal({
  url,
  filename,
  onClose,
}: FilePreviewModalProps) {
  const isImage = /\.(jpeg|jpg|gif|png|webp)$/i.test(filename);
  const isVideo = /\.(mp4|webm|ogg)$/i.test(filename);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in-0 zoom-in-95">
      <div className="bg-popover w-full max-w-5xl h-[85vh] rounded-xl shadow-2xl flex flex-col overflow-hidden border border-border">
        {/* Header */}
        <div className="h-14 bg-muted/30 border-b flex items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <FileIcon className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-bold text-foreground truncate max-w-lg">
              {filename}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={url}
              download
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 rounded-md px-3 text-xs"
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </a>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto bg-muted/10 flex items-center justify-center relative p-4">
          {isImage ? (
            <img
              src={url}
              alt={filename}
              className="max-w-full max-h-full object-contain rounded border border-border shadow-sm bg-background"
            />
          ) : isVideo ? (
            <video
              src={url}
              controls
              className="max-w-full max-h-full rounded border border-border shadow-sm"
            />
          ) : (
            <div className="w-full h-full bg-background rounded border border-border overflow-hidden">
              <DocViewer
                documents={[{ uri: url, fileName: filename }]}
                pluginRenderers={DocViewerRenderers}
                style={{ width: "100%", height: "100%" }}
                config={{
                  header: {
                    disableHeader: true,
                    disableFileName: true,
                    retainURLParams: false,
                  },
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
