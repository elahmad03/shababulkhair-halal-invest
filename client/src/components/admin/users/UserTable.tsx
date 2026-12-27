"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  Loader2,
  Pencil,
  Search,
  Users,
  X,
  ZoomIn,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/utils";
import type { User } from "@/store/modules/user/userApi";
import {
  columns,
  getKycBadge,
  roleConfig,
  statusConfig,
  type UserRow,
} from "./Columns";
import { EditUserDialog } from "./EditUserDialog";
import { ImagePreviewDialog } from "./ImagePreviewDialog";
import { initials } from "./utils";

export interface InvestorFilterState {
  search: string;
  kycStatus: string;
  status: string;
  role: string;
  isEmailVerified: string;
  sort: string;
}

interface UserTableClientProps {
  users: User[];
  isLoading?: boolean;
  isFetching?: boolean;
  filters: InvestorFilterState;
  limit: number;
  onLimitChange: (limit: number) => void;
  onFilterChange: <K extends keyof InvestorFilterState>(
    key: K,
    value: InvestorFilterState[K]
  ) => void;
  onSearchSubmit: () => void;
  onClearFilters: () => void;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  onPageChange?: (page: number) => void;
}

function getVisiblePages(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function UserTableClient({
  users,
  isLoading = false,
  isFetching = false,
  filters,
  limit,
  onLimitChange,
  onFilterChange,
  onSearchSubmit,
  onClearFilters,
  pagination,
  onPageChange,
}: UserTableClientProps) {
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [previewUser, setPreviewUser] = useState<UserRow | null>(null);

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.kycStatus !== "ALL" ||
    filters.status !== "ALL" ||
    filters.role !== "ALL" ||
    filters.isEmailVerified !== "ALL" ||
    filters.sort !== "createdAt:desc";

  const tableData: UserRow[] = useMemo(
    () =>
      users.map((user) => ({
        id: user.id,
        fullName: `${user.firstName} ${user.lastName}`,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        avatarUrl: user.kyc?.avatarUrl ?? user.avatarUrl,
        role: user.role,
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        kycStatus: user.kyc?.status,
        kyc: user.kyc,
        walletBalanceKobo: user.wallet?.balanceKobo,
        totalInvestedKobo: user.totalInvestedKobo ?? 0,
        investments: user._count?.investments ?? 0,
        createdAt: user.createdAt,
      })),
    [users]
  );

  const visiblePages = pagination
    ? getVisiblePages(pagination.page, pagination.pages)
    : [];

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <Card className="rounded-xl border-border bg-card">
        <CardContent className="space-y-4 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {/* Search by name, email, phone */}
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
              <Label htmlFor="investor-search" className="text-xs text-muted-foreground">
                Search
              </Label>
              <div className="relative">
                {isFetching && !isLoading ? (
                  <Loader2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />
                ) : (
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                )}
                <Input
                  id="investor-search"
                  placeholder="Search all investors by name, email, or phone..."
                  value={filters.search}
                  onChange={(event) => onFilterChange("search", event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      onSearchSubmit();
                    }
                  }}
                  className="rounded-lg pl-9 pr-8"
                />
                {filters.search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => onFilterChange("search", "")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* KYC Status */}
            <div className="space-y-1.5">
              <Label htmlFor="filter-kyc-status" className="text-xs text-muted-foreground">
                KYC Status
              </Label>
              <Select
                value={filters.kycStatus}
                onValueChange={(val) => onFilterChange("kycStatus", val)}
              >
                <SelectTrigger id="filter-kyc-status" className="w-full rounded-lg">
                  <SelectValue placeholder="All KYC" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All KYC Statuses</SelectItem>
                  <SelectItem value="VERIFIED">Verified</SelectItem>
                  <SelectItem value="PENDING_REVIEW">Pending Review</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="NOT_SUBMITTED">Not Submitted</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Account Status */}
            <div className="space-y-1.5">
              <Label htmlFor="filter-account-status" className="text-xs text-muted-foreground">
                Account Status
              </Label>
              <Select
                value={filters.status}
                onValueChange={(val) => onFilterChange("status", val)}
              >
                <SelectTrigger id="filter-account-status" className="w-full rounded-lg">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  <SelectItem value="DECEASED">Deceased</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Role */}
            <div className="space-y-1.5">
              <Label htmlFor="filter-role" className="text-xs text-muted-foreground">
                Role
              </Label>
              <Select
                value={filters.role}
                onValueChange={(val) => onFilterChange("role", val)}
              >
                <SelectTrigger id="filter-role" className="w-full rounded-lg">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Roles</SelectItem>
                  <SelectItem value="MEMBER">Member</SelectItem>
                  <SelectItem value="COMMITTEE">Committee</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Email Verification */}
            <div className="space-y-1.5">
              <Label htmlFor="filter-email-verified" className="text-xs text-muted-foreground">
                Email Verification
              </Label>
              <Select
                value={filters.isEmailVerified}
                onValueChange={(val) => onFilterChange("isEmailVerified", val)}
              >
                <SelectTrigger id="filter-email-verified" className="w-full rounded-lg">
                  <SelectValue placeholder="All Emails" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Emails</SelectItem>
                  <SelectItem value="true">Verified</SelectItem>
                  <SelectItem value="false">Unverified</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sort-investors" className="text-xs text-muted-foreground">
                  Sort by
                </Label>
                <Select
                  value={filters.sort}
                  onValueChange={(val) => onFilterChange("sort", val)}
                >
                  <SelectTrigger id="sort-investors" className="h-8 w-[180px] rounded-lg text-xs">
                    <SelectValue placeholder="Sort order" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="createdAt:desc">Newest Joined</SelectItem>
                    <SelectItem value="createdAt:asc">Oldest Joined</SelectItem>
                    <SelectItem value="name:asc">Name (A–Z)</SelectItem>
                    <SelectItem value="name:desc">Name (Z–A)</SelectItem>
                    <SelectItem value="email:asc">Email (A–Z)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <Label htmlFor="page-size-investors" className="text-xs text-muted-foreground">
                  Rows
                </Label>
                <Select
                  value={String(limit)}
                  onValueChange={(val) => onLimitChange(Number(val))}
                >
                  <SelectTrigger id="page-size-investors" className="h-8 w-[84px] rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isFetching && !isLoading && (
                <span className="text-xs text-muted-foreground">Searching directory...</span>
              )}
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClearFilters}
                  className="h-8 rounded-lg text-muted-foreground hover:text-foreground"
                >
                  <X className="mr-1 h-4 w-4" />
                  Clear filters
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading State */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : tableData.length === 0 ? (
        <Card className="rounded-xl border-border bg-card">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Users className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium text-foreground">No investors found</p>
              <p className="text-sm text-muted-foreground">
                {hasActiveFilters
                  ? "No investors match your current search or filter criteria."
                  : "Registered investors and members will appear here."}
              </p>
            </div>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={onClearFilters} className="mt-1 rounded-lg">
                Clear filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile Stacked Cards */}
          <div className="space-y-3 md:hidden">
            {tableData.map((user) => {
              const roleCfg = roleConfig[user.role];
              const statusCfg = statusConfig[user.status];
              const kycCfg = getKycBadge(user.kycStatus);
              const KycIcon = kycCfg.icon;
              const joined = new Date(user.createdAt);

              return (
                <Card key={user.id} className="rounded-xl border-border bg-card">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        {user.avatarUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewUser(user)}
                            className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            aria-label={`Enlarge profile photo for ${user.fullName}`}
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
                          className="group min-w-0"
                        >
                          <p className="truncate font-medium text-foreground group-hover:text-primary">
                            {user.fullName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                        </Link>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 rounded-lg"
                        aria-label={`Edit ${user.fullName}`}
                        onClick={() => setEditingUser(user)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="outline" className={roleCfg.className}>
                        {roleCfg.label}
                      </Badge>
                      <Badge variant="outline" className={statusCfg.className}>
                        {statusCfg.label}
                      </Badge>
                      <Badge variant="outline" className={kycCfg.className}>
                        <KycIcon className="mr-1 h-3 w-3" />
                        {kycCfg.label}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                      <div>
                        <p className="text-muted-foreground">Wallet Balance</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                          {user.walletBalanceKobo != null
                            ? formatCurrency(user.walletBalanceKobo)
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">
                          Invested ({user.investments})
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                          {formatCurrency(user.totalInvestedKobo ?? 0)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {Number.isNaN(joined.getTime())
                          ? "—"
                          : new Intl.DateTimeFormat("en-NG", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            }).format(joined)}
                      </span>
                      <Link
                        href={`/admin/users/${user.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        View profile →
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop Accessible Table */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Investors directory"
            className="hidden md:block"
          >
            <DataTable columns={columns} data={tableData} />
          </div>
        </>
      )}

      {/* Pagination */}
      {pagination && pagination.pages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            Showing page {pagination.page} of {pagination.pages} ({pagination.total} total{" "}
            {pagination.total === 1 ? "investor" : "investors"})
          </p>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => pagination.page > 1 && onPageChange?.(pagination.page - 1)}
                  aria-disabled={pagination.page <= 1}
                  className={
                    pagination.page <= 1 ? "pointer-events-none opacity-40" : "cursor-pointer"
                  }
                />
              </PaginationItem>

              {visiblePages.map((item, idx) =>
                item === "ellipsis" ? (
                  <PaginationItem key={`ellipsis-${idx}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationLink
                      onClick={() => onPageChange?.(item)}
                      isActive={item === pagination.page}
                      className="cursor-pointer"
                    >
                      {item}
                    </PaginationLink>
                  </PaginationItem>
                )
              )}

              <PaginationItem>
                <PaginationNext
                  onClick={() =>
                    pagination.page < pagination.pages && onPageChange?.(pagination.page + 1)
                  }
                  aria-disabled={pagination.page >= pagination.pages}
                  className={
                    pagination.page >= pagination.pages
                      ? "pointer-events-none opacity-40"
                      : "cursor-pointer"
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      {editingUser && (
        <EditUserDialog
          user={editingUser}
          open={Boolean(editingUser)}
          onOpenChange={(open) => {
            if (!open) setEditingUser(null);
          }}
        />
      )}

      {previewUser && (
        <ImagePreviewDialog
          open={Boolean(previewUser)}
          onOpenChange={(open) => {
            if (!open) setPreviewUser(null);
          }}
          src={previewUser.avatarUrl}
          title={`${previewUser.fullName} — Profile Photo`}
          subtitle={previewUser.email}
        />
      )}
    </div>
  );
}
