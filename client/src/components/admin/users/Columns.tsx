"use client";

import Link from "next/link";
import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import {
  CalendarDays,
  Clock3,
  MailCheck,
  MailWarning,
  MoreHorizontal,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  UserRound,
  ZoomIn,
} from "lucide-react";

import type { User } from "@/store/modules/user/userApi";
import { formatCurrency } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditUserDialog } from "./EditUserDialog";
import { ImagePreviewDialog } from "./ImagePreviewDialog";
import { initials } from "./utils";

export type UserRow = {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phoneNumber?: string;
  avatarUrl?: string;
  role: User["role"];
  status: User["status"];
  isEmailVerified?: boolean;
  kycStatus?: string; // raw value from user.kyc?.status
  kyc?: User["kyc"];
  walletBalanceKobo?: string | number;
  totalInvestedKobo?: string | number;
  investments: number;
  createdAt: string;
};

export const roleConfig: Record<User["role"], { label: string; className: string }> = {
  ADMIN: {
    label: "Admin",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  COMMITTEE: {
    label: "Committee",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
  MEMBER: {
    label: "Member",
    className: "border-border bg-muted text-muted-foreground",
  },
};

export const statusConfig: Record<User["status"], { label: string; className: string }> = {
  ACTIVE: {
    label: "Active",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
  SUSPENDED: {
    label: "Suspended",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  DECEASED: {
    label: "Deceased",
    className: "border-border bg-muted text-muted-foreground",
  },
};

type KycBadge = {
  label: string;
  icon: typeof ShieldCheck;
  className: string;
};

export function getKycBadge(raw?: string): KycBadge {
  if (!raw || raw.toUpperCase() === "NOT_SUBMITTED") {
    return {
      label: "Not submitted",
      icon: ShieldAlert,
      className: "border-border bg-muted text-muted-foreground",
    };
  }

  const value = raw.toUpperCase();

  if (value.includes("VERIF") || value.includes("APPROV")) {
    return {
      label: "Verified",
      icon: ShieldCheck,
      className: "border-primary/30 bg-primary/10 text-primary",
    };
  }

  if (value.includes("REJECT") || value.includes("FAIL")) {
    return {
      label: "Rejected",
      icon: ShieldAlert,
      className: "border-destructive/30 bg-destructive/10 text-destructive",
    };
  }

  if (value.includes("PEND") || value.includes("SUBMIT") || value.includes("REVIEW")) {
    return {
      label: "Pending review",
      icon: Clock3,
      className: "border-border bg-secondary text-secondary-foreground",
    };
  }

  // Unrecognised backend value: show it as-is rather than guessing
  const pretty = raw.replace(/[_-]+/g, " ").toLowerCase();
  return {
    label: pretty.charAt(0).toUpperCase() + pretty.slice(1),
    icon: ShieldQuestion,
    className: "border-border bg-muted text-muted-foreground",
  };
}

function UserRowActions({ user }: { user: UserRow }) {
  const [showEditDialog, setShowEditDialog] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full"
            aria-label={`Actions for ${user.fullName}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Manage user
          </DropdownMenuLabel>

          <DropdownMenuItem asChild>
            <Link href={`/admin/users/${user.id}`}>
              <UserRound className="mr-2 size-4" />
              View profile
            </Link>
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => setShowEditDialog(true)}>
            <Pencil className="mr-2 size-4" />
            Edit details
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditUserDialog
        user={user}
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
      />
    </>
  );
}

function UserIdentityCell({ user }: { user: UserRow }) {
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <>
      <div className="flex min-w-0 items-center gap-3">
        {user.avatarUrl ? (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label={`Enlarge profile photo for ${user.fullName}`}
            title="View profile photo"
          >
            <Avatar className="size-10 border border-border">
              <AvatarImage src={user.avatarUrl} alt={user.fullName} />
              <AvatarFallback className="text-xs font-semibold">
                {initials(user.firstName, user.lastName)}
              </AvatarFallback>
            </Avatar>
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-background/60 opacity-0 transition-opacity group-hover:opacity-100">
              <ZoomIn className="h-3.5 w-3.5 text-foreground" />
            </span>
          </button>
        ) : (
          <Avatar className="size-10 shrink-0 border border-border">
            <AvatarFallback className="text-xs font-semibold text-muted-foreground">
              {initials(user.firstName, user.lastName)}
            </AvatarFallback>
          </Avatar>
        )}

        <Link
          href={`/admin/users/${user.id}`}
          className="group flex min-w-0 flex-col gap-0.5"
        >
          <span className="truncate font-medium transition-colors group-hover:text-primary">
            {user.fullName}
          </span>
          <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            {user.isEmailVerified ? (
              <MailCheck className="h-3 w-3 shrink-0 text-primary" aria-label="Email verified" />
            ) : (
              <MailWarning className="h-3 w-3 shrink-0 text-muted-foreground" aria-label="Email unverified" />
            )}
            <span className="truncate">{user.email}</span>
          </span>
        </Link>
      </div>

      <ImagePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        src={user.avatarUrl}
        title={`${user.fullName} — Profile Photo`}
        subtitle={user.email}
      />
    </>
  );
}

export const columns: ColumnDef<UserRow>[] = [
  {
    accessorKey: "fullName",
    header: "User",
    cell: ({ row }) => <UserIdentityCell user={row.original} />,
  },
  {
    accessorKey: "role",
    header: "Role",
    cell: ({ row }) => {
      const config = roleConfig[row.original.role];

      return (
        <Badge variant="outline" className={config.className}>
          {config.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "status",
    header: "Account status",
    cell: ({ row }) => {
      const config = statusConfig[row.original.status];

      return (
        <Badge variant="outline" className={config.className}>
          {config.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "kycStatus",
    header: "KYC verification",
    cell: ({ row }) => {
      const config = getKycBadge(row.original.kycStatus);
      const Icon = config.icon;

      return (
        <Badge variant="outline" className={config.className}>
          <Icon className="mr-1 size-3.5" />
          {config.label}
        </Badge>
      );
    },
  },
  {
    accessorKey: "walletBalanceKobo",
    header: () => <div className="text-right">Wallet</div>,
    cell: ({ row }) => (
      <div className="whitespace-nowrap text-right font-mono text-sm tabular-nums text-foreground">
        {row.original.walletBalanceKobo != null
          ? formatCurrency(row.original.walletBalanceKobo)
          : "—"}
      </div>
    ),
  },
  {
    accessorKey: "totalInvestedKobo",
    header: () => <div className="text-right">Invested</div>,
    cell: ({ row }) => (
      <div className="whitespace-nowrap text-right">
        <div className="font-mono text-sm tabular-nums text-foreground">
          {formatCurrency(row.original.totalInvestedKobo ?? 0)}
        </div>
        <div className="text-xs text-muted-foreground">
          {row.original.investments}{" "}
          {row.original.investments === 1 ? "cycle" : "cycles"}
        </div>
      </div>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Date joined",
    cell: ({ row }) => {
      const date = new Date(row.original.createdAt);

      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4 shrink-0" />
          <span>
            {Number.isNaN(date.getTime())
              ? "—"
              : new Intl.DateTimeFormat("en-NG", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }).format(date)}
          </span>
        </div>
      );
    },
  },
  {
    id: "actions",
    header: "",
    enableHiding: false,
    cell: ({ row }) => <UserRowActions user={row.original} />,
  },
];