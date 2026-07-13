export enum Role {
  ADMIN = "ADMIN",
  MANAGER = "MANAGER",
  USER = "USER",
}

export enum TaskStatus {
  OPEN = "OPEN",
  IN_PROGRESS = "IN_PROGRESS",
  PENDING = "PENDING",
  CANCELLED = "CANCELLED",
  COMPLETE = "COMPLETE",
}

export enum TaskPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export enum UserStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

export enum WorkspaceRole {
  ADMIN = "ADMIN",
  MEMBER = "MEMBER",
}

export enum NotificationType {
  MENTION = "MENTION",
  TASK_ASSIGNED = "TASK_ASSIGNED",
  DEADLINE_WARNING = "DEADLINE_WARNING",
  CHAT_MESSAGE = "CHAT_MESSAGE",
  REMINDER = "REMINDER",
}
