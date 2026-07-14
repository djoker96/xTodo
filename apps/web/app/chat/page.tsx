"use client";

import { useState, useEffect, useRef } from "react";
import { api, getBaseUrl, getSocketUrl } from "@/lib/axios";
import { useAuthStore } from "@/lib/auth-store";
import { io, Socket } from "socket.io-client";
import FilePreviewModal from "@/components/FilePreviewModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  MagnifyingGlass as Search,
  Paperclip,
  Image as ImageIcon,
  PaperPlaneRight as Send,
  PushPin as Pin,
  Trash as Trash2,
  ChatTeardropText as MessageSquare,
  Hash,
  Plus,
  X,
  Gear as Settings,
  ChatCircle as MessageCircle,
  Quotes as Quote,
  Smiley as SmilePlus,
  Alarm,
} from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import dynamic from "next/dynamic";
import ReminderDialog from "@/components/reminders/ReminderDialog";
import { toast } from "sonner";
import { showAppDialog } from "@/components/app-dialog";
const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });
const CHAT_FILE_LIMIT_BYTES = 10 * 1024 * 1024;
const CHAT_IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp"];

const formatFileSize = (bytes?: number) => {
  if (typeof bytes !== "number") return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const fileExtension = (name: string) =>
  name.split(".").pop()?.toUpperCase() || "FILE";

const isImageAttachment = (name: string, mimeType?: string) => {
  const extension = name.split(".").pop()?.toLowerCase() || "";
  return (
    CHAT_IMAGE_EXTENSIONS.includes(extension) &&
    (!mimeType || mimeType.startsWith("image/"))
  );
};

export default function ChatPage() {
  const { user } = useAuthStore();
  const [selectedWorkspace, setSelectedWorkspace] = useState<any>(null);
  const [threads, setThreads] = useState<any[]>([]);
  const [selectedThread, setSelectedThread] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [readReceipts, setReadReceipts] = useState<{
    [messageId: string]: any[];
  }>({});
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(false);
  const [frequentEmojis, setFrequentEmojis] = useState(["👍", "❤️", "😂"]);
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState<
    string | null
  >(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);

  // Advanced features states
  const [users, setUsers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  // Attachment staged locally; uploaded and sent together with the message
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(
    null,
  );
  const [pendingFileKind, setPendingFileKind] = useState<"file" | "image">(
    "file",
  );
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const [mentionDropdownLeft, setMentionDropdownLeft] = useState(0);

  // Typing and reactions
  const [typingUsers, setTypingUsers] = useState<{ [userId: string]: boolean }>(
    {},
  );
  const typingTimeoutRef = useRef<any>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const messageInputRef = useRef<HTMLInputElement>(null);
  const readReceiptsEnabledRef = useRef(false);

  // Workspace Settings
  const [showWorkspaceSettings, setShowWorkspaceSettings] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");

  const [showCreateThread, setShowCreateThread] = useState(false);
  const [newThreadTitle, setNewThreadTitle] = useState("");
  const [newThreadIcon, setNewThreadIcon] = useState("#");
  const [newThreadMembers, setNewThreadMembers] = useState<string[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Thread Settings
  const [showThreadSettings, setShowThreadSettings] = useState(false);
  const [editThreadTitle, setEditThreadTitle] = useState("");
  const [editThreadIcon, setEditThreadIcon] = useState("#");

  // Reply and Thread states
  const [activeThreadMessage, setActiveThreadMessage] = useState<any>(null);
  const [threadReplies, setThreadReplies] = useState<any[]>([]);
  const [replyingToMessage, setReplyingToMessage] = useState<any>(null);
  const [reminderMessage, setReminderMessage] = useState<any>(null); // tin nhắn đang tạo nhắc hẹn
  const [threadMessageInput, setThreadMessageInput] = useState("");
  // Mirror of activeThreadMessage.id so the socket 'newMessage' handler (registered
  // once per thread) reads the current open reply-panel without a stale closure.
  const activeThreadMessageIdRef = useRef<string | null>(null);
  // Deep-link /chat?thread=<id>&msg=<id> (thông báo nhắc hẹn & tìm kiếm) — tiêu thụ đúng 1 lần
  const deepLinkThreadConsumed = useRef(false);
  const deepLinkMsgConsumed = useRef(false);

  const pinnedMessages = messages.filter((m) => m.isPinned && !m.deletedAt);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberEmail || !selectedWorkspace) return;
    try {
      await api.post(`/chat/workspaces/${selectedWorkspace.id}/members`, {
        email: newMemberEmail,
      });
      setNewMemberEmail("");
      showAppDialog({
        title: "Thêm thành viên thành công",
        description: "Thành viên mới đã được thêm vào không gian làm việc.",
        ctaLabel: "Hoàn tất",
      });
      fetchWorkspaces();
    } catch (e: any) {
      showAppDialog({
        title: "Không thể thêm thành viên",
        description:
          e.response?.data?.message || e.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!selectedWorkspace) return;
    if (
      confirm(
        "Bạn có chắc chắn muốn xóa không gian làm việc này? Hành động này không thể hoàn tác.",
      )
    ) {
      try {
        await api.delete(`/chat/workspaces/${selectedWorkspace.id}`);
        setSelectedWorkspace(null);
        setShowWorkspaceSettings(false);
        fetchWorkspaces();
      } catch (e: any) {
        showAppDialog({
          title: "Không thể xoá không gian làm việc",
          description:
            e.response?.data?.message || e.message || "Vui lòng thử lại.",
          ctaLabel: "Đóng",
        });
      }
    }
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThreadTitle.trim() || !selectedWorkspace) return;
    try {
      const res = await api.post(
        `/chat/workspaces/${selectedWorkspace.id}/threads`,
        {
          title: newThreadTitle.trim(),
          icon: newThreadIcon,
          memberIds: newThreadMembers,
        },
      );
      setThreads([...threads, res.data]);
      setNewThreadTitle("");
      setNewThreadIcon("#");
      setNewThreadMembers([]);
      setShowCreateThread(false);
      setSelectedThread(res.data);
    } catch (e: any) {
      showAppDialog({
        title: "Không thể tạo luồng",
        description:
          e.response?.data?.message || e.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    }
  };

  const handleUpdateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !editThreadTitle.trim()) return;
    try {
      await api.put(`/chat/threads/${selectedThread.id}`, {
        title: editThreadTitle.trim(),
        icon: editThreadIcon,
      });
      fetchThreads();
      setSelectedThread({
        ...selectedThread,
        title: editThreadTitle.trim(),
        icon: editThreadIcon,
      });
      showAppDialog({
        title: "Cập nhật luồng thành công",
        description: "Tên và biểu tượng của luồng đã được lưu.",
        ctaLabel: "Hoàn tất",
      });
    } catch (e: any) {
      showAppDialog({
        title: "Không thể cập nhật luồng",
        description:
          e.response?.data?.message || e.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    }
  };

  const handleAddThreadMember = async (userId: string) => {
    if (!selectedThread) return;
    try {
      await api.post(`/chat/threads/${selectedThread.id}/members`, { userId });
      fetchThreads();
      // We don't have full thread members state easily updatable here,
      // but fetchThreads will refresh the list, we can just re-select it later or let fetchThreads update the UI.
    } catch (e: any) {
      showAppDialog({
        title: "Không thể thêm thành viên vào luồng",
        description:
          e.response?.data?.message || e.message || "Vui lòng thử lại.",
        ctaLabel: "Đóng",
      });
    }
  };

  const handleRemoveThreadMember = async (userId: string) => {
    if (!selectedThread) return;
    if (confirm("Xóa người này khỏi luồng?")) {
      try {
        await api.delete(
          `/chat/threads/${selectedThread.id}/members/${userId}`,
        );
        fetchThreads();
      } catch (e: any) {
        showAppDialog({
          title: "Không thể xoá thành viên",
          description:
            e.response?.data?.message || e.message || "Vui lòng thử lại.",
          ctaLabel: "Đóng",
        });
      }
    }
  };

  const handleDeleteThread = async () => {
    if (!selectedThread) return;
    if (confirm("Bạn có chắc chắn muốn xóa luồng này vĩnh viễn?")) {
      try {
        await api.delete(`/chat/threads/${selectedThread.id}`);
        setShowThreadSettings(false);
        setSelectedThread(null);
        fetchThreads();
      } catch (e: any) {
        showAppDialog({
          title: "Không thể xoá luồng",
          description:
            e.response?.data?.message || e.message || "Vui lòng thử lại.",
          ctaLabel: "Đóng",
        });
      }
    }
  };

  useEffect(() => {
    const newSocket = io(getSocketUrl(), {
      withCredentials: true,
    });
    setSocket(newSocket);
    return () => {
      newSocket.close();
    };
  }, []);

  useEffect(() => {
    fetchWorkspaces();
    fetchAllUsers();
    fetchChatPreferences();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    readReceiptsEnabledRef.current = readReceiptsEnabled;
    if (!readReceiptsEnabled) setReadReceipts({});
  }, [readReceiptsEnabled]);

  useEffect(() => {
    if (!socket || !user) return;
    const handleThreadCreated = () => fetchThreads();
    const handleFrequentEmojisUpdated = (emojis: string[]) =>
      setFrequentEmojis(emojis);
    const handleThreadAccessRevoked = ({ threadId }: { threadId: string }) => {
      setThreads((currentThreads) =>
        currentThreads.filter((thread) => thread.id !== threadId),
      );
      if (selectedThread?.id === threadId) {
        setSelectedThread(null);
        setMessages([]);
        setTypingUsers({});
        setReadReceipts({});
        setActiveThreadMessage(null);
        setReplyingToMessage(null);
        setShowThreadSettings(false);
      }
      fetchThreads();
    };
    socket.on("threadCreated", handleThreadCreated);
    socket.on("frequentEmojisUpdated", handleFrequentEmojisUpdated);
    socket.on("threadAccessRevoked", handleThreadAccessRevoked);
    return () => {
      socket.off("threadCreated", handleThreadCreated);
      socket.off("frequentEmojisUpdated", handleFrequentEmojisUpdated);
      socket.off("threadAccessRevoked", handleThreadAccessRevoked);
    };
  }, [socket, user, selectedThread]);

  useEffect(() => {
    if (selectedWorkspace) {
      fetchThreads();
      setSearchResults([]);
    }
  }, [selectedWorkspace]);

  useEffect(() => {
    if (selectedThread && socket) {
      fetchMessages(selectedThread.id);
      setTypingUsers({}); // clear stale "typing" indicators from the previous thread
      socket.emit("joinThread", { threadId: selectedThread.id });

      const handleNewMessage = (msg: any) => {
        if (msg.threadId === selectedThread.id) {
          if (msg.parentId) {
            // Only append to the reply panel if it belongs to the message currently open
            if (msg.parentId === activeThreadMessageIdRef.current) {
              setThreadReplies((prev) => {
                if (prev.some((m) => m.id === msg.id)) return prev;
                return [...prev, msg];
              });
            }
          } else {
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [...prev, msg];
            });
          }
        }
      };

      const handleMessageUpdated = (data: any) => {
        if (data.replyAdded) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === data.id
                ? { ...m, replyCount: (m.replyCount || 0) + 1 }
                : m,
            ),
          );
        }
      };

      const handleMessageDeleted = (deletedMsg: any) => {
        if (deletedMsg.threadId === selectedThread.id) {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === deletedMsg.id
                ? {
                    ...msg,
                    deletedAt: deletedMsg.deletedAt,
                    contentText: "Tin nhắn đã bị thu hồi.",
                    contentJson: null,
                    fileUrl: null,
                  }
                : msg,
            ),
          );
          setThreadReplies((prev) =>
            prev.map((msg) =>
              msg.id === deletedMsg.id
                ? {
                    ...msg,
                    deletedAt: deletedMsg.deletedAt,
                    contentText: "Tin nhắn đã bị thu hồi.",
                    contentJson: null,
                    fileUrl: null,
                  }
                : msg,
            ),
          );
        }
      };

      const handleThreadDeleted = (deletedThread: any) => {
        if (deletedThread.id === selectedThread.id) {
          setSelectedThread(null);
          setMessages([]);
        }
        setThreads((prev) => prev.filter((t) => t.id !== deletedThread.id));
      };

      const handleMessageReacted = (reactedMsg: any) => {
        if (reactedMsg.threadId === selectedThread.id) {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === reactedMsg.id ? reactedMsg : msg)),
          );
        }
      };

      const handleUserTyping = (data: {
        userId: string;
        isTyping: boolean;
      }) => {
        setTypingUsers((prev) => ({ ...prev, [data.userId]: data.isTyping }));
      };

      const handleThreadRead = (data: {
        threadId: string;
        userId: string;
        messageId: string;
      }) => {
        if (
          data.threadId === selectedThread.id &&
          readReceiptsEnabledRef.current
        ) {
          // Update the read receipts
          // We need user details, but we only have userId. So we find the user in `selectedThread.members`.
          const member = selectedThread.members?.find(
            (m: any) => m.userId === data.userId,
          );
          if (member) {
            setReadReceipts((prev) => {
              const newReceipts = { ...prev };
              // Remove user from previous message read receipt
              for (const mId in newReceipts) {
                newReceipts[mId] = newReceipts[mId].filter(
                  (u: any) => u.userId !== data.userId,
                );
              }
              // Add to new message
              if (!newReceipts[data.messageId])
                newReceipts[data.messageId] = [];
              newReceipts[data.messageId].push({
                userId: data.userId,
                user: member.user,
              });
              return newReceipts;
            });
          }
        }
      };

      const handleReadReceiptVisibilityChanged = (data: {
        userId: string;
        enabled: boolean;
      }) => {
        if (data.userId === user?.id) {
          setReadReceiptsEnabled(data.enabled);
          return;
        }
        if (data.enabled) return;
        setReadReceipts((prev) => {
          const next: { [messageId: string]: any[] } = {};
          for (const [messageId, receipts] of Object.entries(prev)) {
            const visible = receipts.filter(
              (receipt: any) => receipt.userId !== data.userId,
            );
            if (visible.length > 0) next[messageId] = visible;
          }
          return next;
        });
      };

      socket.on("newMessage", handleNewMessage);
      socket.on("messageUpdated", handleMessageUpdated);
      socket.on("messagePinned", (msg: any) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id ? { ...m, isPinned: msg.isPinned } : m,
          ),
        );
      });
      socket.on("messageDeleted", handleMessageDeleted);
      socket.on("threadDeleted", handleThreadDeleted);
      socket.on("messageReacted", handleMessageReacted);
      socket.on("userTyping", handleUserTyping);
      socket.on("threadRead", handleThreadRead);
      socket.on(
        "readReceiptVisibilityChanged",
        handleReadReceiptVisibilityChanged,
      );

      return () => {
        socket.emit("leaveThread", { threadId: selectedThread.id });
        socket.off("newMessage", handleNewMessage);
        socket.off("messageUpdated", handleMessageUpdated);
        socket.off("messagePinned");
        socket.off("messageDeleted", handleMessageDeleted);
        socket.off("threadDeleted", handleThreadDeleted);
        socket.off("messageReacted", handleMessageReacted);
        socket.off("userTyping", handleUserTyping);
        socket.off("threadRead", handleThreadRead);
        socket.off(
          "readReceiptVisibilityChanged",
          handleReadReceiptVisibilityChanged,
        );
      };
    }
  }, [selectedThread, socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Deep-link ?thread=<id> — chọn luồng từ URL, chỉ 1 lần để không kéo người dùng quay lại khi threads refresh
  useEffect(() => {
    if (deepLinkThreadConsumed.current || threads.length === 0) return;
    const threadId = new URLSearchParams(window.location.search).get("thread");
    if (!threadId) {
      deepLinkThreadConsumed.current = true;
      return;
    }
    const t = threads.find((x: any) => x.id === threadId);
    if (t) {
      deepLinkThreadConsumed.current = true;
      setSelectedThread(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads]);

  // Deep-link &msg=<id> — cuộn tới tin nhắn, defer bằng rAF để thắng effect auto-scroll xuống cuối
  useEffect(() => {
    if (deepLinkMsgConsumed.current) return;
    const msgId = new URLSearchParams(window.location.search).get("msg");
    if (!msgId) {
      deepLinkMsgConsumed.current = true;
      return;
    }
    if (messages.some((m: any) => m.id === msgId)) {
      deepLinkMsgConsumed.current = true;
      requestAnimationFrame(() => {
        document
          .getElementById(`msg-${msgId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  }, [messages]);

  // Load / reset the reply panel when the open parent message changes
  useEffect(() => {
    activeThreadMessageIdRef.current = activeThreadMessage?.id ?? null;
    if (activeThreadMessage) {
      fetchReplies(activeThreadMessage.id);
    } else {
      setThreadReplies([]);
    }
  }, [activeThreadMessage]);

  async function fetchWorkspaces() {
    try {
      const res = await api.get("/chat/workspaces");
      if (res.data.length > 0) {
        setSelectedWorkspace(res.data[0]);
      } else {
        // Silently create a global workspace if none exists to satisfy the backend
        await api.post("/chat/workspaces", { name: "Global Workspace" });
        const newRes = await api.get("/chat/workspaces");
        if (newRes.data.length > 0) {
          setSelectedWorkspace(newRes.data[0]);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchAllUsers() {
    try {
      const res = await api.get("/users/directory");
      setUsers(res.data);
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchChatPreferences() {
    try {
      const res = await api.get("/chat/preferences");
      const enabled = res.data.readReceiptsEnabled ?? true;
      readReceiptsEnabledRef.current = enabled;
      setReadReceiptsEnabled(enabled);
      setFrequentEmojis(res.data.frequentEmojis || ["👍", "❤️", "😂"]);
      if (enabled) fetchThreads();
    } catch (e) {
      console.error(e);
    }
  }

  // Threads are listed by thread membership across ALL workspaces: workspaces
  // are auto-created per user, so a per-workspace listing hides threads the
  // user was added to inside another user's workspace.
  async function fetchThreads() {
    try {
      const res = await api.get("/chat/threads");
      setThreads(res.data);
      // Preserve the user's current selection (refresh its data); only auto-select
      // the first thread when nothing is selected or the selection disappeared.
      setSelectedThread((prev: any) => {
        if (res.data.length === 0) return null;
        if (!prev) return res.data[0];
        return res.data.find((t: any) => t.id === prev.id) || res.data[0];
      });
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchMessages(threadId: string) {
    try {
      const res = await api.get(`/chat/threads/${threadId}/messages`);
      setMessages(res.data);
      if (res.data.length > 0 && socket && user) {
        const lastMsg = res.data[res.data.length - 1];
        socket.emit("markThreadRead", { threadId, messageId: lastMsg.id });
      }

      // Initialize read receipts from selectedThread.members
      if (
        readReceiptsEnabledRef.current &&
        selectedThread &&
        selectedThread.members
      ) {
        const receipts: { [mId: string]: any[] } = {};
        selectedThread.members.forEach((m: any) => {
          if (m.lastReadMessageId && m.userId !== user?.id) {
            // Don't show own avatar
            if (!receipts[m.lastReadMessageId])
              receipts[m.lastReadMessageId] = [];
            receipts[m.lastReadMessageId].push(m);
          }
        });
        setReadReceipts(receipts);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function fetchReplies(messageId: string) {
    try {
      const res = await api.get(`/chat/messages/${messageId}/replies`);
      setThreadReplies(res.data);
    } catch (e) {
      console.error(e);
    }
  }

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || !selectedWorkspace) return;
    try {
      const res = await api.get(
        `/chat/workspaces/${selectedWorkspace.id}/search?q=${encodeURIComponent(searchQuery)}`,
      );
      setSearchResults(res.data);
    } catch {}
  };

  const togglePinThread = async (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.put(`/chat/threads/${threadId}/pin`);
      fetchThreads();
    } catch {}
  };

  // Pin over socket so every member's pinned bar updates live ('messagePinned')
  const togglePinMessage = (msg: any) => {
    if (!selectedThread || !socket) return;
    socket.emit("pinMessage", { messageId: msg.id, isPinned: !msg.isPinned });
  };

  const scrollToMessage = (messageId: string) => {
    document
      .getElementById(`msg-${messageId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const deleteMessage = (messageId: string) => {
    if (confirm("Bạn có chắc chắn muốn xóa tin nhắn này không?")) {
      socket?.emit("deleteMessage", { messageId });
    }
  };

  const reactToMessage = (messageId: string, emoji: string) => {
    socket?.emit("toggleReaction", { messageId, emoji });
  };

  const deleteThread = (threadId: string) => {
    if (confirm("Bạn có chắc chắn muốn xóa toàn bộ luồng này không?")) {
      socket?.emit("deleteThread", { threadId });
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setMessageInput(val);

    // Typing indicator
    if (socket && user && selectedThread) {
      if (!typingTimeoutRef.current) {
        socket.emit("typingStarted", { threadId: selectedThread.id });
      } else {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("typingStopped", { threadId: selectedThread.id });
        typingTimeoutRef.current = null;
      }, 2000);
    }

    const caretPosition = e.target.selectionStart ?? val.length;
    const valueBeforeCaret = val.slice(0, caretPosition);
    const mentionMatch = valueBeforeCaret.match(/(?:^|\s)@([^\s@]*)$/);
    if (mentionMatch) {
      const styles = window.getComputedStyle(e.target);
      const context = document.createElement("canvas").getContext("2d");
      if (context) {
        context.font = styles.font;
        const atIndex = valueBeforeCaret.lastIndexOf("@");
        const textWidth = context.measureText(
          valueBeforeCaret.slice(0, atIndex),
        ).width;
        const inputPaddingLeft = Number.parseFloat(styles.paddingLeft) || 0;
        const left = inputPaddingLeft + textWidth - e.target.scrollLeft;
        setMentionDropdownLeft(
          Math.max(0, Math.min(left, e.target.clientWidth - 256)),
        );
      }
      setShowMentionDropdown(true);
      setMentionFilter(mentionMatch[1].toLowerCase());
    } else {
      setShowMentionDropdown(false);
    }
  };

  const selectMention = (u: any) => {
    const words = messageInput.split(" ");
    words.pop();
    setMessageInput([...words, `@${u.fullName} `].join(" "));
    setShowMentionDropdown(false);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      (!messageInput.trim() && !pendingFile) ||
      !selectedThread ||
      !socket ||
      !user
    )
      return;

    let fileUrl: string | null = null;
    let uploadedAttachment: any = null;
    if (pendingFile) {
      const formData = new FormData();
      formData.append("file", pendingFile);
      formData.append("kind", pendingFileKind);
      try {
        const res = await api.post("/files/chat-upload", formData);
        fileUrl = res.data.url;
        uploadedAttachment = res.data.attachment;
      } catch (error: any) {
        console.error("File upload failed", error);
        showAppDialog({
          title: "Không thể tải tệp",
          description:
            error.response?.data?.message ||
            error.message ||
            "Vui lòng kiểm tra tệp và thử lại.",
          ctaLabel: "Đóng",
        });
        return; // keep the staged file and message so the user can retry
      }
    }

    const text = messageInput.trim();
    const mentionIds: string[] = [];
    users.forEach((u) => {
      if (text.includes(`@${u.fullName}`)) mentionIds.push(u.id);
    });

    socket.emit("sendMessage", {
      threadId: selectedThread.id,
      contentJson: fileUrl
        ? {
            text,
            fileUrl,
            fileName: uploadedAttachment?.filename || pendingFile?.name,
            fileSize: uploadedAttachment?.size ?? pendingFile?.size,
            mimeType: uploadedAttachment?.mimetype || pendingFile?.type,
          }
        : { text },
      contentText: text || `[Tệp] ${pendingFile?.name}`,
      mentions: mentionIds,
      quotedMessageId: replyingToMessage?.id,
    });

    setReplyingToMessage(null);
    clearPendingFile();

    // Stop typing when message is sent
    socket.emit("typingStopped", { threadId: selectedThread.id });
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    setMessageInput("");
  };

  // Selecting a file only stages it; it is uploaded and sent with the message
  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "file" | "image",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > CHAT_FILE_LIMIT_BYTES) {
      toast.error("Tệp chat không được vượt quá 10 MB.");
      e.target.value = "";
      return;
    }
    if (kind === "image" && !isImageAttachment(file.name, file.type)) {
      toast.error("Ảnh phải có định dạng PNG, JPG, JPEG, GIF hoặc WEBP.");
      e.target.value = "";
      return;
    }
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(file);
    setPendingFileKind(kind);
    setPendingPreviewUrl(
      isImageAttachment(file.name, file.type)
        ? URL.createObjectURL(file)
        : null,
    );
    e.target.value = "";
  };

  const clearPendingFile = () => {
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(null);
    setPendingPreviewUrl(null);
    setPendingFileKind("file");
  };

  const insertEmojiInComposer = (emoji: string) => {
    const input = messageInputRef.current;
    const start = input?.selectionStart ?? messageInput.length;
    const end = input?.selectionEnd ?? start;
    setMessageInput(
      `${messageInput.slice(0, start)}${emoji}${messageInput.slice(end)}`,
    );
    setComposerEmojiOpen(false);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const getMessageAttachment = (msg: any) => {
    const fileUrl = msg.contentJson?.fileUrl;
    if (!fileUrl) return null;
    const fallbackName = decodeURIComponent(fileUrl.split("/").pop() || "file");
    return {
      url: `${getBaseUrl()}${fileUrl}`,
      name: msg.contentJson.fileName || fallbackName,
      size:
        typeof msg.contentJson.fileSize === "number"
          ? msg.contentJson.fileSize
          : undefined,
      mimeType: msg.contentJson.mimeType || undefined,
    };
  };

  const sendThreadMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !threadMessageInput.trim() ||
      !selectedThread ||
      !socket ||
      !user ||
      !activeThreadMessage
    )
      return;

    socket.emit("sendMessage", {
      threadId: selectedThread.id,
      contentJson: { text: threadMessageInput },
      contentText: threadMessageInput,
      parentId: activeThreadMessage.id,
    });
    setThreadMessageInput("");
  };

  const renderContentWithMentions = (text: string) => {
    if (!text) return null;
    let regex = /(@\S+)/g;
    if (users && users.length > 0) {
      const sortedNames = [...users]
        .map((u) => u.fullName)
        .sort((a, b) => b.length - a.length);
      const escapedNames = sortedNames.map((name) =>
        name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      );
      regex = new RegExp(`(@(?:${escapedNames.join("|")}))`, "g");
    }

    const parts = text.split(regex);
    return parts.map((part, i) => {
      if (part.startsWith("@")) {
        return (
          <span key={i} className="font-bold">
            {part}
          </span>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  const renderQuickReactions = (msg: any) => (
    <>
      {frequentEmojis.map((emoji) => (
        <Tooltip key={emoji}>
          <TooltipTrigger
            aria-label={`Thả cảm xúc ${emoji}`}
            onClick={() => reactToMessage(msg.id, emoji)}
            className="p-1.5 hover:bg-muted rounded text-sm"
          >
            {emoji}
          </TooltipTrigger>
          <TooltipContent>Thả cảm xúc {emoji}</TooltipContent>
        </Tooltip>
      ))}
      <Popover
        open={reactionPickerMessageId === msg.id}
        onOpenChange={(open) =>
          setReactionPickerMessageId(open ? msg.id : null)
        }
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                aria-label="Chọn emoji khác"
                className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
              >
                <SmilePlus className="w-4 h-4" />
              </PopoverTrigger>
            }
          />
          <TooltipContent>Bảng chọn emoji</TooltipContent>
        </Tooltip>
        <PopoverContent side="top" className="w-auto p-0 z-[100]">
          <EmojiPicker
            onEmojiClick={(emojiData) => {
              reactToMessage(msg.id, emojiData.emoji);
              setReactionPickerMessageId(null);
            }}
          />
        </PopoverContent>
      </Popover>
    </>
  );

  return (
    <div className="flex h-full border-t relative overflow-hidden bg-background">
      {/* Sidebar Threads & Search */}
      <div className="w-72 bg-muted/20 border-r flex flex-col">
        <div className="p-4 border-b space-y-4">
          <div className="flex justify-between items-center">
            <div className="font-bold text-foreground text-lg tracking-tight flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-primary" /> Chat
            </div>
          </div>
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm tin nhắn..."
              className="pl-9 h-9 bg-muted/50"
            />
          </form>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-4">
          {searchResults.length > 0 && (
            <div className="mb-4">
              <div className="text-xs font-semibold text-muted-foreground mb-2 px-2 uppercase flex justify-between tracking-wider">
                Kết quả tìm kiếm
                <button
                  onClick={() => setSearchResults([])}
                  className="text-destructive hover:underline"
                >
                  Xóa
                </button>
              </div>
              <div className="space-y-1">
                {searchResults.map((msg) => (
                  <Card
                    key={msg.id}
                    className="p-3 bg-muted/30 border-none shadow-none hover:bg-muted/50 cursor-pointer"
                  >
                    <div className="font-medium text-primary text-sm">
                      {msg.user.fullName}
                    </div>
                    <div className="text-muted-foreground text-xs truncate mt-1">
                      {msg.contentText}
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-3 px-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Luồng tin nhắn
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="h-6 px-2 text-xs flex gap-1 items-center bg-[#e5e5e5] rounded-[10px] text-[#737373] hover:bg-[#e5e5e5] hover:text-[#737373] cursor-pointer"
                title="Tạo luồng mới"
                onClick={() => {
                  setNewThreadTitle("");
                  setNewThreadIcon("#");
                  setNewThreadMembers([]);
                  setShowCreateThread(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo mới</span>
              </Button>
            </div>

            <Dialog open={showCreateThread} onOpenChange={setShowCreateThread}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Tạo luồng tin nhắn mới</DialogTitle>
                </DialogHeader>
                <form
                  className="space-y-4 py-4"
                  onSubmit={(e) => e.preventDefault()}
                >
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Tên luồng</label>
                    <div className="flex gap-2 relative">
                      <Button
                        type="button"
                        variant="outline"
                        className="px-3"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                      >
                        {newThreadIcon}
                      </Button>
                      <Input
                        autoFocus
                        placeholder="Nhập tên luồng..."
                        value={newThreadTitle}
                        onChange={(e) => setNewThreadTitle(e.target.value)}
                        className="flex-1"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (newThreadTitle.trim()) handleCreateThread(e);
                          }
                        }}
                      />
                      {showEmojiPicker && (
                        <div className="absolute top-12 left-0 z-50 shadow-xl border rounded-lg bg-background">
                          <EmojiPicker
                            onEmojiClick={(emojiData) => {
                              setNewThreadIcon(emojiData.emoji);
                              setShowEmojiPicker(false);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Thành viên tham gia
                    </label>
                    <div className="max-h-48 overflow-y-auto space-y-2 border rounded-md p-2">
                      {users
                        .filter(
                          (u: any) => u.id !== user?.id && !u.isSuperAdmin,
                        )
                        .map((u: any) => (
                          <div
                            key={u.id}
                            className="flex items-center space-x-2 p-1 hover:bg-muted/50 rounded"
                          >
                            <Checkbox
                              id={`member-${u.id}`}
                              checked={newThreadMembers.includes(u.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setNewThreadMembers([
                                    ...newThreadMembers,
                                    u.id,
                                  ]);
                                } else {
                                  setNewThreadMembers(
                                    newThreadMembers.filter(
                                      (id) => id !== u.id,
                                    ),
                                  );
                                }
                              }}
                            />
                            <label
                              htmlFor={`member-${u.id}`}
                              className="text-sm cursor-pointer flex-1 flex items-center gap-2"
                            >
                              <Avatar className="h-6 w-6">
                                <AvatarImage
                                  src={u.avatarUrl || ""}
                                  alt={u.fullName}
                                />
                                <AvatarFallback className="text-xs">
                                  {u.fullName?.charAt(0) || u.email?.charAt(0)}
                                </AvatarFallback>
                              </Avatar>
                              {u.fullName || u.email}
                            </label>
                          </div>
                        ))}
                      {(!users || users.length <= 1) && (
                        <div className="text-sm text-muted-foreground p-2 text-center">
                          Không có người dùng nào khác trong hệ thống.
                        </div>
                      )}
                    </div>
                  </div>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowCreateThread(false)}
                    >
                      Huỷ
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCreateThread}
                      disabled={!newThreadTitle.trim()}
                    >
                      Tạo luồng
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <div className="space-y-1">
              {threads.map((thread) => (
                <div
                  key={thread.id}
                  className={`w-full px-3 py-2 rounded-[10px] flex justify-between items-center transition-colors cursor-pointer group 
                    ${selectedThread?.id === thread.id ? "bg-[#e5e5e5] text-[#737373]" : "text-foreground hover:bg-muted"}`}
                  onClick={() => setSelectedThread(thread)}
                >
                  <span className="text-sm truncate flex items-center gap-2">
                    {thread.icon && thread.icon !== "#" ? (
                      <span className="w-4 h-4 flex items-center justify-center text-sm">
                        {thread.icon}
                      </span>
                    ) : (
                      <Hash className="w-4 h-4 opacity-50" />
                    )}
                    {thread.title}
                  </span>
                  <div className="flex gap-1">
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            aria-label="Ghim luồng này"
                            onClick={(e) => togglePinThread(thread.id, e)}
                            className={`p-1 rounded hover:bg-background/80 transition-opacity ${thread.isPinned ? "text-yellow-500 opacity-100" : "text-muted-foreground opacity-0 group-hover:opacity-100"}`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        }
                      />
                      <TooltipContent>Ghim luồng này</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            aria-label="Xoá luồng này"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteThread(thread.id);
                            }}
                            className="p-1 rounded hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-opacity opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        }
                      />
                      <TooltipContent>Xoá luồng này</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-muted/20">
        <div className="h-14 border-b px-6 flex items-center justify-between bg-muted/20 z-10">
          <h2 className="font-bold text-foreground text-lg flex items-center gap-2">
            {selectedThread ? (
              <>
                <Hash className="w-5 h-5 text-muted-foreground" />
                {selectedThread.title}
              </>
            ) : (
              "Chọn một luồng"
            )}
            {selectedThread?.isPinned && (
              <span className="text-xs font-semibold bg-yellow-500/20 text-yellow-700 dark:text-yellow-500 px-2.5 py-0.5 rounded-full ml-2">
                Đã ghim
              </span>
            )}
          </h2>
          {selectedThread && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditThreadTitle(selectedThread.title);
                setEditThreadIcon(selectedThread.icon || "#");
                setShowThreadSettings(true);
              }}
            >
              <Settings className="w-4 h-4 mr-2" /> Cài đặt
            </Button>
          )}
        </div>

        {/* Pinned messages bar (Zalo-style): pinned messages stay on top, click to jump */}
        {selectedThread && pinnedMessages.length > 0 && (
          <div className="border-b bg-yellow-500/10 px-6 py-2 space-y-1 z-10 max-h-32 overflow-y-auto">
            {pinnedMessages.map((pm) => (
              <div key={pm.id} className="flex items-center gap-2 text-sm">
                <Pin className="w-4 h-4 text-yellow-600 dark:text-yellow-500 shrink-0" />
                <button
                  type="button"
                  onClick={() => scrollToMessage(pm.id)}
                  className="flex-1 text-left truncate hover:underline"
                  title="Đi tới tin nhắn"
                >
                  <span className="font-semibold">{pm.user?.fullName}:</span>{" "}
                  {pm.contentJson?.fileUrl
                    ? `[Tệp] ${pm.contentJson.fileUrl.split("/").pop()}`
                    : pm.contentText}
                </button>
                <button
                  type="button"
                  onClick={() => togglePinMessage(pm)}
                  className="p-1 rounded hover:bg-muted text-muted-foreground shrink-0"
                  title="Bỏ ghim"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, idx) => {
            const isMe = msg.user.id === user?.id;
            const attachment = getMessageAttachment(msg);
            return (
              <div
                key={msg.id || idx}
                id={`msg-${msg.id}`}
                className={`flex items-start gap-4 group ${isMe ? "flex-row-reverse" : ""}`}
              >
                <Avatar className="w-10 h-10 border shadow-sm">
                  <AvatarImage
                    src={msg.user.avatarUrl || ""}
                    alt={msg.user.fullName}
                  />
                  <AvatarFallback
                    className={
                      isMe ? "bg-primary text-primary-foreground" : "bg-muted"
                    }
                  >
                    {msg.user.fullName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div
                  className={`max-w-2xl flex flex-col ${isMe ? "items-end" : "items-start"}`}
                >
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="font-medium text-sm text-foreground">
                      {msg.user.fullName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(msg.createdAt || Date.now()).toLocaleTimeString(
                        [],
                        { hour: "2-digit", minute: "2-digit" },
                      )}
                    </span>
                  </div>

                  <div className="flex items-center relative group/msg">
                    {/* Hover actions (Left side for ME) */}
                    {isMe && !msg.deletedAt && (
                      <div className="absolute top-1/2 -translate-y-1/2 right-[calc(100%+8px)] z-50 opacity-0 group-hover/msg:opacity-100 transition-opacity whitespace-nowrap">
                        <div className="flex items-center gap-1 p-1 shadow-md h-9 rounded-md bg-background border border-border">
                          {renderQuickReactions(msg)}
                          <div className="w-px h-4 bg-border mx-1" />
                          <Tooltip>
                            <TooltipTrigger
                              onClick={() => setActiveThreadMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Trả lời trong chuỗi</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              onClick={() => setReplyingToMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <Quote className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Trích dẫn</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              aria-label="Tạo nhắc hẹn"
                              onClick={() => setReminderMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <Alarm className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Tạo nhắc hẹn</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              aria-label="Ghim tin nhắn"
                              onClick={() => togglePinMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <Pin className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Ghim tin nhắn</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              onClick={() => deleteMessage(msg.id)}
                              className="p-1.5 hover:bg-destructive/10 rounded text-muted-foreground hover:text-foreground"
                            >
                              <Trash2 className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Thu hồi tin nhắn</TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col">
                      <div
                        className={`text-[13px] leading-relaxed p-3 rounded-[5px] bg-white dark:bg-card border min-w-[120px]
                        ${msg.isPinned ? "ring-2 ring-yellow-400" : ""} 
                        ${msg.deletedAt ? "italic opacity-60 bg-transparent border-transparent text-muted-foreground" : "text-foreground"}`}
                      >
                        {msg.quotedMessage && !msg.deletedAt && (
                          <div
                            className={`mb-2 pl-3 py-1 border-l-2 text-sm opacity-80 border-muted-foreground/50`}
                          >
                            <div className="font-semibold text-xs mb-0.5">
                              {msg.quotedMessage.user?.fullName}
                            </div>
                            <div className="line-clamp-2">
                              {msg.quotedMessage.contentText}
                            </div>
                          </div>
                        )}
                        {attachment ? (
                          isImageAttachment(
                            attachment.name,
                            attachment.mimeType,
                          ) ? (
                            <div className="flex flex-col gap-3">
                              <span>
                                {renderContentWithMentions(
                                  msg.contentJson.text,
                                )}
                              </span>
                              <img
                                src={attachment.url}
                                alt="attachment"
                                className="max-w-xs rounded-lg border bg-background shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                                onClick={() =>
                                  setPreviewFile({
                                    url: attachment.url,
                                    filename: attachment.name,
                                  })
                                }
                              />
                            </div>
                          ) : (
                            <div className="flex flex-col gap-3">
                              <span>
                                {renderContentWithMentions(
                                  msg.contentJson.text,
                                )}
                              </span>
                              <a
                                href={attachment.url}
                                download={attachment.name}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-3 p-3 rounded-lg border bg-background hover:bg-accent transition-colors text-sm"
                              >
                                <Paperclip className="w-5 h-5 shrink-0" />
                                <span className="min-w-0">
                                  <span className="block font-medium truncate max-w-[240px]">
                                    {attachment.name}
                                  </span>
                                  <span className="block text-xs text-muted-foreground">
                                    {fileExtension(attachment.name)}
                                    {attachment.size !== undefined
                                      ? ` · ${formatFileSize(attachment.size)}`
                                      : ""}
                                  </span>
                                </span>
                              </a>
                            </div>
                          )
                        ) : (
                          renderContentWithMentions(msg.contentText)
                        )}
                      </div>

                      {/* Reactions */}
                      {msg.reactions &&
                        Object.keys(msg.reactions).length > 0 && (
                          <div
                            className={`flex gap-1 mt-1.5 ${isMe ? "justify-end" : "justify-start"}`}
                          >
                            {Object.entries(msg.reactions).map(
                              ([emoji, userIds]: [string, any]) => (
                                <button
                                  key={emoji}
                                  onClick={() => reactToMessage(msg.id, emoji)}
                                  className={`text-xs px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1.5 transition-colors
                                ${userIds.includes(user?.id) ? "bg-primary/10 border-primary/20" : "bg-background hover:bg-muted"}`}
                                >
                                  <span>{emoji}</span>
                                  <span className="font-semibold text-muted-foreground">
                                    {userIds.length}
                                  </span>
                                </button>
                              ),
                            )}
                          </div>
                        )}

                      {/* Read Receipts */}
                      {readReceiptsEnabled &&
                        readReceipts[msg.id] &&
                        readReceipts[msg.id].length > 0 && (
                          <div
                            className={`flex gap-1 mt-1 ${isMe ? "justify-end" : "justify-start"}`}
                          >
                            {readReceipts[msg.id].map((r) => (
                              <Tooltip key={r.userId}>
                                <TooltipTrigger className="inline-flex shrink-0 items-center justify-center rounded-full w-4 h-4 overflow-hidden border shadow-sm outline-none">
                                  <Avatar className="w-full h-full">
                                    <AvatarImage
                                      src={r.user?.avatarUrl || ""}
                                      alt={r.user?.fullName}
                                    />
                                    <AvatarFallback className="text-[8px] bg-muted w-full h-full flex items-center justify-center">
                                      {r.user?.fullName?.charAt(0)}
                                    </AvatarFallback>
                                  </Avatar>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Đã xem bởi {r.user?.fullName}
                                </TooltipContent>
                              </Tooltip>
                            ))}
                          </div>
                        )}

                      {/* Reply Count Button */}
                      {msg.replyCount > 0 && !msg.deletedAt && (
                        <button
                          onClick={() => setActiveThreadMessage(msg)}
                          className={`text-xs mt-1.5 font-semibold hover:underline flex items-center gap-1
                            ${isMe ? "text-primary-foreground/80" : "text-primary"}`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {msg.replyCount} tin nhắn trả lời
                        </button>
                      )}
                    </div>

                    {/* Hover actions (Right side for OTHERS) */}
                    {!isMe && !msg.deletedAt && (
                      <div className="absolute top-1/2 -translate-y-1/2 left-[calc(100%+8px)] z-50 opacity-0 group-hover/msg:opacity-100 transition-opacity whitespace-nowrap">
                        <div className="flex items-center gap-1 p-1 shadow-md h-9 rounded-md bg-background border border-border">
                          {renderQuickReactions(msg)}
                          <div className="w-px h-4 bg-border mx-1" />
                          <Tooltip>
                            <TooltipTrigger
                              onClick={() => setActiveThreadMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Trả lời trong chuỗi</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              onClick={() => setReplyingToMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <Quote className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Trích dẫn</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              aria-label="Tạo nhắc hẹn"
                              onClick={() => setReminderMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <Alarm className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Tạo nhắc hẹn</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              aria-label="Ghim tin nhắn"
                              onClick={() => togglePinMessage(msg)}
                              className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                            >
                              <Pin className="w-4 h-4" />
                            </TooltipTrigger>
                            <TooltipContent>Ghim tin nhắn</TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          <div className="h-6">
            {Object.entries(typingUsers).map(([tUid, isTyping]) => {
              if (isTyping && tUid !== user?.id) {
                const u = users.find((u) => u.id === tUid);
                if (u)
                  return (
                    <div
                      key={tUid}
                      className="flex items-center gap-2 text-muted-foreground text-sm pl-14"
                    >
                      <div className="flex gap-1">
                        <span
                          className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce"
                          style={{ animationDelay: "0ms" }}
                        />
                        <span
                          className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce"
                          style={{ animationDelay: "150ms" }}
                        />
                        <span
                          className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce"
                          style={{ animationDelay: "300ms" }}
                        />
                      </div>
                      {u.fullName} đang gõ...
                    </div>
                  );
              }
              return null;
            })}
          </div>

          <div ref={messagesEndRef} className="h-4" />
        </div>

        {/* Input */}
        <div className="p-4 bg-background border-t relative z-20">
          {/* Quote Preview Block */}
          {replyingToMessage && (
            <div className="mb-2 max-w-5xl mx-auto flex items-center justify-between bg-muted/30 p-2 rounded-md border text-sm">
              <div className="flex-1 truncate border-l-2 border-primary pl-2 opacity-80">
                <span className="font-semibold">
                  {replyingToMessage.user?.fullName}
                </span>
                : {replyingToMessage.contentText}
              </div>
              <button
                onClick={() => setReplyingToMessage(null)}
                className="p-1 hover:bg-muted rounded-full ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Staged Attachment Preview */}
          {pendingFile && (
            <div className="mb-2 max-w-5xl mx-auto flex items-center gap-3 bg-muted/30 p-2 rounded-md border text-sm">
              {pendingPreviewUrl ? (
                <img
                  src={pendingPreviewUrl}
                  alt={pendingFile.name}
                  className="h-16 w-16 object-cover rounded-md border shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-md border bg-background flex items-center justify-center shrink-0">
                  <Paperclip className="w-5 h-5 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{pendingFile.name}</div>
                <div className="text-xs text-muted-foreground">
                  {fileExtension(pendingFile.name)} ·{" "}
                  {formatFileSize(pendingFile.size)} · Sẽ gửi kèm tin nhắn
                </div>
              </div>
              <button
                type="button"
                onClick={clearPendingFile}
                className="p-1 hover:bg-muted rounded-full shrink-0"
                title="Gỡ tệp"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <form
            onSubmit={sendMessage}
            className="flex items-end gap-2 max-w-5xl mx-auto"
          >
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!selectedThread}
                    className="shrink-0 h-12 w-12 rounded-full"
                    aria-label="Gửi tệp đính kèm"
                  >
                    <Paperclip className="w-5 h-5 text-muted-foreground" />
                  </Button>
                }
              />
              <TooltipContent>
                Gửi tệp đính kèm (.docs, .xlsx, .pdf, .zip,...max 10mb)
              </TooltipContent>
            </Tooltip>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              onChange={(e) => handleFileSelect(e, "file")}
            />

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => imageInputRef.current?.click()}
                    disabled={!selectedThread}
                    className="shrink-0 h-12 w-12 rounded-full"
                    aria-label="Gửi ảnh đính kèm"
                  >
                    <ImageIcon className="w-5 h-5 text-muted-foreground" />
                  </Button>
                }
              />
              <TooltipContent>
                Gửi ảnh đính kèm (.png, .jpg, .jpeg, .gif, .webp)
              </TooltipContent>
            </Tooltip>
            <input
              type="file"
              ref={imageInputRef}
              accept=".png,.jpg,.jpeg,.gif,.webp,image/png,image/jpeg,image/gif,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelect(e, "image")}
            />

            <Popover
              open={composerEmojiOpen}
              onOpenChange={setComposerEmojiOpen}
            >
              <Tooltip>
                <TooltipTrigger
                  render={
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          disabled={!selectedThread}
                          className="shrink-0 h-12 w-12 rounded-full"
                          aria-label="Thêm emoji"
                        >
                          <SmilePlus className="w-5 h-5 text-muted-foreground" />
                        </Button>
                      }
                    />
                  }
                />
                <TooltipContent>Bảng chọn emoji</TooltipContent>
              </Tooltip>
              <PopoverContent side="top" className="w-auto p-0 z-[100]">
                <EmojiPicker
                  onEmojiClick={(emojiData) =>
                    insertEmojiInComposer(emojiData.emoji)
                  }
                />
              </PopoverContent>
            </Popover>

            <div className="relative flex-1">
              {showMentionDropdown && (
                <Card
                  className="absolute bottom-full mb-2 w-64 gap-0 overflow-hidden p-0 z-50"
                  style={{ left: mentionDropdownLeft }}
                >
                  <div className="border-b bg-muted/50 px-4 py-2 text-sm font-semibold">
                    Đề cập tới
                  </div>
                  <div className="max-h-48 overflow-y-auto p-0">
                    {users
                      .filter((u) =>
                        u.fullName.toLowerCase().includes(mentionFilter),
                      )
                      .map((u) => (
                        <button
                          type="button"
                          key={u.id}
                          onClick={() => selectMention(u)}
                          className="w-full text-left px-4 py-2 text-sm hover:bg-muted font-medium transition-colors"
                        >
                          {u.fullName}
                        </button>
                      ))}
                  </div>
                </Card>
              )}
              <Input
                ref={messageInputRef}
                type="text"
                value={messageInput}
                onChange={handleInputChange}
                placeholder="Nhập nội dung để gửi đi. (Gõ @ để mention)"
                className="w-full h-12 rounded-full px-6 bg-muted/50 border-transparent focus-visible:bg-background focus-visible:border-primary shadow-sm"
                disabled={!selectedThread}
              />
            </div>

            <Button
              type="submit"
              disabled={
                !selectedThread || (!messageInput.trim() && !pendingFile)
              }
              className="shrink-0 h-12 px-6 rounded-full font-semibold gap-2 shadow-sm"
            >
              Gửi <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </div>

      {/* Right Sidebar: Thread Replies */}
      {activeThreadMessage && (
        <div className="w-80 border-l bg-background flex flex-col z-30 shrink-0">
          <div className="h-14 border-b px-4 flex items-center justify-between">
            <h3 className="font-semibold">Chuỗi tin nhắn</h3>
            <button
              onClick={() => setActiveThreadMessage(null)}
              className="p-1 hover:bg-muted rounded"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Parent Message */}
            <div className="flex items-start gap-3">
              <Avatar className="w-8 h-8">
                <AvatarImage
                  src={activeThreadMessage.user?.avatarUrl || ""}
                  alt={activeThreadMessage.user?.fullName}
                />
                <AvatarFallback>
                  {activeThreadMessage.user?.fullName?.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="font-medium text-sm">
                  {activeThreadMessage.user?.fullName}
                </div>
                <div className="text-sm bg-muted p-2 rounded-lg mt-1">
                  {activeThreadMessage.contentText}
                </div>
              </div>
            </div>

            <div className="border-t my-4 relative">
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-2 text-xs text-muted-foreground font-semibold">
                {threadReplies.length} tin nhắn trả lời
              </span>
            </div>

            {/* Replies */}
            {threadReplies.map((reply: any) => (
              <div key={reply.id} className="flex items-start gap-3">
                <Avatar className="w-8 h-8">
                  <AvatarImage
                    src={reply.user?.avatarUrl || ""}
                    alt={reply.user?.fullName}
                  />
                  <AvatarFallback>
                    {reply.user?.fullName?.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-medium text-sm">
                      {reply.user?.fullName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(reply.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div className="text-sm mt-0.5">{reply.contentText}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t bg-background">
            <form onSubmit={sendThreadMessage} className="flex gap-2">
              <Input
                value={threadMessageInput}
                onChange={(e) => setThreadMessageInput(e.target.value)}
                placeholder="Trả lời..."
                className="flex-1 rounded-full bg-muted/50"
              />
              <Button
                type="submit"
                size="icon"
                className="shrink-0 rounded-full"
                disabled={!threadMessageInput.trim()}
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Full Screen Image/File Preview */}
      {previewFile && (
        <FilePreviewModal
          url={previewFile.url}
          filename={previewFile.filename}
          onClose={() => setPreviewFile(null)}
        />
      )}

      <ReminderDialog
        open={!!reminderMessage}
        onOpenChange={(o) => {
          if (!o) setReminderMessage(null);
        }}
        value={null}
        defaults={
          reminderMessage
            ? {
                title:
                  `Tin nhắn từ ${reminderMessage.user?.fullName || ""}`.trim(),
                description: (reminderMessage.contentText || "").slice(0, 200),
              }
            : undefined
        }
        onSave={async (draft) => {
          try {
            await api.post("/reminders", {
              ...draft,
              messageId: reminderMessage.id,
            });
            toast.success("Đã tạo nhắc hẹn cho tin nhắn");
          } catch (err: any) {
            toast.error(err.response?.data?.message || "Tạo nhắc hẹn thất bại");
          }
        }}
      />

      {/* Workspace Settings Modal */}
      {showWorkspaceSettings && selectedWorkspace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <Card className="w-[400px] p-6 space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <h2 className="text-xl font-bold">Cài đặt Không gian làm việc</h2>
              <button
                onClick={() => setShowWorkspaceSettings(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="font-semibold mb-2">Thành viên</h3>
                <div className="space-y-2 max-h-40 overflow-y-auto mb-4">
                  {selectedWorkspace.members?.map((m: any) => (
                    <div
                      key={m.userId}
                      className="flex justify-between items-center text-sm p-2 bg-muted rounded"
                    >
                      <span>ID Người dùng: {m.userId}</span>
                      <span className="text-xs font-semibold px-2 py-1 bg-primary/10 rounded">
                        {m.role}
                      </span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddMember} className="flex gap-2">
                  <Input
                    placeholder="Email người dùng"
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" size="sm">
                    Thêm
                  </Button>
                </form>
              </div>

              <div className="pt-4 border-t border-destructive/20">
                <h3 className="font-semibold text-destructive mb-2">
                  Vùng nguy hiểm
                </h3>
                <Button
                  variant="destructive"
                  onClick={handleDeleteWorkspace}
                  className="w-full"
                >
                  Xóa không gian làm việc
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
      {/* Thread Settings Modal */}
      {showThreadSettings && selectedThread && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card w-full max-w-md rounded-xl border shadow-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 border-b flex justify-between items-center bg-muted/30">
              <h3 className="font-semibold text-lg">Cài đặt Luồng</h3>
              <button
                onClick={() => setShowThreadSettings(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                &times;
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-6">
              <form onSubmit={handleUpdateThread} className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    Tên luồng
                  </label>
                  <Input
                    value={editThreadTitle}
                    onChange={(e) => setEditThreadTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">
                    Biểu tượng
                  </label>
                  <div className="flex items-center gap-2 relative">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-12 h-12 text-2xl"
                      onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    >
                      {editThreadIcon}
                    </Button>
                    {showEmojiPicker && (
                      <div className="absolute top-14 left-0 z-50">
                        <EmojiPicker
                          onEmojiClick={(e) => {
                            setEditThreadIcon(e.emoji);
                            setShowEmojiPicker(false);
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
                <Button type="submit" className="w-full">
                  Lưu thay đổi
                </Button>
              </form>

              <div className="border-t pt-4 space-y-4">
                <h4 className="font-semibold text-sm">
                  Thành viên luồng ({selectedThread.members?.length || 0})
                </h4>
                <div className="max-h-40 overflow-y-auto space-y-2 border rounded-md p-2">
                  {selectedThread.members?.map((m: any) => (
                    <div
                      key={m.userId}
                      className="flex justify-between items-center text-sm p-1 hover:bg-muted rounded"
                    >
                      <span className="font-medium">{m.user?.fullName}</span>
                      {m.userId !== user?.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveThreadMember(m.userId)}
                          className="h-6 text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          Xóa
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                <h4 className="font-semibold text-sm pt-2">Thêm thành viên</h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {users
                    ?.filter(
                      (u: any) =>
                        !u.isSuperAdmin &&
                        !selectedThread.members?.find(
                          (tm: any) => tm.userId === u.id,
                        ),
                    )
                    .map((userObj: any) => (
                      <div
                        key={userObj.id}
                        className="flex items-center justify-between p-2 rounded-md border text-sm"
                      >
                        <span>{userObj.fullName || userObj.email}</span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleAddThreadMember(userObj.id)}
                        >
                          Thêm
                        </Button>
                      </div>
                    ))}
                  {!users?.find(
                    (u: any) =>
                      !u.isSuperAdmin &&
                      !selectedThread.members?.find(
                        (tm: any) => tm.userId === u.id,
                      ),
                  ) && (
                    <div className="text-xs text-muted-foreground p-2 text-center">
                      Tất cả nhân viên đã ở trong luồng.
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t pt-4">
                <Button
                  variant="destructive"
                  onClick={handleDeleteThread}
                  className="w-full"
                >
                  Xóa luồng vĩnh viễn
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
