"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { api } from "@/lib/axios";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  List as ListIcon,
  SquaresFour,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";

interface Attachment {
  id: string;
  filename: string;
  url: string;
  size: number | null;
  mimetype: string | null;
  createdAt: string;
}

type SortKey = "date-desc" | "date-asc" | "size-desc" | "size-asc";

const formatSize = (bytes: number) => {
  if (!bytes) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

const getIcon = (mimetype: string | null) => {
  if (!mimetype)
    return <FileIcon className="h-10 w-10 text-muted-foreground" />;
  if (mimetype.startsWith("image/"))
    return <ImageIcon className="h-10 w-10 text-blue-500" />;
  if (mimetype.includes("pdf") || mimetype.includes("document"))
    return <FileText className="h-10 w-10 text-red-500" />;
  return <FileIcon className="h-10 w-10 text-muted-foreground" />;
};

export default function FilesPage() {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [usedBytes, setUsedBytes] = useState(0);
  const [limitBytes, setLimitBytes] = useState(500 * 1024 * 1024);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortKey, setSortKey] = useState<SortKey>("date-desc");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchFiles();
  }, []);

  async function fetchFiles() {
    try {
      const res = await api.get("/files");
      setFiles(res.data.files);
      setUsedBytes(res.data.usedBytes);
      setLimitBytes(res.data.limitBytes);
      setSelected(new Set());
    } catch (err) {
      console.error(err);
    }
  }

  const sortedFiles = useMemo(() => {
    const list = [...files];
    switch (sortKey) {
      case "date-asc":
        return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      case "size-desc":
        return list.sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
      case "size-asc":
        return list.sort((a, b) => (a.size ?? 0) - (b.size ?? 0));
      default:
        return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
  }, [files, sortKey]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected((prev) =>
      prev.size === files.length ? new Set() : new Set(files.map((f) => f.id)),
    );
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("file", file);
      await api.post("/files/upload", formData);
      toast.success("Đã tải tệp lên thành công.");
      await fetchFiles();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Tải tệp thất bại.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteSelected = async () => {
    if (selected.size === 0) return;
    if (!confirm(`Xoá ${selected.size} tệp tin đã chọn?`)) return;
    try {
      setDeleting(true);
      await api.delete("/files", { data: { ids: Array.from(selected) } });
      toast.success("Đã xoá tệp tin.");
      await fetchFiles();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Xoá tệp thất bại.");
    } finally {
      setDeleting(false);
    }
  };

  const usagePercent = Math.min(
    100,
    Math.round((usedBytes / limitBytes) * 100),
  );
  const allSelected = files.length > 0 && selected.size === files.length;

  return (
    <div className="p-8 w-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Quản Lý Tệp Tin</h1>
          <div className="mt-3 w-72">
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full ${usagePercent >= 100 ? "bg-destructive" : "bg-primary"}`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Đã dùng {formatSize(usedBytes)} / {formatSize(limitBytes)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
              disabled={deleting}
            >
              <Trash className="h-4 w-4 mr-1" /> Xoá ({selected.size})
            </Button>
          )}
          <Select
            value={sortKey}
            onValueChange={(v) => setSortKey(v as SortKey)}
          >
            <SelectTrigger className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date-desc">Mới nhất</SelectItem>
              <SelectItem value="date-asc">Cũ nhất</SelectItem>
              <SelectItem value="size-desc">Dung lượng lớn nhất</SelectItem>
              <SelectItem value="size-asc">Dung lượng nhỏ nhất</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            size="icon"
            aria-label="Chế độ xem trước"
            onClick={() => setViewMode("grid")}
          >
            <SquaresFour className="h-5 w-5" />
          </Button>
          <Button
            variant={viewMode === "list" ? "secondary" : "ghost"}
            size="icon"
            aria-label="Chế độ danh sách"
            onClick={() => setViewMode("list")}
          >
            <ListIcon className="h-5 w-5" />
          </Button>
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <UploadSimple className="h-4 w-4 mr-1" />
            {uploading ? "Đang tải lên..." : "Tải tệp lên"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleUpload}
          />
        </div>
      </div>

      {sortedFiles.length === 0 && (
        <div className="py-12 text-center text-muted-foreground">
          Bạn chưa tải lên tệp tin nào.
        </div>
      )}

      {sortedFiles.length > 0 && viewMode === "grid" && (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {sortedFiles.map((file) => (
            <Card
              key={file.id}
              className="relative p-4 flex flex-col items-center text-center hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => window.open(file.url, "_blank")}
            >
              <div
                className="absolute top-2 left-2"
                onClick={(e) => e.stopPropagation()}
              >
                <Checkbox
                  checked={selected.has(file.id)}
                  onCheckedChange={() => toggleSelect(file.id)}
                  aria-label={`Chọn ${file.filename}`}
                />
              </div>
              <div className="mb-4 w-full flex justify-center">
                {file.mimetype?.startsWith("image/") ? (
                  <img
                    src={file.url}
                    alt={file.filename}
                    className="h-24 max-w-full object-contain rounded"
                  />
                ) : (
                  getIcon(file.mimetype)
                )}
              </div>
              <h3
                className="font-semibold text-sm truncate w-full mb-1"
                title={file.filename}
              >
                {file.filename}
              </h3>
              <p className="text-xs text-muted-foreground">
                {formatSize(file.size ?? 0)} ·{" "}
                {new Date(file.createdAt).toLocaleDateString("vi-VN")}
              </p>
            </Card>
          ))}
        </div>
      )}

      {sortedFiles.length > 0 && viewMode === "list" && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={toggleSelectAll}
                  aria-label="Chọn tất cả"
                />
              </TableHead>
              <TableHead>Tên tệp</TableHead>
              <TableHead>Dung lượng</TableHead>
              <TableHead>Ngày tải lên</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedFiles.map((file) => (
              <TableRow
                key={file.id}
                className="cursor-pointer"
                onClick={() => window.open(file.url, "_blank")}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selected.has(file.id)}
                    onCheckedChange={() => toggleSelect(file.id)}
                    aria-label={`Chọn ${file.filename}`}
                  />
                </TableCell>
                <TableCell className="font-medium">{file.filename}</TableCell>
                <TableCell>{formatSize(file.size ?? 0)}</TableCell>
                <TableCell>
                  {new Date(file.createdAt).toLocaleString("vi-VN")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
