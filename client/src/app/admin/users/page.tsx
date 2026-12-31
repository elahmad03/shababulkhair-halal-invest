"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  UserTableClient,
  type InvestorFilterState,
} from "@/components/admin/users/UserTable";
import { RegisterUserDialog } from "@/components/admin/users/RegisterUserDialog";
import HeaderBox from "@/components/common/HeaderBox";
import { useListUsersQuery } from "@/store/modules/user/userApi";

const DEFAULT_FILTERS: InvestorFilterState = {
  search: "",
  kycStatus: "ALL",
  status: "ALL",
  role: "ALL",
  isEmailVerified: "ALL",
  sort: "createdAt:desc",
};

export default function UserManagementPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [filters, setFilters] = useState<InvestorFilterState>(DEFAULT_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const trimmed = filters.search.trim();
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setPage(1);
        }
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const [sortBy, sortOrder] = filters.sort.split(":") as [
    "createdAt" | "name" | "email",
    "asc" | "desc",
  ];

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(filters.kycStatus !== "ALL" ? { kycStatus: filters.kycStatus } : {}),
      ...(filters.status !== "ALL" ? { status: filters.status } : {}),
      ...(filters.role !== "ALL" ? { role: filters.role } : {}),
      ...(filters.isEmailVerified !== "ALL"
        ? { isEmailVerified: filters.isEmailVerified }
        : {}),
      sortBy,
      sortOrder,
    }),
    [
      page,
      limit,
      debouncedSearch,
      filters.kycStatus,
      filters.status,
      filters.role,
      filters.isEmailVerified,
      sortBy,
      sortOrder,
    ]
  );

  const { data, isLoading, isFetching, error, refetch } =
    useListUsersQuery(queryParams);

  const handleFilterChange = <K extends keyof InvestorFilterState>(
    key: K,
    value: InvestorFilterState[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    if (key !== "search") {
      setPage(1);
    } else if (value === "") {
      setDebouncedSearch("");
      setPage(1);
    }
  };

  const handleSearchSubmit = () => {
    const trimmed = filters.search.trim();
    if (trimmed !== debouncedSearch) {
      setDebouncedSearch(trimmed);
      setPage(1);
    }
  };

  const handleLimitChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const handleClearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setDebouncedSearch("");
    setPage(1);
  };

  const totalCount = data?.pagination.total ?? 0;

  return (
    <div className="mx-auto flex max-w-screen-xl flex-1 flex-col gap-4 p-4 pt-6 md:gap-6 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <HeaderBox
          title="Manage Investors"
          subtext="Oversee, filter, verify, and manage all investor accounts."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="w-fit font-mono tabular-nums">
            {isLoading ? (
              <Skeleton className="h-4 w-16" />
            ) : (
              `${totalCount} ${totalCount === 1 ? "Investor" : "Investors"}`
            )}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="rounded-lg"
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <RegisterUserDialog />
        </div>
      </div>

      {error && (
        <Card className="rounded-xl border-destructive/40 bg-destructive/10">
          <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Error loading investors. Please try again.</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="rounded-lg"
            >
              <RefreshCw className={`mr-1.5 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <UserTableClient
        users={data?.data || []}
        isLoading={isLoading}
        isFetching={isFetching}
        filters={filters}
        limit={limit}
        onLimitChange={handleLimitChange}
        onFilterChange={handleFilterChange}
        onSearchSubmit={handleSearchSubmit}
        onClearFilters={handleClearFilters}
        pagination={data?.pagination}
        onPageChange={setPage}
      />
    </div>
  );
}
