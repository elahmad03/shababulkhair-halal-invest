// components/admin/users/user-kyc-card.tsx
"use client";

import { useState } from "react";
import { CalendarDays, IdCard, MapPin, Pencil, Users, ZoomIn } from "lucide-react";
import type { UserDetail } from "@/store/modules/user/userApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EditUserDialog } from "../EditUserDialog";
import { ImagePreviewDialog } from "../ImagePreviewDialog";
import { formatDate, kycTone, resolveDocumentUrl, titleCase, toneClass } from "../utils";

function Row({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 h-3.5 w-3.5 flex-none text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm">{value || "Not provided"}</p>
      </div>
    </div>
  );
}

function DocumentThumb({
  label,
  src,
  ownerName,
}: {
  label: string;
  src?: string;
  ownerName: string;
}) {
  const [open, setOpen] = useState(false);

  if (!src) {
    return (
      <div className="flex aspect-[3/2] flex-col items-center justify-center gap-1 rounded-lg border border-dashed bg-muted/40 text-xs text-muted-foreground">
        <IdCard className="h-4 w-4" />
        {label} not on file
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex flex-col gap-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
        aria-label={`Enlarge ${label}`}
      >
        <div className="relative aspect-[3/2] w-full overflow-hidden rounded-lg border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={label} className="h-full w-full object-cover transition group-hover:opacity-90" />
          <span className="absolute inset-0 flex items-center justify-center bg-background/40 opacity-0 transition-opacity group-hover:opacity-100">
            <ZoomIn className="h-5 w-5 text-foreground" />
          </span>
        </div>
        <span className="text-xs text-muted-foreground group-hover:text-foreground">{label}</span>
      </button>

      <ImagePreviewDialog
        open={open}
        onOpenChange={setOpen}
        src={src}
        title={`${ownerName} — ${label}`}
      />
    </>
  );
}

export function UserKycCard({ user }: { user: UserDetail }) {
  const kyc = user.kyc;
  const idFrontSrc = resolveDocumentUrl(kyc?.idCardFrontUrl);
  const idBackSrc = resolveDocumentUrl(kyc?.idCardBackUrl);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm text-muted-foreground">Verification</CardTitle>
          {kyc?.version !== undefined && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
              v{kyc.version}
            </Badge>
          )}
        </div>
        <Badge className={toneClass(kycTone(kyc?.status))}>{titleCase(kyc?.status)}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="divide-y">
          <Row icon={IdCard} label="Government ID" value={titleCase(kyc?.governmentIdType)} />
          <Row icon={CalendarDays} label="Date of birth" value={formatDate(kyc?.dateOfBirth)} />
          {kyc?.verificationDate && (
            <Row icon={CalendarDays} label="Verified on" value={formatDate(kyc.verificationDate)} />
          )}
          <Row
            icon={MapPin}
            label="Address"
            value={
              [kyc?.streetAddress, kyc?.city, kyc?.stateRegion, kyc?.countryCode]
                .filter(Boolean)
                .join(", ") || undefined
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3 border-t pt-3">
          <DocumentThumb label="ID front" src={idFrontSrc} ownerName={`${user.firstName} ${user.lastName}`} />
          <DocumentThumb label="ID back" src={idBackSrc} ownerName={`${user.firstName} ${user.lastName}`} />
        </div>

        <div className="divide-y border-t pt-1">
          <Row icon={Users} label="Next of kin" value={kyc?.nextOfKinName} />
          <Row icon={Users} label="Relationship" value={titleCase(kyc?.nextOfKinRelationship)} />
          <Row icon={Users} label="Next of kin phone" value={kyc?.nextOfKinPhone} />
        </div>

        <div className="border-t pt-2">
          <EditUserDialog
            user={user}
            defaultTab="kyc"
            trigger={
              <Button variant="outline" size="sm" className="w-full gap-1.5">
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit KYC details</span>
              </Button>
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
